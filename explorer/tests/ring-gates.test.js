import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {interior} from '../src/interior.js';
import {ringGateSites,ringLockLayout} from '../src/ring-gates.js';
import {deck,locate,relative,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {resolve,stops,walker,wallIndex} from '../src/walk.js';

const geo=interior();
const gates=geo.root.getObjectByName('Docking Ring chamber gates');
const registered=new Map(geo.roomDoors.map(door=>[door.name,door]));
const ray=new Raycaster();
const {mounts,treadHalfDepth,treadRange}=ringLockLayout;
const radius=1.16;
const clearance=(origin,direction,object,far=1.5)=>{
  ray.set(origin,direction);ray.far=far;
  return ray.intersectObject(object,true);
};
function across(frame,x,y,side){
  return [new Vector3(x,y,side*.68).applyMatrix4(frame),
    new Vector3(0,0,-side).transformDirection(frame)];
}

test('each of the twelve passenger locks has two complete 2.32 m rolling gates',()=>{
  assert.equal(ringGateSites.length,12);
  assert.equal(gates.children.length,12);
  for(const {pose,label,start} of ringGateSites){
    const shell=gates.getObjectByName(label+' pressure chambers');
    const [first,second]=mounts;
    for(const [i,{x,side}] of mounts.entries()){
      const name=label+' · '+(i===0?'Inner gate':'Transfer gate');
      const gate=shell.getObjectByName(name),door=registered.get(name),wheel=gate.children[0];
      assert.equal(door.level,ringLevel);
      assert.ok(door.near(locate(pose,start+x-1.8,0)));
      assert.ok(door.near(locate(pose,start+x+1.8,0)));
      assert.ok(!door.near(locate(pose,start+x+2.35,0)));
      assert.equal(gate.scale.x,side);
      const a=locate(pose,start+x-.74,0),b=locate(pose,start+x+.74,0);
      const c=resolve(a,b.map((v,k)=>v-a[k]),[door.gap]);
      assert.ok(Math.hypot(c[0]-a[0],c[1]-a[1])<.5);
      door.move(0);
      gate.updateWorldMatrix(true,true);
      const frame=gate.matrixWorld.clone();
      for(const y of [.029,.65,1.054,1.68,2.05]){
        assert.ok(clearance(...across(frame,0,y,1),wheel).length,name+' closed wheel');
      }
      for(let j=0;j<=10;j++){
        const f=j/10;
        door.move(f);
        assert.ok(Math.abs(wheel.position.x-f*2.30)<1e-8);
        assert.ok(Math.abs(-wheel.rotation.z*radius-f*Math.hypot(2.30,.36))<1e-8);
      }
      gate.updateWorldMatrix(true,true);
      const toLocal=frame.clone().invert();
      const p=new Vector3();
      let max=0;
      wheel.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const vertices=mesh.geometry.attributes.position,matrix=toLocal.clone().multiply(mesh.matrixWorld);
        for(let j=0;j<vertices.count;j++){
          p.fromBufferAttribute(vertices,j).applyMatrix4(matrix).sub(wheel.position);
          max=Math.max(max,Math.hypot(p.x,p.y));
        }
      });
      assert.ok(Math.abs(max-radius)<.001,'Geared outside diameter');
      assert.ok(!door.near(locate(pose,start+(first.x+second.x)/2,0)),'Independent chambers');
    }
  }
});

