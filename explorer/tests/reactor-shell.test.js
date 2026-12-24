import test from 'node:test';
import assert from 'node:assert/strict';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {Box3,Group,Line3,Matrix4,Raycaster,Triangle,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {plants} from '../src/service-plan.js';
import {interior} from '../src/interior.js';
import {station,materials} from '../src/station.js';
import {apronY,grilleCount,grillePhase,grilleStart,grilleEnd,pocket,slatPitch} from '../src/reactor-shell.js';

import hatchFilm from './reactor-hatch-relief-samples.json' with {type:'json'};

const raw=buildCore(materials());
const preview=buildCore(materials(),{preview:true});
const dish=raw.getObjectByName('Lower core and fusion reactor');
const turn=Math.PI*2;
const radius=o=>o.geometry.parameters.points.reduce((r,p)=>Math.max(r,p.x),0);
const v=(radius,angle,y)=>new Vector3(radius*Math.cos(angle),y,radius*Math.sin(angle));

test('six barrels on the arm axes enclose the air drum at its minimum occupied radius',t=>{
  const barrels=dish.children.filter(o=>o.name==='Reactor collar support');
  assert.equal(barrels.length,6);
  const main=raw.getObjectByName('Angular lower shoulder and neck');
  const rim=raw.getObjectByName('Fusion saucer outer rim');
  assert.equal(radius(main),91.93);
  assert.ok(main.geometry.parameters.points.some(p=>p.y===-37.68&&p.x===91.44));
  assert.equal(radius(raw.getObjectByName('Lower core shoulder rim')),92.23);
  assert.equal(radius(rim),73.4);
  const drum=main.geometry.parameters.points.filter(p=>p.y<=-112&&p.y>=-119);
  const width=Math.max(...drum.map(p=>p.x))/radius(rim);
  assert.equal(Math.max(...drum.map(p=>p.x)),28.8);
  assert.ok(width<.393&&width>.392);
  t.diagnostic('Drum and dish radius ratio '+width.toFixed(4));
  for(const [i,m] of barrels.entries()){
    const a=i*turn/6;
    assert.ok(m.position.distanceTo(v(60,a,0))<.001);
    const base=m.geometry.parameters.points[0];
    assert.ok(Math.abs(base.y+118)<.001&&Math.abs(base.x-5.55)<.001);
  }
});

test('the optimized shoulder retains the native profile and co-tessellated circumferential joints',()=>{
  const name='Angular lower shoulder and neck';
  const native=raw.getObjectByName(name).geometry.parameters;
  const reduced=preview.getObjectByName(name).geometry.parameters;
  assert.equal(native.segments,96);
  assert.equal(reduced.segments,60);
  assert.deepEqual(reduced.points,native.points);
  const root=preview.getObjectByName('Lower core and fusion reactor');
  const features=root.children.filter(o=>['Lower core shoulder rim','Recessed circumferential joint'].includes(o.name));
  assert.equal(features.length,14);
  for(const mesh of features)assert.equal(mesh.geometry.parameters.segments,reduced.segments);
});

test('each post meets both pressure skins around its full rim and stops above the gallery',t=>{
  for(const core of [raw,preview]){
    core.updateMatrixWorld(true);
    const lower=core.getObjectByName('Fusion reactor saucer and dish');
    const upper=core.getObjectByName('Angular lower shoulder and neck');
    const roof=plants.find(area=>area.key==='generator').top+.176;
    const posts=core.getObjectByName('Lower core and fusion reactor').children.filter(o=>o.name==='Reactor collar support');
    const ray=new Raycaster();
    let minimum=Infinity,checks=0;
    for(const post of posts){
      const profile=post.geometry.parameters.points;
      for(const [point,skin,sign] of [[profile[0],lower,-1],[profile.at(-1),upper,1]]){
        if(sign<0)assert.ok(point.y-roof>.60,'post projects into the chamber gallery');
        for(let j=0;j<48;j++){
          const origin=v(point.x,j*turn/48,-95).add(post.position);
          ray.set(origin,new Vector3(0,sign,0));
          const hit=ray.intersectObject(skin,false)[0];
          assert.ok(hit,'missing skin behind mount');
          const overlap=(point.y-hit.point.y)*sign;
          assert.ok(overlap>.02,'unsupported rim at '+origin.toArray()+' by '+overlap);
          minimum=Math.min(minimum,overlap);
          checks++;
        }
      }
    }
    assert.equal(checks,576);
    t.diagnostic(upper.geometry.parameters.segments+' stations, '+checks+' post contact rays, minimum overlap '+minimum.toFixed(3)+' m');
  }
});


test('both slat banks stand within real pockets, with solid plate between openings',()=>{
  const root=station();
  root.updateMatrixWorld(true);
  const lower=root.getObjectByName('Lower core and fusion reactor');
  assert.ok(lower instanceof Group);
  const ray=new Raycaster();
  function sample(r,a){
    ray.set(v(r,a,-225),new Vector3(0,1,0));
    const hit=ray.intersectObject(lower,true)[0];
    assert.ok(hit,'Open pressure hull');
    return hit.point.y-apronY(r);
  }
  for(let i=0;i<grilleCount;i++){
    const a=i*turn/grilleCount+grillePhase;
    for(let j=0;j<18;j++){
      const r=grilleStart+(.23+j)*slatPitch;
      assert.ok(Math.abs(sample(r+.6,a+turn/grilleCount/2))<.03);
      assert.ok(Math.abs(sample(r+.6,a)-.17)<.03);
      for(const side of [-1,1]){
        const angle=a+side*.086;
        const floor=sample(r+.70*slatPitch,angle),lip=sample(r+.456*slatPitch,angle);
        assert.ok(floor>pocket-.08&&floor<pocket+.04,'Broken grille well '+floor);
        assert.ok(lip>.38&&lip<.85,'Missing or blocked louvre '+lip);
      }
    }
  }
});

const model=interior();
model.root.updateMatrixWorld(true);

test('the stepped shoulder encloses the whole lower Core including the water gallery and lifts',t=>{
  for(const core of [raw,preview]){
    const profiles=['Angular lower shoulder and neck','Fusion reactor saucer and dish']
      .map(name=>core.getObjectByName(name).geometry.parameters);
    const point=new Vector3(),cache=new Map();
    function envelope(y){
      if(cache.has(y))return cache.get(y);
      let maximum=0;
      for(const {points,segments} of profiles){
        const facet=Math.cos(Math.PI/segments);
        for(let j=1;j<points.length;j++){
          const a=points[j-1],b=points[j];
          if(y<Math.min(a.y,b.y)||y>Math.max(a.y,b.y))continue;
          const r=a.y===b.y?Math.max(a.x,b.x):a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
          maximum=Math.max(maximum,r*facet);
        }
      }
      cache.set(y,maximum);
      return maximum;
    }
    const facet=Math.cos(Math.PI/profiles[1].segments);
    let minimum=Infinity,checked=0,limiting,clearance=Infinity,behind=0;
    model.root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const points=mesh.geometry.attributes.position;
      for(let i=0;i<points.count;i++){
        point.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld);
        if(point.y>-13||point.y< -166)continue;
        const r=Math.hypot(point.x,point.z);
        if(r>153)continue;
        const margin=envelope(point.y)-r;
        // The radial envelope does not catch a deck protruding through
        // the sloped underside between the two vertical grille reveals.
        if(point.y< -118&&r>=grilleStart*facet&&r<=grilleEnd){
          clearance=Math.min(clearance,point.y-apronY(r/facet)-pocket);
          behind++;
        }
        checked++;
        if(margin<minimum){minimum=margin;limiting=mesh.name;}
      }
    });
    assert.ok(checked>4000000);
    assert.ok(behind>10000&&clearance>.60,'Grille clearance '+clearance+' at '+behind+' vertices');
    t.diagnostic(behind+' vertices inside the grilles, minimum gap '+clearance.toFixed(3)+' m');
    assert.ok(minimum>.60,limiting+' '+minimum);
    t.diagnostic(profiles[0].segments+' stations, '+checked+' lower vertices, minimum radial margin '+minimum.toFixed(3)+' m at '+limiting);
  }
});

