import {slidePair} from '../src/lift-doors.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {barHeight} from '../src/arcade-plan.js';
import {buildBar} from '../src/bar.js';
import {finishes} from '../src/interior-finishes.js';
import {interior} from '../src/interior.js';
import {backPerimeter,landingHigh,landingLow,stairApproach,stairPoint,steps} from '../src/spiral-plan.js';
import {landing,liftLocal,liftPoint} from '../src/transport.js';
import {resolve,visitorRadius} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),rawBar=buildBar(m,()=>{});
const geo=interior(),root=geo.root;
const stationary=root.getObjectByName('Promenade architecture');
const bar=root.getObjectByName('Quark’s bar');
const arcade=root.getObjectByName('Quark’s upper entrance and holosuite arcade');
const regions=[stationary,bar,arcade];
const world=(x,y,z)=>root.localToWorld(new Vector3(x,y,z));
const length=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const interpolate=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];
const offsets=[[0,0],...Array.from({length:12},(_,i)=>[
  visitorRadius*Math.cos(i*Math.PI/6),visitorRadius*Math.sin(i*Math.PI/6),
])];
const coordinate=p=>p.map(n=>n.toFixed(3)).join(',');

function columns(parts){
  const cells=new Map(),tile=.35,area=clearanceBox(-11,11,-.23,7.55,-12,-1.2);
  const inverse=root.matrixWorld.clone().invert();
  const bounds=new Box3(),matrix=new Matrix4();
  const cell=(x,z)=>x+4096*z;
  for(const part of parts)part.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry:g}=mesh,attr=g.attributes.position;
    if(!g.boundingBox)g.computeBoundingBox();
    matrix.multiplyMatrices(inverse,mesh.matrixWorld);
    if(!bounds.copy(g.boundingBox).applyMatrix4(matrix).intersectsBox(area))return;
    const vertices=attr.clone().applyMatrix4(matrix),ids=g.index?.array;
    const a=new Vector3(),b=new Vector3(),c=new Vector3();
    for(let i=0;i<(ids?.length??attr.count);i+=3){
      a.fromBufferAttribute(vertices,ids?ids[i]:i);
      b.fromBufferAttribute(vertices,ids?ids[i+1]:i+1);
      c.fromBufferAttribute(vertices,ids?ids[i+2]:i+2);
      if(!bounds.setFromPoints([a,b,c]).intersectsBox(area))continue;
      const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z,det=bx*cz-bz*cx;
      if(Math.abs(det)<1e-9)continue;
      const item={x:a.x,y:a.y,z:a.z,bx,bz,cx,cz,by:b.y-a.y,cy:c.y-a.y,det,
        material:mesh.material.name,model:part.name};
      const loZ=Math.floor(Math.max(bounds.min.z,area.min.z)/tile);
      const hiZ=Math.floor(Math.min(bounds.max.z,area.max.z)/tile);
      const loX=Math.floor(Math.max(bounds.min.x,area.min.x)/tile);
      const hiX=Math.floor(Math.min(bounds.max.x,area.max.x)/tile);
      for(let z=loZ;z<=hiZ;z++)for(let x=loX;x<=hiX;x++){
        const k=cell(x,z);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(item);
      }
    }
  });
  return (x,z)=>{
    const list=cells.get(cell(Math.floor(x/tile),Math.floor(z/tile)))??[];
    return list.flatMap(({x:u,y,z:v,bx,bz,cx,cz,by,cy,det,material,model})=>{
      const dx=x-u,dz=z-v,p=(dx*cz-dz*cx)/det,q=(bx*dz-bz*dx)/det;
      if(p< -1e-6||q< -1e-6||p+q>1.000001)return [];
      return [{y:y+p*by+q*cy,material,model}];
    }).sort((p,q)=>p.y-q.y);
  };
}

const surface=columns(regions);
const upperSurface=(list,y,maxDrop)=>list.filter(h=>h.y<=y&&h.y>=y-maxDrop).at(-1);

test('both stair center offsets are embodied by twenty tread centers and the transfer lip is continuous',()=>{
  const raw=rawBar.children.filter(child=>child.name==='Spiral to holosuite gallery');
  assert.equal(raw.length,2);
  for(const [i,side] of [-1,1].entries()){
    const expected=[[-5.891535269709544,-8.22666358381503],[6.637796403872753,-8.266598843930637]][i];
    assert.ok(length([raw[i].position.x,raw[i].position.z],expected)<.0001);
    const treads=raw[i].children.filter(p=>p.material===m.metal&&p.geometry.type==='ExtrudeGeometry');
    assert.equal(treads.length,20);
    for(let k=0;k<20;k++){
      const p=stairPoint(side,k/19),y=barHeight*(k+1)/20;
      const hit=upperSurface(surface(...p),y+.029,.059);
      assert.equal(hit?.model,'Quark’s bar','tread '+(k+1)+' at '+coordinate(p));
      assert.ok(Math.abs(hit?.y-y)<=.013,'tread elevation at '+coordinate(p));
    }
    for(let j=0;j<=24;j++){
      const t=(18+j/24)/19,[x,z]=stairPoint(side,t);
      const dx=x-expected[0],dz=z-expected[1],r=Math.hypot(dx,dz);
      const y=barHeight*(19*t+1)/20;
      for(let k=-2;k<=2;k++){
        const d=k*visitorRadius/2,p=[x+dx*d/r,z+dz*d/r];
        assert.ok(upperSurface(surface(...p),y+.205,.410),
          'penultimate to final tread floor at '+coordinate(p));
      }
    }
    const from=stairPoint(side,1),to=landingHigh(side);
    for(let j=0;j<=27;j++){
      const [x,z]=interpolate(from,to,j/27);
      for(let k=-4;k<=4;k++){
        const d=k*visitorRadius/4;
        assert.ok(upperSurface(surface(x+d,z),barHeight+.054,.095),
          'top transfer floor at '+coordinate([x+d,z]));
      }
      for(const d of [-visitorRadius,0,visitorRadius]){
        const intrusion=surface(x+d,z).find(h=>h.y>barHeight+.031&&h.y<barHeight+2);
        assert.equal(intrusion,undefined,'top transfer guard at '+coordinate([x+d,z]));
      }
    }
  }
});

