import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {barRail,lipY,offsetLine,railHalf,serviceNose,serviceShell,staffPath} from '../src/bar-plan.js';
import {buildBar} from '../src/bar.js';
import {finishes} from '../src/interior-finishes.js';
import {interior} from '../src/interior.js';
import {publicViews,templeAxis,templeStreet} from '../src/public-views.js';
import {stairApproach} from '../src/spiral-plan.js';
import {resolve,stops,visitorRadius,walker} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const geometry=interior(),root=geometry.root,world=(x,y,z)=>root.localToWorld(new Vector3(x,y,z));
root.updateMatrixWorld(true);
const room=root.getObjectByName('Quark’s bar');
const raw=buildBar(finishes(),()=>{});
const rail=raw.getObjectByName('Five-sided guest rail');
const island=raw.getObjectByName('Recessed dispensing island');
const size=g=>new Box3().setFromObject(g,true);
const distance=([x,z],[u,v])=>Math.hypot(u-x,v-z);
const lerp=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];

test('the guest edge follows the modeled outline and encloses a separate working island',()=>{
  const outer=offsetLine(barRail,railHalf),inner=offsetLine(barRail,-railHalf);
  const expectedCorners=[[-3.0635983402489626,-8.586080924855493],[-3.0635983402489626,-6.669188439306359],[-1.3157762102351314,-4.912036994219654],[1.2175839557399724,-4.912036994219654],[2.9850445366528353,-6.669188439306359],[2.9850445366528353,-8.586080924855493]];
  for(const [i,p] of outer.entries())assert.ok(distance(p,expectedCorners[i])<.042,'lip corner '+i);
  const cap=rail.getObjectByName('Continuous metal ledge');
  const lip=size(cap);
  assert.ok(Math.abs(lip.max.y-lipY-.009)<.001);
  assert.ok(Math.abs(lip.max.x-lip.min.x-6.102)<.008);
  assert.equal(rail.children.filter(o=>o.name==='Rolled outer edge').length,5);
  assert.equal(rail.children.filter(o=>o.name==='Gate end cap').length,2);
  const work=size(island.getObjectByName('Serving worktop'));
  assert.ok(Math.abs(work.max.z-serviceNose[1]-.01)<.003);
  assert.ok(work.max.z<inner[2][1]-1.70);
  assert.ok(Math.abs(work.max.x-work.min.x-2.455)<.005);
  assert.equal(island.children.filter(o=>o.name==='Flanking crockery recess').length,2);
  assert.ok(island.getObjectByName('Central dispenser'));
  const surfaces=[cap,island.getObjectByName('Serving worktop')];
  for(const obj of surfaces)obj.updateWorldMatrix(true,true);
  for(const [index,edges] of [barRail,[...serviceShell,serviceShell[0]]].entries()){
    for(let i=1;i<edges.length;i++){
      const [x,z]=lerp(edges[i-1],edges[i],.5);
      const hits=new Raycaster(new Vector3(x,3,z),new Vector3(0,-1,0)).intersectObject(surfaces[index]);
      assert.ok(hits.length>0,'missing surface at '+[x,z]);
    }
  }
});

test('both service gates and the inner aisle clear an upright visitor and connect both spiral approaches',()=>{
  const probe=indexStructure(room,root.getObjectByName('Promenade architecture'),
    root.getObjectByName('Quark’s upper entrance and holosuite arcade'));
  const approach=s=>stairApproach(s).slice(0,4);
  const path=[...approach(-1),...staffPath,...approach(1).reverse()];
  const walls=geometry.walls[0];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=distance(a,b),[x,z]=lerp(a,b,.5);
    const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    const pose=new Matrix4().makeRotationY(angle).setPosition(x,0,z);
    const body=clearanceBox(-visitorRadius,visitorRadius,.026,2.05,-d/2,d/2);
    assert.deepEqual(probe(root.matrixWorld.clone().multiply(pose),body),[],'body at segment '+i);
    for(const [p,q] of [[a,b],[b,a]]){
      const end=resolve(p,[q[0]-p[0],q[1]-p[1]],walls);
      assert.ok(distance(end,q)<.0002,'physical contact at '+i+' going to '+q);
    }
    for(let j=0;j<=Math.ceil(d/.105);j++){
      const [u,v]=lerp(a,b,j/Math.ceil(d/.105));
      const floor=new Raycaster(world(u,1.64,v),new Vector3(0,-1,0),0,2).intersectObject(root,true)[0];
      assert.ok(floor&&Math.abs(floor.distance-1.64)<.021,'missing deck at '+[u,v]);
    }
  }
});

test('the five rail faces, island, cabinets and end tables resist normal walking',()=>{
  const walls=geometry.walls[0];
  for(const path of [barRail,[...serviceShell,serviceShell[0]]]){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],[x,z]=lerp(a,b,.5);
      const u=(a[1]-b[1])/distance(a,b),v=(b[0]-a[0])/distance(a,b);
      const end=resolve([x+.72*u,z+.72*v],[-u,-v],walls);
      assert.ok((end[0]-x)*u+(end[1]-z)*v>.18,'walked through '+i+' at '+[x,z]);
    }
  }
  for(const x of [-2.15,2.15])assert.ok(resolve([x,-9.22],[0,-1],walls)[1]>-9.60);
});

test('new viewpoints stand on real decks, facing a clear sightline in the intended room',()=>{
  const visitor=walker(geometry);
  visitor.resize(1440,900);
  const names=['Quark’s','Quark’s','Quark’s','Bajoran temple','Replimat','Replimat','Replimat'];
  for(const [i,view] of publicViews.entries()){
    const index=stops.indexOf(view);
    assert.ok(index>=0);
    visitor.jump(index);
    assert.equal(visitor.place,names[i]);
    assert.ok(distance(visitor.point,view.point)<.001);
    assert.ok(Math.abs(visitor.camera.position.y-47.74)<.001);
    const origin=visitor.camera.position,dir=visitor.camera.getWorldDirection(new Vector3());
    const hit=new Raycaster(origin,dir,0,22).intersectObject(root,true)[0];
    assert.ok(hit&&hit.distance>1.20,view.name+' sightline');
    const floor=new Raycaster(origin,new Vector3(0,-1,0),0,2).intersectObject(root,true)[0];
    assert.ok(floor&&Math.abs(floor.distance-1.64)<.021,view.name+' is over a gap');
  }
  visitor.jump(stops.indexOf(templeStreet));
  const keys=new Set(['KeyW']);
  for(let i=0;i<149;i++)visitor.update(keys,1/60);
  assert.equal(visitor.place,'Bajoran temple');
  assert.ok(distance(visitor.point,templeAxis(.62))<.045,'bracket shortcut misses the portal');
});
