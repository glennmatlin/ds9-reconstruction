import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Ray,Triangle,Vector3} from 'three';
import {bayFloor,bayHeight,bayUpper,docked,stair,upperY} from '../src/bay-plan.js';
import {maintenancePath} from '../src/bay-visit.js';
import {bayGate,bayOffset,landings} from '../src/hangar-layout.js';
import {interior} from '../src/interior.js';
import {deck,locate,relative,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {resolve,visitorRadius,wallIndex} from '../src/walk.js';

const stride=.10,cell=2,floorRelief=.0251;
const region=new Box3(new Vector3(-21,-.25,-15.1),new Vector3(32.2,9.01,15.1));
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0);
const point=new Vector3(),hitPoint=new Vector3(),ray=new Ray();
const round=n=>+n.toFixed(3);
const bin=n=>Math.floor(n/cell);
const key=(x,z)=>x+64*z;
const radius=visitorRadius;

function candidateMeshes(...roots){
  const meshes=[];
  for(const root of roots){
    root.updateWorldMatrix(true,true);
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const {geometry}=mesh;
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      meshes.push({mesh,box:geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)});
    });
  }
  return meshes;
}

function bayTriangles(meshes,pose){
  const frame=new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,deck,pose.z);
  const world=region.clone().applyMatrix4(frame),inverse=frame.clone().invert();
  const map=new Map();
  for(const {mesh,box} of meshes){
    if(!world.intersectsBox(box))continue;
    const {geometry:{attributes:{position},index}}=mesh;
    const matrix=inverse.clone().multiply(mesh.matrixWorld);
    const local=new Float64Array(position.count*3);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(local,i*3);
    }
    const part=(mesh.parent.name||mesh.name)+' / '+mesh.material.name;
    for(let i=0;i<(index?.count??position.count);i+=3){
      const a=3*(index?index.getX(i):i),b=3*(index?index.getX(i+1):i+1),c=3*(index?index.getX(i+2):i+2);
      const min=(k)=>Math.min(local[a+k],local[b+k],local[c+k]);
      const max=(k)=>Math.max(local[a+k],local[b+k],local[c+k]);
      const l=min(0),r=max(0),low=min(1),high=max(1),n=min(2),f=max(2);
      if(r<region.min.x||l>region.max.x||f<region.min.z||n>region.max.z||
        high<region.min.y||low>region.max.y)continue;
      const triangle=new Triangle(new Vector3().fromArray(local,a),new Vector3().fromArray(local,b),new Vector3().fromArray(local,c));
      const face={triangle,l,r,low,high,n,f,part};
      for(let j=bin(Math.max(n,region.min.z));j<=bin(Math.min(f,region.max.z));j++){
        for(let k=bin(Math.max(l,region.min.x));k<=bin(Math.min(r,region.max.x));k++){
          const slot=key(k,j);
          if(!map.has(slot))map.set(slot,[]);
          map.get(slot).push(face);
        }
      }
    }
  }
  return map;
}

function vertical(map,x,z,y,direction,extent){
  const near=map.get(key(bin(x),bin(z)))??[];
  ray.set(point.set(x,y,z),direction);
  let distance=extent,result;
  for(const {triangle,l,r,n,f,low,high,part} of near){
    if(x<l||x>r||z<n||z>f||direction.y>0&&(high<y||low>y+distance)||
      direction.y<0&&(low>y||high<y-distance))continue;
    const hit=ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,hitPoint);
    if(!hit||Math.abs(hit.y-y)>=distance)continue;
    distance=Math.abs(hit.y-y);
    result={y:hit.y,part};
  }
  return result;
}

function slice(points,y,upper){
  const next=[];
  let a=points.at(-1),inside=upper?a.y<=y:a.y>=y;
  for(const b of points){
    const keep=upper?b.y<=y:b.y>=y;
    if(inside!==keep){
      const t=(y-a.y)/(b.y-a.y);
      next.push(new Vector3(a.x+(b.x-a.x)*t,y,a.z+(b.z-a.z)*t));
    }
    if(keep)next.push(b);
    a=b;inside=keep;
  }
  return next;
}

function touchesCircle(triangle,x,z,y,top){
  const below=slice([triangle.a,triangle.b,triangle.c],top,true);
  if(!below.length)return false;
  const polygon=slice(below,y,false);
  let inside=false;
  for(const [i,a] of polygon.entries()){
    const b=polygon[(i+1)%polygon.length];
    const u=b.x-a.x,v=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v||1)));
    if((a.x+u*t-x)**2+(a.z+v*t-z)**2<radius**2)return true;
    if((a.z>z)!==(b.z>z)&&x<a.x+u*(z-a.z)/v)inside=!inside;
  }
  return inside;
}

function intrusion(map,x,z,y,top){
  const run=stair.top-stair.x;
  const ahead=Math.max(0,Math.min(run,x+radius-stair.x));
  const tread=Math.round(36*ahead/run)*upperY/36+.0045;
  const inFlight=x+radius>=stair.x&&x-radius<=stair.top&&Math.abs(z-stair.z)<stair.half;
  for(let j=bin(z-radius);j<=bin(z+radius);j++)for(let i=bin(x-radius);i<=bin(x+radius);i++){
    for(const face of map.get(key(i,j))??[]){
      if(x-radius>face.r||x+radius<face.l||z-radius>face.f||z+radius<face.n||
        y>face.high||top<face.low)continue;
      // Allow the toe to meet an actual tread ahead of the center, even
      // before the first riser. Other objects retain the same body probe.
      const stepFace=inFlight&&face.l>=stair.x-.002&&face.r<=stair.top+.002&&
        face.n>=stair.z-stair.half-.002&&face.f<=stair.z+stair.half+.002;
      const landingEdge=inFlight&&face.l>=stair.top-.002&&face.high<=upperY+.001&&
        face.n>=-7.502&&face.f<=-.148;
      const base=stepFace||landingEdge?Math.max(y,tread):y;
      if(touchesCircle(face.triangle,x,z,base,top))return face;
    }
  }
}

