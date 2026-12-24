import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {materials,station} from '../src/station.js';
import {collar} from '../src/launch-roof.js';
import {interior} from '../src/interior.js';
import {walker,resolve,wallIndex} from '../src/walk.js';
import {familyPanes,familyPlace,familyWalk} from '../src/family-plan.js';
import {deck,locate,ringLevel} from '../src/ring-layout.js';
import {circuits,circuitPath} from '../src/ring-plan.js';
import {landings} from '../src/hangar-layout.js';
import {guidedWalk} from '../src/tour.js';
import {navigation} from '../src/navigation.js';

const hull=station(),geo=interior(),w=walker(geo,hull);
hull.updateMatrixWorld(true);geo.root.updateMatrixWorld(true);
w.resize(1440,900);

test('family quarters connect both door faces and complete a walk through every room',()=>{
  const path=familyWalk.map(familyPlace);
  for(const dt of [1/60,.075]){
    const guide=guidedWalk(w,'family');
    const reached=new Set(),labels=new Set();
    let distance=0;
    for(let t=0;t<90&&!guide.done&&!guide.error;t+=dt){
      const [x,z]=w.point;
      guide.tick(dt);
      assert.equal(w.floor,ringLevel);
      labels.add(w.place);
      const [u,v]=w.point;
      const step=Math.hypot(u-x,v-z);
      assert.ok(step<=1.68*dt+.001,'Unexpected movement '+step);
      distance+=step;
      for(const [i,[a,b]] of path.entries())if(Math.hypot(u-a,v-b)<.016)reached.add(i);
    }
    assert.equal(guide.error,'');
    assert.ok(guide.done);
    assert.equal(reached.size,path.length);
    assert.deepEqual([...labels],['Habitat Ring','Family quarters']);
    assert.equal(w.place,'Habitat Ring');
    assert.ok(Math.abs(distance-path.slice(1).reduce((m,[x,z],i)=>m+Math.hypot(x-path[i][0],z-path[i][1]),0))<.14);
  }
});

test('radial openings have clear glazing, a bearing face all around and the same exterior view',()=>{
  const surface=hull.getObjectByName('Habitat ring');
  const interior=geo.root.getObjectByName('Level 13 five-bay family apartment');
  const ray=new Raycaster();
  for(const p of familyPanes){
    const view=(u,y)=>{
      const [x,z]=locate(p,u,-2.36);
      ray.set(new Vector3(x,deck+y,z),new Vector3(Math.sin(p.angle),0,Math.cos(p.angle)));
      ray.near=.002;ray.far=3;
      return ray.intersectObjects([surface,interior],true)[0];
    };
    for(const u of [-.86,0,.86])for(const y of [.9,1.65,2.37]){
      const hit=view(u,y);
      assert.equal(hit?.object.material.name,'Habitat pressure glass');
      assert.ok(Math.abs(hit.distance-2.510)<.002);
    }
    for(const sign of [-1,1]){
      for(const u of [-1.14,0,1.14])assert.equal(view(u,1.64+sign*1.055)?.object.material.transparent,false);
      for(const y of [.76,1.64,2.52])assert.equal(view(sign*1.26,y)?.object.material.transparent,false);
    }
  }
  const nav=navigation(hull);
  nav.nearRings(familyPlace([0,9]));
  assert.equal(nav.pick(0,0).object.material.name,'Habitat pressure glass');
});

test('the six dorsal hatches cap their own wells with no solid placeholder underneath',()=>{
  const zone=hull.getObjectByName('Habitat ring');
  const palette=materials();
  for(const {pose,letter} of landings){
    const original=collar(palette,pose,letter,false,false);
    original.updateMatrixWorld(true);
    for(const u of [-10,0,10])for(const d of [-8,0,8]){
      const [x,z]=locate(pose,u,d);
      const ray=new Raycaster(new Vector3(x,12,z),new Vector3(0,1,0),0,24);
      const hit=ray.intersectObject(zone,true)[0];
      const base=ray.intersectObject(original,true)[0];
      assert.ok(base?.point.y>23.7&&base.point.y<24.9);
      const expected=18.02+(base.point.y-18.02)*(22.20-18.02)/(24.55-18.02);
      assert.ok(hit&&Math.abs(hit.point.y-expected)<.0001,letter+' at '+[u,d]+' -> '+hit?.point.y);
    }
  }
});

test('nearby partition index agrees with resolving against every wall at tile and passage edges',()=>{
  const walls=geo.walls[ringLevel],query=wallIndex(walls);
  for(const circuit of circuits){
    const path=circuitPath(circuit);
    for(let i=0;i<path.length-1;i+=19){
      const [x,z]=path[i],[a,b]=path[i+1],d=Math.hypot(a-x,b-z);
      for(const sign of [-1,1]){
        const nx=(b-z)*sign/d,nz=(x-a)*sign/d;
        const p=[x+nx*1.71,z+nz*1.71],v=[nx*.41,nz*.41];
        assert.deepEqual(resolve(p,v,query(p,v)),resolve(p,v,walls));
        assert.ok(query(p,v).length<100);
      }
    }
  }
});
