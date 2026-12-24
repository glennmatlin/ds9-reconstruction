import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {
  bedCenter,bedRim,examAisles,examFoot,examHead,examLength,examViews,
  hoodCenter,hoodRadius,rake,recoveryReturn,screen
} from '../src/exam-plan.js';
import {furnishInfirmary} from '../src/infirmary.js';
import {finishes} from '../src/interior-finishes.js';
import {interior} from '../src/interior.js';
import {inRoom,suites} from '../src/stage.js';
import {resolve,stops,visitorRadius,walker,wallIndex} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const blocks=[];
const raw=furnishInfirmary(new Group(),finishes(),(x1,z1,x2,z2,r)=>blocks.push({x1,z1,x2,z2,r}));
raw.updateWorldMatrix(true,true);
const get=name=>raw.getObjectByName(name);
const shell=suites[0].outline;
const geo=interior(),root=geo.root,room=root.getObjectByName('Infirmary');
root.updateMatrixWorld(true);
const distance=([x,z],[u,v])=>Math.hypot(u-x,v-z);
const local=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(root.matrixWorld);
const nearby=wallIndex(geo.walls[0]);
const v=(x,y,z)=>new Vector3(x,y,z);

test('the floor plan retains the narrow foot and widened head on the working room axis',()=>{
  assert.ok(distance(examFoot,[-9.897779253112034,4.991907514450868])<.035);
  assert.ok(distance(examHead,[-7.344780636237898,5.271454335260116])<.025);
  assert.ok(distance(bedCenter,[-8.640918395573998,5.131680924855492])<.012);
  assert.ok(Math.abs(examLength-2.584)<.002);
  assert.ok(Math.abs(rake*180/Math.PI-5.32)<.02);
  assert.ok(distance(bedRim[0],bedRim.at(-1))<.85);
  assert.ok(distance(bedRim[6],bedRim[12])>1.12);
  const bed=get('Primary biobed');
  for(const [i,[x,z]] of bedRim.entries()){
    assert.ok(inRoom([x,z],shell));
    const [u,w]=bedRim[(i+1)%bedRim.length];
    // The two notches are concave. Probe 2 mm inside the edge normal.
    const d=.002/Math.hypot(u-x,w-z);
    const px=(x+u)/2-(w-z)*d,pz=(z+w)/2+(u-x)*d;
    assert.ok(inRoom([px,pz],bedRim));
    const hit=new Raycaster(v(px,1.6,pz),v(0,-1,0),0,1).intersectObject(bed,true)[0];
    assert.ok(hit&&hit.point.y>.749,'missing angled ledge at '+i);
  }
  const top=new Box3().setFromObject(bed,true);
  assert.ok(top.min.y>-.001&&top.max.y<1.02);
});

test('the circular hood keeps an open center and the diagnostic panels end below its trim',()=>{
  const hood=get('Suspended examination ring'),panels=get('Faceted diagnostic headwall');
  const bounds=new Box3().setFromObject(panels,true);
  assert.ok(bounds.max.y<=2.5101&&bounds.max.y>=2.50);
  const [x,z]=hoodCenter;
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36;
    const ray=r=>new Raycaster(v(x+r*Math.cos(a),2.05,z+r*Math.sin(a)),v(0,1,0),0,1.1);
    assert.equal(ray(hoodRadius-.33).intersectObject(hood,true).length,0);
    const edge=ray(hoodRadius-.11).intersectObject(hood,true)[0];
    assert.ok(edge&&edge.point.y>bounds.max.y&&edge.point.y<2.59,'gap at '+i);
    assert.ok(inRoom([x+hoodRadius*Math.cos(a),z+hoodRadius*Math.sin(a)],shell));
  }
  assert.equal(panels.children.length,6);
  assert.equal(panels.children.filter(o=>o.getObjectByName('Angled diagnostic recess')?.children.length).length,3);
});

