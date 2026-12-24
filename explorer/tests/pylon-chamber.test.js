import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {finishes} from '../src/interior-finishes.js';
import {pressureDoor} from '../src/lock.js';
import {openPassages} from '../src/passages.js';
import {batch} from '../src/parts.js';
import {buildPylons} from '../src/pylons.js';
import {chamberDivider,checkDoor,endWall,terminals} from '../src/pylon-layout.js';
import {deck} from '../src/ring-layout.js';
import {materials} from '../src/station.js';
import {stops,visitorRadius,walker} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(x,y,z)=>new Vector3(x,y,z);
const gateNames=['Pylon passenger transfer gate','Pylon compartment divider'];
const depths=[checkDoor,chamberDivider];
const geo=interior();
const terminal=s=>geo.root.getObjectByName(s.name+' passenger terminal');
const leaves=gate=>gate.children.filter(o=>o.name.endsWith('rolling pressure leaf'));
const displacement=gate=>Math.abs(leaves(gate)[0].position.x);

function outside(){
  const raw=buildPylons(materials()),built=new Group();
  built.name='Pylons';
  for(const child of raw.children){
    const component=batch(child);
    component.position.copy(child.position);
    component.quaternion.copy(child.quaternion);
    built.add(component);
  }
  openPassages(built);
  return built;
}

function raycast(room,root,origin,direction,far=Infinity){
  const ray=new Raycaster(room.localToWorld(V(...origin)),V(...direction).transformDirection(room.matrixWorld),0,far);
  return ray.intersectObject(root).map(hit=>({...hit,local:room.worldToLocal(hit.point.clone())}));
}

function near(a,b,tolerance=.003){
  assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);
}

test('six double compartments have matching 2.32 m openings, standing clearance and sightlines to both conveyors',()=>{
  const hull=outside();
  const seal=new Group();
  pressureDoor(seal,finishes(),()=>{});
  const stop=seal.getObjectByName('Single sealed pressure leaf, diameter 2.32 m');
  const sealedSize=new Box3().setFromObject(stop,true).getSize(V(0,0,0));
  near(sealedSize.y,2.32);
  near(sealedSize.z,2.32);
  for(const s of terminals){
    const room=terminal(s);
    const gates=gateNames.map(name=>room?.getObjectByName(name));
    assert.ok(gates.every(Boolean),s.name+' lacks a compartment');
    const controls=geo.roomDoors.filter(o=>o.level===s.level);
    assert.equal(controls.length,2,s.name);
    gates.forEach((gate,i)=>{
      near(gate.position.z,depths[i]);
      assert.equal(leaves(gate).length,2);
      for(const u of [-.17,.17]){
        const [closed]=raycast(room,gate,[u,1.30,depths[i]-1],[0,0,1],1.30);
        assert.ok(closed&&Math.abs(closed.local.z-depths[i])<.19,s.name+' has an open shutter seam');
      }
    });
    for(const door of controls)door.move(1);
    room.updateWorldMatrix(true,true);
    try{
      const check=indexStructure(room,hull);
      const volume=clearanceBox(-visitorRadius,visitorRadius,.046,2.05,13.92,endWall-.88);
      assert.deepEqual(check(room.matrixWorld,volume),[],s.name+' obstructed passenger clearway');
      for(const [i,gate] of gates.entries()){
        const depth=depths[i];
        const [edgeA]=raycast(room,gate,[0,1.10,depth+.38],[1,0,0],2);
        const [edgeB]=raycast(room,gate,[0,1.10,depth+.38],[-1,0,0],2);
        near(edgeA.local.x-edgeB.local.x,2.32);
        const [roof]=raycast(room,gate,[0,.052,depth+.38],[0,1,0],3.3);
        near(roof.local.y,2.26);
        for(const [u,z] of [[0,depth-.7],[0,depth],[0,depth+.7]]){
          const [floor]=raycast(room,room,[u,.086,z],[0,-1,0],.16);
          assert.ok(floor&&Math.abs(floor.local.y)<.014,'Missing walkable sill '+[s.name,u,z]);
        }
      }
      for(const d of [25.18,37.88])for(const side of [-1,1]){
        const hits=raycast(room,room,[0,1.45,d],[side,0,0],5.24);
        assert.equal(hits[0]?.object.material.name,'Service partition',[s.name,d,side]);
        assert.ok(hits.some(hit=>Math.abs(hit.local.x)>2.80&&hit.object.material.transparent===false),
          s.name+' conveyor obscured from chamber at '+[d,side]);
      }
      const [end]=raycast(room,room,[0,1.64,endWall-1.17],[0,0,1],2);
      assert.ok(end?.local.z>endWall-.32&&end.local.z<endWall+.2,s.name+' has no fixed outboard seal');
    }finally{
      for(const door of controls)door.move(0);
    }
  }
});

test('the real walker opens one pylon bulkhead at a time, passes both directions and stops at the exterior seal',()=>{
  const w=walker(geo),keys=new Set();
  const walk=(s,d,sample=()=>{})=>{
    for(let i=0;i<640&&Math.hypot(w.point[0]-d,w.point[1])>.008;i++){
      w.update(keys,.063,[d,0]);
      assert.equal(w.floor,s.level);
      near(w.camera.position.y,s.world.y+deck+1.64);
      sample();
    }
    assert.ok(Math.hypot(w.point[0]-d,w.point[1])<.012,s.name+' blocked at '+w.point+' en route to '+d);
  };
  for(const s of terminals){
    const [a,b]=gateNames.map(name=>terminal(s).getObjectByName(name));
    const start=stops.findIndex(p=>p.name===s.name&&p.level===s.level);
    assert.ok(start>=0);
    w.jump(start);
    function through(gate,other,depth,sign){
      walk(s,depth-sign*2.19);
      w.update(keys,.5);
      near(displacement(gate),0);
      near(displacement(other),0);
      w.update(keys,.098,[depth-sign*1.84,0]);
      w.update(keys,.10);
      assert.ok(displacement(gate)>.05&&displacement(gate)<1,s.name+' gate did not begin opening');
      near(displacement(other),0);
      let opened=false;
      walk(s,depth+sign*2.24,()=>{
        near(displacement(other),0);
        if(Math.abs(w.point[0]-depth)<.18){
          near(displacement(gate),1.232);
          opened=true;
        }
      });
      assert.ok(opened);
      w.update(keys,.5);
      near(displacement(gate),0);
    }
    through(a,b,checkDoor,1);
    through(b,a,chamberDivider,1);
    walk(s,endWall-1.13);
    for(let i=0;i<40;i++)w.update(keys,.07,[endWall+3,0]);
    near(w.point[0],endWall-.56,.019);
    through(b,a,chamberDivider,-1);
    through(a,b,checkDoor,-1);
    walk(s,3.08);
  }
});
