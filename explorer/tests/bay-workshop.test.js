import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {bayWorkshop} from '../src/bay-workshop.js';
import {deckGrid} from '../src/deck-grid.js';
import {finishes} from '../src/interior-finishes.js';
import {box} from '../src/parts.js';
import {resolve,visitorRadius} from '../src/walk.js';
import {surveyServiceDeck} from './service-survey.js';

const m=finishes(), point=(x,y,z)=>new Vector3(x,y,z);
const shell=[
  [18.75,-16,32.50,-16],[32.50,-16,32.50,8],
  [32.50,8,18.75,8],[18.75,8,18.75,-16],
].map(([x1,z1,x2,z2])=>({x1,z1,x2,z2,r:.061}));
const publicAisle=[[19.4,-1.24],[19.4,-3.42],[30.9,-3.42],
  [30.9,-9],[19.4,-9],[19.4,-3.42],[19.4,-1.24]];
const inspectionAisle=[[21.55,-3.42],[21.55,-7.53],[28.72,-7.53],[28.72,-3.42]];
const volumes=[[-15.55,-8.05],[.15,7.65]].map(([a,b])=>
  new Box3(point(19.35,.025001,a),point(31.85,5.40,b)));
const fixtureBounds=new Box3(point(22,-1e-5,-7.15),point(28.2,4.60,-4.35));
const empty=new Group();

function build(variant) {
  const root=new Group(),walls=[];
  bayWorkshop(root,m,(x1,z1,x2,z2,r)=>walls.push({x1,z1,x2,z2,r}),variant);
  root.updateWorldMatrix(true,true);
  return {root,walls};
}

function trace(path,walls) {
  const [first,...rest]=path;
  let actual=first;
  for(const target of rest){
    actual=resolve(actual,target.map((value,i)=>value-actual[i]),walls);
    assert.ok(Math.hypot(actual[0]-target[0],actual[1]-target[1])<1e-6,
      JSON.stringify({actual,target}));
  }
}

for(const variant of [1,2]){
  const kind=variant===1?'Cargo':'Science';
  const {root,walls}=build(variant);
  test(kind+' cell fits clear of both 12.50 × 7.50 × 5.40 m craft positions',()=>{
    const area=root.children[0],cell=area.getObjectByName(kind+' module service cell');
    assert.ok(cell);
    assert.ok(fixtureBounds.containsBox(new Box3().setFromObject(cell,true)));
    for(const [i,space] of volumes.entries()){
      const pad=area.getObjectByName('Small craft position 0'+(i+1));
      const paint=pad.getObjectByName('Painted position number');
      const bounds=new Box3().setFromObject(pad,true),size=bounds.getSize(point());
      assert.ok(Math.abs(size.x-12.5)<1e-5 && Math.abs(size.z-7.5)<1e-5,size.toArray());
      assert.ok(Math.abs(bounds.min.z-space.min.z)<1e-5 && Math.abs(bounds.max.x-space.max.x)<1e-5);
      assert.ok(bounds.min.y>=-1e-5 && bounds.max.y<=.025);
      assert.ok(new Box3().setFromObject(paint,true).max.y>.020);
      root.traverse(mesh=>{
        if(!mesh.isMesh)return;
        assert.ok(!space.intersectsBox(new Box3().setFromObject(mesh,true)),mesh.name || mesh.material.name);
      });
    }
    const module=cell.getObjectByName(kind+' payload module');
    const ray=new Raycaster(point(25,1.64,-3.42),point(0,0,-1),0,3);
    const first=ray.intersectObject(root,true)[0];
    assert.equal(first?.object.parent,module,'The module is visible from the working aisle');
    assert.equal(first.object.material.name,(variant===1?m.bronze:m.glassDark).name);
  });

  test(kind+' fixtures register solid footprints and preserve the workshop aisles',t=>{
    assert.equal(walls.length,16);
    for(const {x1,z1,x2,z2,r} of walls){
      assert.ok(fixtureBounds.containsPoint(point(x1,0,z1)));
      assert.ok(fixtureBounds.containsPoint(point(x2,0,z2)));
      assert.ok(r>0);
    }
    const colliders=[...walls,...shell];
    trace(publicAisle,colliders);
    trace(inspectionAisle,colliders);
    for(const x of [22.34,25.0,27.599,27.85]){
      const stopped=resolve([x,-3.42],[0,-4.0],colliders);
      assert.ok(stopped[1]>-5.60 && stopped[1]<-4.08,[x,stopped]);
    }
    const clearance=new Raycaster(point(),point(0,1,0),0,2.015);
    for(const path of [publicAisle,inspectionAisle]){
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i-1],[u,v]=path[i],steps=Math.ceil(Math.hypot(u-x,v-z)*10);
        for(let j=0;j<=steps;j++){
          clearance.ray.origin.set(x+(u-x)*j/steps,.035,z+(v-z)*j/steps);
          assert.equal(clearance.intersectObject(root,true).length,0);
        }
      }
    }
    const room=new Group();
    room.add(root);
    box(room,m.deck,25.625,-.05,-4,13.75,.10,24);
    box(room,m.charcoal,25.625,12.05,-4,13.75,.10,24);
    box(room,m.metal,25.625,6.32,-3.825,13.75,.10,7.35);
    const floor=deckGrid(colliders,publicAisle[0],visitorRadius);
    assert.ok(!floor.leak && floor.pending.length>27_000);
    const report=surveyServiceDeck(floor,0,12.01,room,empty);
    assert.ok(!report.missingBed && !report.missingRoof && !report.low && !report.vertical.length,
      JSON.stringify(report));
    t.diagnostic(report.checked+' reachable floor and headroom samples');
  });
}