test('the recovery bed and console clear the lining on each flat of the set',()=>{
  const probe=indexStructure(raw);
  for(const [i,a] of shell.entries()){
    if(i===15)continue; // Open treatment wing.
    const b=shell[(i+1)%shell.length];
    const half=distance(a,b)/2;
    const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
    const localWall=new Matrix4().makeRotationY(angle).setPosition((a[0]+b[0])/2,0,(a[1]+b[1])/2);
    // Measure against the inner skin. Leave 0.5 mm at the bracket seat.
    const courses=i===0?[[.021,2.48,.29]]:[
      [.025,.44,.092],[.44,.690,.080],[.690,2.410,.0895],[2.41,2.48,.080]
    ];
    for(const [bottom,top,d] of courses){
      const wall=clearanceBox(-half,half,bottom,top,-d,d);
      assert.deepEqual(probe(localWall,wall),[],'wall panel '+i);
    }
    if(i===12){
      const mount=get('Diagnostic station').children[0];
      const point=v(0,0,-.5).applyMatrix4(mount.matrixWorld).applyMatrix4(localWall.clone().invert());
      assert.ok(Math.abs(point.z-.09)<.0001,'bracket must sit on the panel face');
    }
  }
});

test('both directions along each exam aisle clear an upright visitor and stay on the deck',t=>{
  const probe=indexStructure(room);
  let count=0;
  for(const line of examAisles){
    for(const [i,b] of line.slice(1).entries()){
      const a=line[i],length=distance(a,b),angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
      const pose=new Matrix4().makeRotationY(angle).setPosition((a[0]+b[0])/2,0,(a[1]+b[1])/2);
      const box=clearanceBox(-visitorRadius,visitorRadius,.024,2.05,-length/2,length/2);
      assert.deepEqual(probe(root.matrixWorld.clone().multiply(pose),box),[],JSON.stringify({a,b}));
      for(const [from,to] of [[a,b],[b,a]]){
        const d=to.map((v,k)=>v-from[k]);
        const hit=resolve(from,d,nearby(from,d));
        assert.ok(distance(hit,to)<.0005,JSON.stringify({from,to,hit}));
      }
      const n=Math.ceil(length/.07);
      for(let j=0;j<=n;j++){
        const [x,z]=a.map((value,k)=>value+(b[k]-value)*j/n);
        const floor=new Raycaster(local(x,.05,z),v(0,-1,0),0,.055).intersectObject(room,true)[0];
        assert.ok(floor&&floor.distance>.038,'missing floor at '+[x,z]);
        count++;
      }
    }
  }
  t.diagnostic(count+' deck checks and bidirectional sweeps');
});

test('visitors cannot pass through the bed, recovery screen or diagnostic panels',()=>{
  for(const line of [screen,recoveryReturn,[...bedRim,bedRim[0]]]){
    for(const [i,b] of line.slice(1).entries()){
      const a=line[i],len=distance(a,b),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
      const wall=blocks.find(w=>distance(a,[w.x1,w.z1])<1e-6&&distance(b,[w.x2,w.z2])<1e-6);
      assert.ok(wall,'missing barrier at '+a);
      const dx=(b[1]-a[1])/len,dz=-(b[0]-a[0])/len;
      for(const s of [-1,1]){
        const end=resolve([x+dx*s*.48,z+dz*s*.48],[-dx*s,-dz*s],[wall]);
        assert.ok(s*((end[0]-x)*dx+(end[1]-z)*dz)>=visitorRadius+wall.r-.001);
      }
    }
  }
});

test('the four inspection views are accessible from the existing route on the same floor',()=>{
  const visitor=walker(geo);
  visitor.resize(1440,900);
  for(const stop of examViews){
    assert.ok(examAisles.some(line=>line.some(p=>distance(p,stop.point)<.001)));
    const id=stops.indexOf(stop);
    assert.ok(id>0);
    visitor.jump(id);
    assert.equal(visitor.place,'Infirmary');
    assert.ok(distance(visitor.point,stop.point)<.0001);
    assert.ok(Math.abs(visitor.camera.position.y-47.74)<.001);
    const ray=new Raycaster(visitor.camera.position,visitor.camera.getWorldDirection(new Vector3()),0,7);
    const hit=ray.intersectObject(room,true)[0];
    assert.ok(hit&&hit.distance>1.04,'unobstructed view from '+stop.name);
  }
});
