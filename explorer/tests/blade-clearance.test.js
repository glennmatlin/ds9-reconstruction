import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix3,Matrix4,Triangle,Vector3} from 'three';
import {OBB} from 'three/addons/math/OBB.js';
import {bladeLines} from '../src/blade-guides.js';
import {interior} from '../src/interior.js';
import {lines} from '../src/pylon-layout.js';
import {deck} from '../src/ring-layout.js';
import {station} from '../src/station.js';

const TOLERANCE=.00008; // Float32 sill contact, in metres.
const CELL=7;
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const point=p=>({position:V(p.x,p.y+deck,p.z),angle:p.angle});
const xyz=v=>v.toArray().map(n=>+n.toFixed(4));
const report=p=>xyz(p.position);
const interpolate=(a,b,t)=>({
  position:a.position.clone().lerp(b.position,t),
  angle:a.angle+(b.angle-a.angle)*t
});

function triangles(mesh,transform,visit){
  const {index,attributes:{position}}=mesh.geometry;
  const points=position.clone().applyMatrix4(transform),ids=index?.array;
  const face=new Triangle();
  for(let i=0;i<(ids?.length??points.count);i+=3){
    face.a.fromBufferAttribute(points,ids?ids[i]:i);
    face.b.fromBufferAttribute(points,ids?ids[i+1]:i+1);
    face.c.fromBufferAttribute(points,ids?ids[i+2]:i+2);
    visit(face);
  }
}

// Sample the real closed chassis by height. The sill meets its 1.420 m
// forward foot and roof, while the walls and closed leaves are recessed.
// Model the occupied cabin interior too, so a beam crossing the passenger
// space trips the assertion even when it misses the outer sheets.
function cabinBands(car,door){
  car.draw(car.line.stops[0].center,0,door);
  car.body.updateWorldMatrix(true,true);
  const local=car.body.matrixWorld.clone().invert();
  const cuts=[-Infinity,.0061,2.4101,2.4799,Infinity];
  const bands=cuts.slice(1).map(()=>new Box3()),p=V();
  car.body.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    triangles(mesh,local.clone().multiply(mesh.matrixWorld),({a,b,c})=>{
      const corners=[a,b,c];
      const min=Math.min(a.y,b.y,c.y),max=Math.max(a.y,b.y,c.y);
      for(const [i,box] of bands.entries()){
        const lo=cuts[i],hi=cuts[i+1];
        if(min>=hi||max<=lo)continue;
        for(const [k,v] of corners.entries()){
          if(v.y>=lo&&v.y<=hi)box.expandByPoint(v);
          const w=corners[(k+1)%corners.length];
          for(const h of [lo,hi]){
            if(!((v.y<h&&w.y>h)||(v.y>h&&w.y<h)))continue;
            box.expandByPoint(p.copy(v).lerp(w,(h-v.y)/(w.y-v.y)));
          }
        }
      }
    });
  });
  assert.ok(bands.every(b=>!b.isEmpty()&&[...b.min,...b.max].every(Number.isFinite)),
    car.line.name+' missing or nonfinite chassis geometry');
  const trimmed=bands.map(b=>b.clone().expandByScalar(-TOLERANCE));
  const outer=bands.reduce((box,band)=>box.union(band),new Box3());
  const radius=Math.hypot(Math.max(Math.abs(outer.min.x),Math.abs(outer.max.x)),
    Math.max(Math.abs(outer.min.z),Math.abs(outer.max.z)));
  return {bands:trimmed,outer,radius};
}

function cells(box,visit){
  const {min,max}=box,bin=v=>Math.floor(v/CELL);
  for(let x=bin(min.x);x<=bin(max.x);x++){
    for(let y=bin(min.y);y<=bin(max.y);y++){
      for(let z=bin(min.z);z<=bin(max.z);z++)visit(x+','+y+','+z);
    }
  }
}

function segment(a,b,shape,slack=0){
  const mid=interpolate(a,b,.5),matrix=new Matrix4().makeRotationY(mid.angle).setPosition(mid.position);
  const rotation=2*shape.radius*Math.sin(Math.abs(b.angle-a.angle)/4);
  const pad=b.position.clone().sub(a.position).multiplyScalar(.5).applyAxisAngle(V(0,1,0),-mid.angle);
  pad.set(Math.abs(pad.x)+rotation+slack,Math.abs(pad.y)+slack,Math.abs(pad.z)+rotation+slack);
  const bounds=shape.outer.clone().expandByVector(pad).applyMatrix4(matrix);
  const size=Math.max(pad.x,pad.y,pad.z)-slack;
  return {a,b,mid,matrix,bounds,pad,shape,size,slack};
}