test('all twelve feed hatches clear the upper curve of the saucer',()=>{
  raw.updateMatrixWorld(true);
  const ray=new Raycaster();
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    const bearing=(i+.5)*turn/6+side*.192;
    for(const r of [35,40,46,52,58,64,68]){
      ray.set(v(r,bearing,-99),new Vector3(0,-1,0));
      const hit=ray.intersectObject(dish,true)[0];
      assert.equal(hit?.object.name,'Paired feed hatches','Buried hatch at '+[i,side,r]);
    }
  }
});

// Check the concealed parts of the supports too. A good contact
// with a skin alone would still allow a post to cross the deck behind it.
test('the collars, sleeves and side pipes miss the labs and gallery roof',()=>{
  const hit=indexStructure(model.root);
  const bands=[
    [54.30,65.70,-118.05,-74.00,-6.32,6.32],
    [54.45,65.55,-74.00,-68.15,-6.32,6.32],
    [55.25,64.75,-68.15,-55.10,-5.55,5.55],
  ];
  for(let i=0;i<6;i++){
    const pose=new Matrix4().makeRotationY(i*turn/6);
    for(const band of bands)assert.deepEqual(hit(pose,clearanceBox(...band)),[]);
  }
});

test('all 72 native hatch castings match the film coordinates and form outward closed solids', t=>{
  const mesh=raw.getObjectByName('Fluted feed hatch castings');
  const {index,attributes:{position}}=mesh.geometry;
  const verticesPerRib=72,trianglesPerRib=140;
  assert.equal(mesh.material.name,'Titanium');
  assert.equal(position.count,72*verticesPerRib);
  assert.equal(hatchFilm.length,position.count);
  assert.equal(index.count,72*trianglesPerRib*3);
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3();
  let maximum=0,minVolume=Infinity;
  for(let i=0;i<position.count;i++){
    a.fromBufferAttribute(position,i);
    b.fromArray(hatchFilm[i]);
    maximum=Math.max(maximum,a.distanceTo(b));
  }
  assert.ok(maximum<.00004,'Film vertex error '+maximum);
  for(let rib=0;rib<72;rib++){
    const directed=new Set();
    let volume=0;
    for(let triangle=0;triangle<trianglesPerRib;triangle++){
      const base=3*(rib*trianglesPerRib+triangle);
      const corners=[index.getX(base),index.getX(base+1),index.getX(base+2)];
      for(let k=0;k<3;k++){
        const i=corners[k],j=corners[(k+1)%3];
        assert.ok(i>=rib*verticesPerRib&&i<(rib+1)*verticesPerRib);
        const edge=i+'/'+j,reverse=j+'/'+i;
        assert.ok(i!==j&&!directed.has(edge),'Degenerate or repeated casting edge');
        if(!directed.delete(reverse))directed.add(edge);
      }
      a.fromBufferAttribute(position,corners[0]);b.fromBufferAttribute(position,corners[1]);
      c.fromBufferAttribute(position,corners[2]);
      volume+=a.dot(n.crossVectors(b,c))/6;
    }
    assert.equal(directed.size,0,'Open casting '+rib);
    assert.ok(volume>0,'Inward casting '+rib);
    minVolume=Math.min(minVolume,volume);
  }
  assert.equal(preview.getObjectByName('Fluted feed hatch castings'),undefined);
  assert.equal(buildCore(materials(),{fitCoreCastings:false}).getObjectByName('Fluted feed hatch castings'),undefined);
  t.diagnostic('5184 film vertices, maximum '+maximum.toFixed(6)+' m; 72 closed castings, minimum signed volume '+minVolume.toFixed(3)+' m³');
});