function entry(site){
  return [[bayGate-1.28,bayOffset],[bayGate,bayOffset],[bayGate+1.23,bayOffset],[-16.66,13.49]]
    .map(([x,z])=>locate(site.pose,x,z));
}

function craftSpace(site,x,z){
  return docked(site.letter)&&x>-9.70&&x<10.71&&z>-2.95&&z<2.72;
}

function hatchSpace(site,x,z){
  return docked(site.letter)&&Math.abs(x+6.16)<.57&&z>=2.72&&z<3.49;
}

const geo=interior(),hull=station(),launch=geo.network.launch;
for(const berth of launch.fleet)berth.position(0,0,0);
const meshes=candidateMeshes(geo.root,hull);
const collision=Object.fromEntries([ringLevel,bayUpper].map(level=>
  [level,wallIndex(geo.walls[level].filter(edge=>!edge.mapOnly))]));
const reports=landings.map(site=>{
  const map=bayTriangles(meshes,site.pose),failures=new Map(),hatches=new Map(),cabin=new Map();
  const route=[...entry(site),...maintenancePath(site).flatMap(step=>step.point?[step.point]:[])];
  let level=ringLevel,count=0,stairCount=0,hatchCount=0,cabinCount=0,head=Infinity;
  const record=(group,kind,local,part,detail)=>{
    if(!group.has(kind))group.set(kind,{bay:site.letter,kind,point:local.map(round),part,detail});
  };
  for(const [i,b] of route.slice(1).entries()){
    const a=route[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/stride);
    for(let j=0;j<steps;j++){
      const source=a.map((n,k)=>n+(b[k]-n)*j/steps);
      const target=a.map((n,k)=>n+(b[k]-n)*(j+1)/steps);
      const motion=target.map((n,k)=>n-source[k]);
      const resolved=resolve(source,motion,collision[level](source,motion));
      const [x,z]=relative(site.pose,target);
      const onStair=x>=stair.x&&x<=stair.top&&Math.abs(z-stair.z)<stair.half;
      const y=bayHeight(level,target);
      const local=[x,y,z];
      level=bayFloor(level,target);
      const legacy=craftSpace(site,x,z),hatch=hatchSpace(site,x,z);
      const group=legacy?cabin:hatch?hatches:failures;
      if(Math.hypot(resolved[0]-target[0],resolved[1]-target[1])>.004){
        record(group,'collision leg '+i,local,undefined,relative(site.pose,resolved).map(round));
      }
      const tolerance=onStair?.094:floorRelief;
      const bed=vertical(map,x,z,y+tolerance+.001,down,2*tolerance+.002);
      if(!bed||Math.abs(bed.y-y)>tolerance+.001){
        record(group,'floor leg '+i,local,bed?.part,bed?.y);
      }
      const foot=Math.max(y,bed?.y??y);
      const obstruction=intrusion(map,x,z,onStair?foot+.005:y+floorRelief,foot+2.05-.00001);
      if(obstruction)record(group,'body leg '+i,local,obstruction.part,[obstruction.low,obstruction.high].map(round));
      if(hatch){
        hatchCount++;
        const ceiling=vertical(map,x,z,y+.24,up,4);
        if(ceiling)head=Math.min(head,ceiling.y-y);
      }
      if(legacy)cabinCount++;
      count++;
      if(onStair)stairCount++;
    }
  }
  return {site,route,failures,hatches,cabin,count,stairCount,hatchCount,cabinCount,head,level};
});

test('all six installed bay visits have 2.05 m of body clearance outside the passenger cabins',()=>{
  assert.deepEqual(reports.map(({site})=>site.letter),['A','B','C','D','E','F']);
  for(const {site,route,count,stairCount,level} of reports){
    assert.deepEqual(route[3],locate(site.pose,-16.66,13.49));
    assert.ok(count>1250&&stairCount>=200,site.letter+' must cover the whole loop and both stair runs');
    assert.equal(level,ringLevel,site.letter+' returns to the ground from the gallery');
  }
  const errors=reports.flatMap(({failures})=>[...failures.values()]);
  assert.equal(errors.length,0,JSON.stringify(errors.slice(0,18)));
});

test('the three boarding runs traverse the actual open passenger hatch and floor',()=>{
  const occupied=reports.filter(({hatchCount})=>hatchCount>0);
  assert.deepEqual(occupied.map(({site})=>site.letter),['A','B','D']);
  for(const {site,hatchCount,head,hatches} of occupied){
    assert.ok(hatchCount>=12&&Number.isFinite(head)&&head>=2.05-.00001,site.letter+' open hatch headroom '+head);
    assert.deepEqual([...hatches.values()],[]);
  }
});

test('original passenger-cabin constraints are reported separately from the workshop route',t=>{
  const occupied=reports.filter(({cabinCount})=>cabinCount>0);
  assert.deepEqual(occupied.map(({site})=>site.letter),['A','B','D']);
  for(const {site,cabinCount,cabin,head} of occupied){
    assert.ok(cabinCount>270);
    t.diagnostic('Bay '+site.letter+' hatch headroom '+head.toFixed(3)+' m');
    assert.deepEqual([...cabin.values()],[]);
  }
});