function split({a,b,mid,shape,slack}){
  return [segment(a,mid,shape,slack),segment(mid,b,shape,slack)];
}

function meshName(o,root){
  const path=[];
  for(;o&&o!==root;o=o.parent)if(o.name)path.unshift(o.name);
  return path.join(' / ');
}

function geometryBins(roots,moving,tracks){
  const grid=new Map();
  const regions=tracks.map(track=>track.reduce((box,p)=>box.union(p.bounds),new Box3()));
  for(const track of tracks)for(const p of track)cells(p.bounds,k=>{
    if(!grid.has(k))grid.set(k,{bounds:new Box3(),faces:[]});
    grid.get(k).bounds.union(p.bounds);
  });
  const scratch=new Box3();
  let indexed=0;
  for(const root of roots){
    root.updateWorldMatrix(true,true);
    function visit(o){
      if(!o.visible||moving.has(o))return;
      if(o.isMesh){
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        scratch.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        if(regions.some(box=>box.intersectsBox(scratch))){
          const name=meshName(o,root);
          triangles(o,o.matrixWorld,face=>{
            scratch.setFromPoints([face.a,face.b,face.c]);
            let entry;
            cells(scratch,k=>{
              const bin=grid.get(k);
              if(!bin||!bin.bounds.intersectsBox(scratch))return;
              if(!entry){entry={name,face:face.clone(),bounds:scratch.clone(),stamp:-1};indexed++;}
              bin.faces.push(entry);
            });
          });
        }
      }
      for(const child of o.children)visit(child);
    }
    visit(root);
  }
  return {grid,indexed};
}

const faceIn=new Triangle(),envelope=new Box3(),inverse=new Matrix4();
function contact(track,face){
  inverse.copy(track.matrix).invert();
  faceIn.copy(face);
  for(const v of [faceIn.a,faceIn.b,faceIn.c])v.applyMatrix4(inverse);
  const {bands}=track.shape;
  if(!bands.some(box=>envelope.copy(box).expandByVector(track.pad).intersectsTriangle(faceIn)))return null;
  const hit=bands.find(box=>box.intersectsTriangle(faceIn));
  if(hit)return {kind:'intersection',pose:report(track.mid),
    body:[xyz(hit.min),xyz(hit.max)],face:[faceIn.a,faceIn.b,faceIn.c].map(xyz)};
  if(track.size<.00025)return {kind:'unresolved near contact',pose:report(track.mid)};
  for(const part of split(track)){
    const found=contact(part,face);
    if(found)return found;
  }
  return null;
}

function failure(name,hits){
  assert.equal(hits.length,0,name+'\n'+hits.slice(0,18).map(r=>JSON.stringify(r)).join('\n'));
}

let built;
function assembly(){
  if(!built)built=interior();
  return built;
}

function routes(car){
  const {line}=car;
  const shape=cabinBands(car,0);
  const path=line.path.map(point);
  assert.equal(path.length,41*line.samples+1,line.name+' guide point count');
  const forward=line.route(1,0,true).legs[0],reverse=line.route(0,1,true).legs[0];
  assert.ok(Math.abs(line.meter.at(-1)-forward.length)<1e-8);
  assert.equal(reverse.length,forward.length);
  for(const [i,stop] of line.stops.entries()){
    const expected=path[((i||42)-1)*line.samples];
    assert.ok(expected.position.distanceTo(point(stop.center).position)<1e-7);
    assert.ok(Math.abs(expected.angle-stop.center.angle)<1e-7);
  }
  return path.slice(1).map((p,i)=>{
    const track=segment(path[i],p,shape);
    const t=(line.meter[i]+line.meter[i+1])/(2*forward.length);
    for(const raw of [forward.sample(t),reverse.sample(1-t)]){
      const actual=point(raw);
      assert.ok(track.mid.position.distanceTo(actual.position)<1e-7&&
        Math.abs(track.mid.angle-actual.angle)<1e-7,line.name+' runtime guide departed from its indexed segments');
    }
    return track;
  });
}