test('both swept stair lanes maintain standing space and the lower entries connect to their floor',()=>{
  const problems=[];
  for(const side of [-1,1]){
    const route=stairApproach(side);
    assert.ok(length(route.at(-1),landingLow(side))<.0001);
    for(let i=1;i<route.length;i++){
      const [a,b]=[route[i-1],route[i]],actual=resolve(a,[b[0]-a[0],b[1]-a[1]],geo.walls[0]);
      assert.ok(length(actual,b)<.008,'blocked stair approach at '+coordinate(b));
    }
    for(let i=0;i<=96;i++){
      const t=i/96,[x,z]=stairPoint(side,t);
      const y=barHeight*(t*(steps-1)+1)/steps;
      for(const [u,v] of offsets){
        // A footstep can overlap the next two nosings on the inside of
        // this spiral. Check the lower rail, waist and standing envelope.
        const obstacle=surface(x+u,z+v).find(h=>h.y>y+.395&&h.y<y+2);
        if(obstacle)problems.push({side,t:+t.toFixed(3),xz:coordinate([x+u,z+v]),
          clearance:+(obstacle.y-y).toFixed(3),model:obstacle.model,material:obstacle.material});
      }
    }
    const from=landingLow(side),to=stairPoint(side,0);
    for(let i=0;i<=18;i++){
      const p=interpolate(from,to,i/18);
      assert.ok(upperSurface(surface(...p),.212,.244),'low transfer floor at '+coordinate(p));
    }
  }
  assert.equal(problems.length,0,JSON.stringify(problems.slice(0,8)));
});

test('carved side returns are physical walls and both staffed lift throats are clear',()=>{
  const out=new Raycaster();
  for(let i=1;i<backPerimeter.length;i++){
    const [a,b]=[backPerimeter[i-1],backPerimeter[i]],mid=interpolate(a,b,.5);
    assert.ok(geo.walls[0].some(w=>length(mid,interpolate([w.x1,w.z1],[w.x2,w.z2],.5))<.0001),
      'missing wall collider '+coordinate(mid));
    const w=length(a,b);
    let nx=(a[1]-b[1])/w,nz=(b[0]-a[0])/w;
    if(nx*-mid[0]+nz*(-8-mid[1])<0){nx=-nx;nz=-nz;}
    const eye=world(mid[0]+nx*.48,1.66,mid[1]+nz*.48);
    out.set(eye,world(mid[0],1.66,mid[1]).sub(eye).normalize());out.far=.57;
    const hit=out.intersectObject(bar)[0];
    assert.ok(hit&&hit.distance>.17,'missing rear wall at '+coordinate(mid));
  }

  const probeCar=indexStructure(rawBar);
  for(const [bank,{cab,shutters,doors}] of geo.lifts.entries()){
    const pose=landing(0,bank);
    cab.position.set(pose.x,pose.y,pose.z);cab.rotation.y=pose.angle;
    for(const pair of [shutters,doors[0]])slidePair(pair,1);
    root.updateMatrixWorld(true);
    const surfaces=columns([...regions,cab]);
    const pre=liftPoint(0,2.45,0,bank),inside=liftPoint(0,-1.03,0,bank);
    for(const [a,b] of [[pre,inside],[inside,pre]]){
      assert.ok(length(resolve(a,[b[0]-a[0],b[1]-a[1]],geo.walls[0]),b)<.004);
    }
    for(const u of [-visitorRadius,0,visitorRadius])for(let i=0;i<=34;i++){
      const p=liftPoint(u,2.45-i*3.48/34,0,bank);
      const heights=surfaces(...p);
      assert.ok(upperSurface(heights,.04,.083),'lift sill gap at '+coordinate(p));
      assert.ok(!heights.some(h=>h.y>.045&&h.y<2),'blocked lift throat at '+coordinate(p));
    }
    for(const side of [-1,1]){
      const panel=liftPoint(side*1.31,.324,0,bank),eye=world(pre[0],1.64,pre[1]);
      out.set(eye,world(panel[0],1.485,panel[1]).sub(eye).normalize());out.far=3;
      const hit=out.intersectObject(stationary)[0];
      assert.ok(hit,'call panel not visible for lift '+bank);
      const local=root.worldToLocal(hit.point.clone()),[u,d]=liftLocal([local.x,local.z],0,bank);
      assert.ok(Math.abs(u-side*1.31)<.21&&Math.abs(d-.30)<.12,'call panel obscured at '+coordinate([u,d]));
    }

    const poseMatrix=new Matrix4().makeRotationY(pose.angle).setPosition(new Vector3(pose.x,pose.y,pose.z));
    const volume=clearanceBox(-1.244,1.244,.017,2.878,-2.15,-.187);
    assert.deepEqual(probeCar(poseMatrix,volume),[],'bar side return crosses parked lift '+bank);
  }
});
