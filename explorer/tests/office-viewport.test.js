import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Matrix4,Raycaster,Vector3} from 'three';
import {arrivalStarts,officeVisit,officeWalk} from '../src/arrival-visit.js';
import {finishes} from '../src/interior-finishes.js';
import {interior} from '../src/interior.js';
import {officeMouth,officeRear} from '../src/office-viewport.js';
import {office} from '../src/office.js';
import {ops} from '../src/ops-layout.js';
import {station} from '../src/station.js';
import {resolve,stops,visitorRadius,walker,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const glaze='Command office pressure glass';
const V=(x,y,z)=>new Vector3(x,y,z);
const floor=ops.base+ops.office,eye=1.64;
const eyeAtWindow=arrivalStarts.find(s=>s.name==='Office window').point;
const windowIndex=officeWalk.findIndex(p=>Math.hypot(p[0]-eyeAtWindow[0],p[1]-eyeAtWindow[1])<.0001);
let hull,geo;
function actual(){
  if(hull)return;
  hull=station();
  geo=interior();
  hull.updateMatrixWorld(true);
  geo.root.updateMatrixWorld(true);
}

function at(x,y,z){
  return geo.ops.localToWorld(V(x,ops.office+y,z));
}

function cast(roots,from,to,distance=from.distanceTo(to)){
  const ray=new Raycaster(from,to.clone().sub(from).normalize(),0,distance);
  return ray.intersectObjects(roots);
}

function theGlass(x,h){
  const [hit]=cast([hull],at(x,h,34),at(x,h,18));
  assert.equal(hit?.object.material.name,glaze,'Exterior pressure pane at '+[x,h]);
  return hit;
}

test('the traced crescent provides a walk around both sides of the desk and a route back to Ops',t=>{
  const root=new Group(),walls=wallList();
  const study=office(root,finishes(),walls.add);
  const scan=indexStructure(study);
  const pose=new Matrix4(),r=visitorRadius;
  assert.equal(officeRear,10.24);
  assert.equal(Math.max(...officeMouth.map(p=>p[0]))-Math.min(...officeMouth.map(p=>p[0])),2.80);
  assert.ok(windowIndex>0);
  assert.deepEqual(officeWalk[0],[0,6.92]);
  assert.deepEqual(officeWalk.at(-1),officeWalk[0]);
  assert.deepEqual(officeVisit().filter(step=>step.point).map(step=>step.point),officeWalk.slice(1));
  assert.ok(officeWalk.slice(0,windowIndex).some(([x])=>x>2.4));
  assert.ok(officeWalk.slice(windowIndex+1).some(([x])=>x<-2));
  let checked=0;
  for(const route of [officeWalk,officeWalk.toReversed()]){
    for(let i=1;i<route.length;i++){
      const [ax,az]=route[i-1],[bx,bz]=route[i];
      const steps=Math.ceil(Math.hypot(bx-ax,bz-az)/.065);
      let start=route[i-1];
      for(let j=1;j<=steps;j++){
        const x=ax+(bx-ax)*j/steps,z=az+(bz-az)*j/steps;
        const p=resolve(start,[x-start[0],z-start[1]],walls.walls);
        assert.ok(Math.hypot(p[0]-x,p[1]-z)<.001,'Office collider crossed at '+[x,z]);
        const body=clearanceBox(x-r,x+r,ops.office+.032,ops.office+2.05,z-r,z+r);
        assert.deepEqual(scan(pose,body,[],2),[],'Office walking envelope crossed at '+[x,z]);
        const foot=V(x,ops.office+.04,z),head=V(x,ops.office+2.05,z);
        const [bed]=cast([root],foot,foot.clone().add(V(0,-1,0)),.10);
        const [lid]=cast([root],head,head.clone().add(V(0,1,0)),3);
        assert.ok(bed&&Math.abs(bed.point.y-ops.office)<=.032,'Office floor at '+[x,z]);
        assert.ok(lid&&lid.point.y>head.y,'Office standing clearance at '+[x,z]);
        checked++;start=p;
      }
    }
  }
  t.diagnostic(checked+' body clearance samples around the Stage 4 desk');
});

test('the real exterior aperture is clear through the office reveal in both directions',t=>{
  actual();
  const eyes=[eyeAtWindow,[-.90,officeRear-.68],[.90,officeRear-.68],[0,6.72]];
  const local=[geo.ops,hull.getObjectByName('Core')];
  const inverse=geo.ops.matrixWorld.clone().invert();
  const measured=[];
  for(const h of [1.86,2.22,2.84,3.42,3.88])for(const x of [-1.44,-.78,0,.78,1.44]){
    const outside=theGlass(x,h);
    assert.equal(outside.object.material.transparent,true);
    assert.equal(outside.object.material.depthWrite,false);
    assert.ok(outside.object.material.opacity<.3);
    measured.push(outside.point.clone().applyMatrix4(inverse).z-officeRear);
    for(const [u,z] of eyes){
      const start=at(u,eye,z);
      const objects=x===0?[geo.root,hull]:local;
      const hits=cast(objects,start,outside.point,start.distanceTo(outside.point)+3);
      assert.ok(hits.length>0&&hits.every(hit=>hit.object.material.name===glaze),
        JSON.stringify({eye:[u,z],pane:[x,h],surfaces:hits.map(hit=>hit.object.name)}));
    }
  }
  for(const [x,h] of [[-2.52,2.84],[2.52,2.84],[0,1.58],[0,4.20]]){
    const [hit]=cast([hull],at(x,h,34),at(x,h,18));
    assert.ok(hit&&hit.object.material.transparent===false,'Open pressure skin outside the gasket at '+[x,h]);
  }
  const point=theGlass(0,2.84).point;
  const start=at(eyeAtWindow[0],eye,eyeAtWindow[1]);
  const dir=point.clone().sub(start);
  const pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
  t.diagnostic('Glazing depth '+Math.min(...measured).toFixed(2)+'–'+Math.max(...measured).toFixed(2)+
    ' m, central visitor gaze pitch '+pitch.toFixed(3)+' rad');
});

test('the traced office entrance and both cross paths retain standing clearance and the window guard',()=>{
  actual();
  const w=walker(geo,hull),keys=new Set();
  const start=stops.findIndex(s=>s.name==='Office');
  assert.ok(start>=0);
  w.jump(start);
  const up=V(0,1,0),down=V(0,-1,0);
  const right=officeWalk.slice(0,windowIndex+1);
  const left=officeWalk.slice(windowIndex+1);
  function follow(steps){
    for(const p of steps){
      for(let i=0;i<260&&Math.hypot(w.point[0]-p[0],w.point[1]-p[1])>.007;i++){
        w.update(keys,1/60,p);
        assert.equal(w.floor,3);
        assert.ok(Math.abs(w.camera.position.y-floor-eye)<.004);
      }
      assert.ok(Math.hypot(w.point[0]-p[0],w.point[1]-p[1])<.009,'Office route blocked at '+p+' by '+w.point);
      const atEye=w.camera.position.clone();
      const [bed]=cast([geo.ops],atEye,atEye.clone().add(down),2);
      const [ceiling]=cast([geo.ops,hull],atEye,atEye.clone().add(up),5);
      assert.ok(bed&&Math.abs(bed.point.y-floor)<.035,'Missing office floor at '+p);
      assert.ok(ceiling&&ceiling.point.y-floor>2.05,'Missing office overhead clearance at '+p);
    }
  }
  follow(right);
  assert.equal(w.place,'Commander’s office');
  for(let i=0;i<160;i++)w.update(keys,1/60,[0,13.1]);
  assert.ok(w.point[1]>=officeRear-.50&&w.point[1]<=officeRear-.39,'Window boundary escaped the office at '+w.point);
  follow([...left,stops[start].point]);
  follow([...officeWalk.toReversed(),stops[start].point]);
  assert.equal(w.place,'Commander’s office');
});