test('open gates clear the visitor envelope, the bore and the existing sealed bulkheads',()=>{
  const world=indexStructure(geo.root),outside=indexStructure(station());
  const halls=[];
  geo.network.root.traverse(node=>{if(node.name==='Transited cargo inspection')halls.push(node);});
  const inspection=indexStructure(...halls);
  const near=wallIndex(geo.walls[ringLevel]);
  for(const {pose,label,start} of ringGateSites){
    const shell=gates.getObjectByName(label+' pressure chambers');
    shell.updateWorldMatrix(true,true);
    for(const [i,{x}] of mounts.entries()){
      const name=label+' · '+(i===0?'Inner gate':'Transfer gate');
      const gate=shell.getObjectByName(name),door=registered.get(name),wheel=gate.children[0],tread=gate.children[1];
      const p=new Vector3();
      const frame=gate.matrixWorld.clone(),toLocal=frame.clone().invert();
      const stood=clearanceBox(-.24,.24,.006,2.05,-.48,.48);
      assert.deepEqual(world(frame,stood),[],name+' walking headroom');
      const ground=clearance(...[new Vector3(0,.12,0).applyMatrix4(frame),new Vector3(0,-1,0),tread])[0];
      assert.ok(ground&&Math.abs(ground.point.y-deck-.002)<.001,name+' solid flush tread');
      const pocket=clearanceBox(2.40,3.566,-.172,2.64,-.368,.368);
      assert.deepEqual(outside(frame,pocket),[],name+' outside pressure skin');
      if(pose.primary)assert.deepEqual(inspection(frame,pocket),[],name+' clear of inspection hall');
      for(const f of [0,.12,.26,.37,.5,.76,1]){
        door.move(f);
        gate.updateWorldMatrix(true,true);
        wheel.traverse(mesh=>{
          if(!mesh.isMesh)return;
          const points=mesh.geometry.attributes.position,transform=toLocal.clone().multiply(mesh.matrixWorld);
          for(let j=0;j<points.count;j++){
            p.fromBufferAttribute(points,j).applyMatrix4(transform);
            assert.ok(Math.hypot(p.x,p.y-1.65)<3.81,name+' outside the transfer bore');
            if(p.y<.005){
              assert.ok(p.y>tread.position.y+.013,name+' interpenetrates tread');
              assert.ok(p.x>treadRange[0]&&p.x<treadRange[1]&&Math.abs(p.z)<treadHalfDepth,name+' misses floor recess');
            }
          }
        });
      }
      const openA=locate(pose,start+x-.74,0),openB=locate(pose,start+x+.74,0);
      const d=openB.map((v,k)=>v-openA[k]),q=resolve(openA,d,near(openA,d));
      assert.ok(Math.hypot(q[0]-openB[0],q[1]-openB[1])<.001,name+' static jamb overlap');
    }
    const a=locate(pose,start+18.9,0),b=locate(pose,start+20.55,0);
    const d=b.map((v,k)=>v-a[k]),q=resolve(a,d,near(a,d));
    const seal=locate(pose,start+19.55-.32-.24,0);
    assert.ok(Math.hypot(q[0]-seal[0],q[1]-seal[1])<.008,label+' original locked end');
  }
});

test('brisk walks, returns and reversals seat each passenger gate before its partner moves',()=>{
  const viewer=walker(geo),run=new Set(['ShiftLeft']);
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const [first,second]=mounts;
  for(const {pose,label,start} of ringGateSites){
    const pair=['Inner gate','Transfer gate'].map(s=>label+' · '+s);
    const [a,b]=pair.map(n=>gates.getObjectByName(n).children[0]);
    for(const [i,n] of pair.entries())assert.equal(registered.get(n).pairedWith,pair[1-i]);
    const at=x=>locate(pose,start+x,0);
    for(const dt of [1/120,.068]){
      const chosen=stops.length;
      stops.push({name:'Gate test',point:at(1.11),yaw:0,level:ringLevel});
      try{viewer.jump(chosen);}finally{stops.pop();}
      let touchedA=false,touchedB=false;
      for(const u of [14.61,6.65,9.35,4.01,13.71,1.18]){
        const target=at(u);
        for(let i=0;i*dt<8&&distance(viewer.point,target)>.01;i++){
          viewer.update(run,dt,target);
          const ua=a.position.x,ub=b.position.x;
          assert.ok(ua<1e-7||ub<1e-7,label+' both unseated at '+viewer.point);
          touchedA||=ua>2.29;
          touchedB||=ub>2.29;
          const x=relative(pose,viewer.point)[0]-start;
          if(Math.abs(x-first.x)<.19)assert.ok(ua>2.28,label+' first tread');
          if(Math.abs(x-second.x)<.19)assert.ok(ub>2.28,label+' second tread');
        }
        assert.ok(distance(target,viewer.point)<.01,label+' stalled at '+viewer.point+' toward '+target);
      }
      assert.ok(touchedA&&touchedB,label+' did not cycle');
    }
  }
});