test('rib feet remain embedded and tapered crests exposed between every fitted row',t=>{
  raw.updateMatrixWorld(true);
  const mesh=raw.getObjectByName('Fluted feed hatch castings');
  const stock=dish.children.filter(part=>[
    'Paired feed hatches','Feed hatch returns','Reactor feed recess','Cap raised web',
  ].includes(part.name));
  const {position}=mesh.geometry.attributes;
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  ray.far=16;
  const a=new Vector3(),b=new Vector3(),sample=new Vector3();
  const lift=[-.10,.06,.36,.76,.76,.36,.06,-.10];
  let maximum=0,minFoot=Infinity,minCrest=Infinity,points=0;
  function seat(point){
    ray.set(new Vector3(point.x,-110.5,point.z),down);
    const hit=ray.intersectObjects(stock,false)[0];
    assert.equal(hit?.object.name,'Paired feed hatches','Rib intersects a scored recess or leaves hatch');
    assert.ok(hit.face.normal.y>.90);
    return hit.point.y;
  }
  for(let rib=0;rib<72;rib++){
    const first=rib*72;
    for(let row=0;row<9;row++){
      const taper=row===0||row===8?.27:row===1||row===7?.87:1;
      for(let k=0;k<8;k++){
        a.fromBufferAttribute(position,first+row*8+k);
        maximum=Math.max(maximum,Math.abs(a.y-seat(a)-lift[k]*taper));
        points++;
      }
      for(const [k0,k1] of [[0,0],[7,7],[3,4]]){
        if(row===8)continue;
        a.fromBufferAttribute(position,first+row*8+k0);
        b.fromBufferAttribute(position,first+(row+1)*8+k1);
        sample.copy(a).lerp(b,.5);
        const base=seat(sample);
        if(k0===k1)minFoot=Math.min(minFoot,base-sample.y);
        else {
          const hit=ray.intersectObject(mesh,false)[0];
          assert.ok(hit,'Missing crest between fitted rows');
          minCrest=Math.min(minCrest,hit.point.y-base);
        }
      }
    }
  }
  assert.equal(points,5184);
  assert.ok(maximum<.00004,'Fitted seat-height error '+maximum);
  assert.ok(minFoot>.025,'Casting foot is lifted '+minFoot);
  assert.ok(minCrest>.30,'Missing tapered crest '+minCrest);
  t.diagnostic('5184 seat heights, max '+maximum.toFixed(6)+' m; 1152 mid-foot seats min '+minFoot.toFixed(4)+' m; 576 mid-crest rays min '+minCrest.toFixed(4)+' m');
});

