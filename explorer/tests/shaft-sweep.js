import assert from 'node:assert/strict';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {deck} from '../src/ring-layout.js';

const contactTolerance=.00008;
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export const origin=p=>V(p.x,p.y+deck,p.z);
export const shown=v=>v.toArray().map(n=>+n.toFixed(4));
const axis=V(0,1,0);

function triangles(mesh,matrix,visit){
  const {index,attributes:{position}}=mesh.geometry;
  const a=V(),b=V(),c=V(),face=new Triangle(a,b,c),ids=index?.array;
  const vertices=position.clone().applyMatrix4(matrix);
  for(let i=0;i<(ids?.length??position.count);i+=3){
    a.fromBufferAttribute(vertices,ids?ids[i]:i);
    b.fromBufferAttribute(vertices,ids?ids[i+1]:i+1);
    c.fromBufferAttribute(vertices,ids?ids[i+2]:i+2);
    visit(face);
  }
}

export function cabin(car){
  car.draw(car.line.stops[0].center,0,0);
  car.body.updateWorldMatrix(true,true);
  const local=car.body.matrixWorld.clone().invert();
  // Read the closed chassis in bands so the wider roof and underframe meet
  // the sill on their own heights. Passenger space uses the closed walls.
  const levels=[-Infinity,.0061,2.4101,2.4799,Infinity];
  const bands=levels.slice(1).map(()=>new Box3());
  car.body.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    triangles(mesh,local.clone().multiply(mesh.matrixWorld),({a,b,c})=>{
      const points=[a,b,c];
      for(const [i,box] of bands.entries()){
        const lo=levels[i],hi=levels[i+1];
        for(const [j,p] of points.entries()){
          if(p.y>=lo&&p.y<=hi)box.expandByPoint(p);
          const q=points[(j+1)%points.length];
          for(const y of [lo,hi]){
            if((p.y<y&&q.y>y)||(p.y>y&&q.y<y))box.expandByPoint(p.clone().lerp(q,(y-p.y)/(q.y-p.y)));
          }
        }
      }
    });
  });
  assert.ok(bands.every(b=>!b.isEmpty()&&[...b.min,...b.max].every(Number.isFinite)));
  const full=bands.reduce((whole,b)=>whole.union(b),new Box3());
  const r=Math.hypot(Math.max(-full.min.x,full.max.x),Math.max(-full.min.z,full.max.z));
  // Trim less than a tenth of a millimetre to allow tangent contact at the
  // nominal 1.420 m door face. A protruding panel remains part of the scan.
  return {bands:bands.map(box=>box.expandByScalar(-contactTolerance)),full,r};
}

export function track(leg,body,from,to){
  const a=origin(leg.start),b=origin(leg.end),half=(from+to)/2;
  const turn=leg.end.angle-leg.start.angle;
  const yaw=leg.start.angle+turn*half;
  const pose=a.clone().lerp(b,half);
  const transform=new Matrix4().makeRotationY(yaw).setPosition(pose);
  const twist=2*body.r*Math.sin(Math.abs(turn)*(to-from)/4);
  const shift=b.sub(a).multiplyScalar((to-from)/2).applyAxisAngle(axis,-yaw);
  const padding=V(Math.abs(shift.x)+twist,Math.abs(shift.y),Math.abs(shift.z)+twist);
  const world=body.full.clone().expandByVector(padding).applyMatrix4(transform);
  return {leg,body,from,to,half,pose,yaw,padding,world,local:transform.invert()};
}

const scratch=new Triangle(),padded=new Box3();
function contact(interval,face){
  scratch.copy(face);
  for(const p of [scratch.a,scratch.b,scratch.c])p.applyMatrix4(interval.local);
  const {leg,body,from,to,half,pose,yaw,padding}=interval;
  if(!body.bands.some(box=>padded.copy(box).expandByVector(padding).intersectsTriangle(scratch)))return null;
  const hit=body.bands.find(box=>box.intersectsTriangle(scratch));
  if(hit)return {point:shown(pose),yaw:+yaw.toFixed(5),t:+half.toFixed(5),band:[shown(hit.min),shown(hit.max)]};
  // With no rotation this is an exact continuous vertical sweep. A broad
  // hit is real even if its triangle misses the midpoint pose.
  if(leg.end.angle===leg.start.angle)return {vertical:[shown(origin(leg.start)),shown(origin(leg.end))]};
  if(padding.length()<.00025)return {near:shown(pose),t:+half.toFixed(5)};
  return contact(track(leg,body,from,half),face)??contact(track(leg,body,half,to),face);
}

function name(mesh,root){
  const path=[];
  for(let o=mesh;o&&o!==root;o=o.parent)if(o.name)path.unshift(o.name);
  return path.join(' / ');
}

export function scan(root,car,paths){
  const found=new Map(),bounds=new Box3(),faceBounds=new Box3();
  let checked=0;
  root.updateWorldMatrix(true,true);
  function visit(mesh){
    if(!mesh.visible||mesh===car.body)return;
    if(mesh.isMesh){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      const nearby=paths.filter(p=>p.world.intersectsBox(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld)));
      if(nearby.length){
        const label=name(mesh,root);
        triangles(mesh,mesh.matrixWorld,face=>{
          faceBounds.makeEmpty().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c);
          const candidate=nearby.filter(p=>p.world.intersectsBox(faceBounds));
          if(candidate.length)checked++;
          for(const path of candidate){
            const key=path.leg.id+' / '+label;
            const hit=contact(path,face);
            if(!hit)continue;
            if(found.has(key))found.get(key).faces++;
            else found.set(key,{name:key,faces:1,hit,triangle:[face.a,face.b,face.c].map(shown)});
          }
        });
      }
    }
    for(const child of mesh.children)visit(child);
  }
  visit(root);
  return {checked,hits:[...found.values()]};
}