test('all twelve blade guides clear the actual station and installed interior',()=>{
  const geo=assembly(),cars=geo.network.blades?.cars;
  assert.equal(cars?.length,12,'Missing installed crew and cargo cars');
  assert.deepEqual(cars.map(c=>c.line.id).sort((a,b)=>a-b),bladeLines.map(l=>l.id).sort((a,b)=>a-b));
  const tracks=cars.map(routes);
  const moving=new Set([...cars,...geo.network.pylons].map(c=>c.body));
  const {grid,indexed}=geometryBins([station(),geo.root],moving,tracks);
  const hits=[];
  let stamp=0;
  for(const [i,track] of tracks.entries()){
    const title=cars[i].line.name;
    for(const [n,segment] of track.entries()){
      const leg=Math.floor(n/cars[i].line.samples)+1;
      stamp++;
      const found=new Set();
      cells(segment.bounds,k=>{
        for(const field of grid.get(k)?.faces??[]){
          if(field.stamp===stamp||!field.bounds.intersectsBox(segment.bounds)||found.has(field.name))continue;
          field.stamp=stamp;
          const hit=contact(segment,field.face);
          if(!hit)continue;
          found.add(field.name);
          const key=title+' '+leg+' / '+field.name;
          if(!hits.some(r=>r.key===key))hits.push({key,...hit});
        }
      });
    }
  }
  console.log(tracks.reduce((n,p)=>n+p.length,0),'authored guide intervals;',indexed,'nearby static triangles');
  failure('Blade guide obstruction',hits);
});

function posedBox(bounds,frame,padding){
  const center=bounds.getCenter(V()).applyMatrix4(frame.matrix);
  const halfSize=bounds.getSize(V()).multiplyScalar(.5).add(padding);
  return new OBB(center,halfSize,new Matrix3().setFromMatrix4(frame.matrix));
}
const none=V();
function components(frame,pad){
  return frame.shape.bands.map(box=>posedBox(box,frame,pad));
}
function overlaps(a,b){
  return a.some(x=>b.some(y=>x.intersectsOBB(y,1e-9)));
}

function pairContact(a,b){
  if(!a.bounds.intersectsBox(b.bounds)||!overlaps(components(a,a.pad),components(b,b.pad)))return null;
  if(overlaps(components(a,none),components(b,none))){
    return {kind:'intersection',left:report(a.mid),right:report(b.mid)};
  }
  if(Math.max(a.size,b.size)<.00025){
    return {kind:'unresolved near contact',left:report(a.mid),right:report(b.mid)};
  }
  if(a.size>b.size){
    for(const part of split(a)){
      const hit=pairContact(part,b);
      if(hit)return hit;
    }
  }else{
    for(const part of split(b)){
      const hit=pairContact(a,part);
      if(hit)return hit;
    }
  }
  return null;
}

function carPairs(left,right){
  const grid=new Map(),seen=new Set();
  for(const b of right)cells(b.bounds,k=>{
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push(b);
  });
  for(const a of left){
    seen.clear();
    let hit;
    cells(a.bounds,k=>{
      if(hit)return;
      for(const b of grid.get(k)??[]){
        if(seen.has(b))continue;
        seen.add(b);
        hit=pairContact(a,b);
        if(hit)break;
      }
    });
    if(hit)return hit;
  }
  return null;
}

function parked(car){
  const opened=cabinBands(car,1);
  const parked=car.line.stops.map(s=>{
    const p=point(s.center);
    return segment(p,p,opened);
  });
  car.draw(car.line.stops[0].center,0,0);
  return parked;
}

function historic(car){
  const {line}=car,shape=cabinBands(car,0),track=[];
  for(const sign of [1,2])for(const [from,to] of [[0,sign],[sign,0]]){
    const leg=line.route(from,to,true).legs.find(l=>l.sample);
    const n=Math.ceil(leg.length/.18);
    let a=point(leg.sample(0));
    for(let i=1;i<=n;i++){
      const b=point(leg.sample(i/n));
      if(Math.max(Math.abs(a.position.y),Math.abs(b.position.y))>=37){
        // getPointAt on the historic Catmull-Rom path is not piecewise
        // linear. Pad a sampled chord by its full nominal arc increment.
        track.push(segment(a,b,shape,.19));
      }
      a=b;
    }
  }
  return track.concat(parked(car));
}

test('independent blade cars and the legacy lift can move or park simultaneously',()=>{
  const geo=assembly(),cars=geo.network.blades?.cars;
  assert.equal(cars?.length,12);
  const hits=[];
  let pairs=0;
  for(const line of lines){
    const service=cars.filter(c=>c.line.tip.number===line.number).map(car=>{
      const shape=cabinBands(car,0),path=car.line.path.map(point);
      const moving=path.slice(1).map((p,i)=>segment(path[i],p,shape));
      return {name:car.line.name,track:moving.concat(parked(car))};
    });
    assert.equal(service.length,4);
    const legacy=geo.network.pylons.find(c=>c.line.number===line.number);
    const participants=[...service,{name:legacy.line.name,track:historic(legacy)}];
    for(const [i,a] of participants.entries())for(const b of participants.slice(i+1)){
      pairs++;
      const hit=carPairs(a.track,b.track);
      if(hit)hits.push({left:a.name,right:b.name,...hit});
    }
  }
  assert.equal(pairs,30);
  console.log(pairs,'independent car pairings including reverse legacy yaw');
  failure('Simultaneous car intersection',hits);
});