test('every closed hatch rib stays clear of the six strut envelopes and inhabited chambers',t=>{
  const mesh=raw.getObjectByName('Fluted feed hatch castings');
  const {index,attributes:{position}}=mesh.geometry;
  const roof=plants.find(area=>area.key==='generator').top+.176;
  const axes=Array.from({length:6},(_,i)=>v(60,i*turn/6,0));
  const triangle=new Triangle(),corners=[triangle.a,triangle.b,triangle.c];
  const closest=new Vector3(),point=new Vector3(),pose=new Matrix4(),edge=new Line3();
  const intersectsInterior=indexStructure(model.root);
  let minStrut=Infinity,minRoof=Infinity;
  for(let i=0;i<index.count;i+=3){
    for(let k=0;k<3;k++){
      corners[k].fromBufferAttribute(position,index.getX(i+k));
      minRoof=Math.min(minRoof,corners[k].y-roof);
      corners[k].y=0;
    }
    for(const axis of axes){
      // A vertical face projects to a line in the support-cylinder plane.
      let distance=Infinity;
      if(triangle.getArea()>.00000001)distance=triangle.closestPointToPoint(axis,closest).distanceTo(axis);
      else for(let k=0;k<3;k++){
        const a=corners[k],b=corners[(k+1)%3];
        const d=a.equals(b)?a.distanceTo(axis):edge.set(a,b).closestPointToPoint(axis,true,closest).distanceTo(axis);
        distance=Math.min(distance,d);
      }
      minStrut=Math.min(minStrut,distance-6.65);
    }
  }
  for(let rib=0;rib<72;rib++){
    const bound=new Box3();
    for(let i=0;i<72;i++)bound.expandByPoint(point.fromBufferAttribute(position,rib*72+i));
    assert.deepEqual(intersectsInterior(pose,bound),[],'Interior crosses hatch casting '+rib);
  }
  assert.ok(minStrut>.75,'Strut clearance '+minStrut);
  assert.ok(minRoof>.60,'Gallery roof clearance '+minRoof);
  t.diagnostic('72 full rib volumes clear all interior triangles; minimum strut envelope '+minStrut.toFixed(3)+' m, gallery roof '+minRoof.toFixed(3)+' m');
});
