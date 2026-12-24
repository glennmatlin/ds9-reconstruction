import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {interior} from '../src/interior.js';
import {walker,frame} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {upperHeight,upperPath,suitePass,barPass,spiralApproach} from '../src/arcade-plan.js';
import {landingHigh} from '../src/spiral-plan.js';
import {postRoute,holdingCenter} from '../src/security-plan.js';
import {floorGrid} from '../src/map.js';

const model=interior();
const w=walker(model);
const keys=new Set();
w.resize(1440,920);
function follow(targets){
  for(const p of targets){
    for(let i=0;i<520&&Math.hypot(w.point[0]-p[0],w.point[1]-p[1])>.006;i++){
      const before=w.camera.position.clone();
      w.update(keys,1/60,p);
      assert.ok(w.camera.position.distanceTo(before)<.029,'height or route change before '+p);
      if(w.floor===1||w.floor===2){
        const expected=frame.deck+1.64+upperHeight(w.point);
        assert.ok(Math.abs(expected-w.camera.position.y)<.001);
      }
    }
    assert.ok(Math.hypot(w.point[0]-p[0],w.point[1]-p[1])<.009,'blocked at '+w.point+' heading to '+p);
  }
}

test('the office, holding room and staff door are traversable from both sides',()=>{
  w.jump(9);
  const check=stub=>assert.equal(w.place,stub);
  check('Security office');follow(postRoute);check('Holding area');
  const grid=floorGrid(0,model.walls[0]);
  const [x,z]=holdingCenter;
  for(const p of [[x,z-4.7],[x,z+4.7],[x+4.7,z]])assert.notEqual(grid.cells[grid.index(p)],2);
  follow([...postRoute.toReversed(),[12.3,.92],[11.03,-1.02]]);check('Promenade');
  const label=model.root.getObjectByName('Security perimeter and control desk');
  const bb=new T.Box3();
  for(const mesh of label.children)bb.union(new T.Box3().setFromBufferAttribute(mesh.geometry.attributes.position));
  assert.ok(bb.min.x>14&&bb.max.x<24.6,'control desk or sign escaped its floor plan');
});

test('upper bridge, inclined landing and holosuite form a two-way walk with 20 cm rise',()=>{
  w.jump(4);
  const start=w.camera.position.clone();
  const route=[[-7.24,3.86],[-7.24,1.50],...upperPath,...suitePass];
  follow(route);assert.equal(w.place,'Holosuite');
  assert.ok(Math.abs(w.camera.position.y-start.y-.2)<.001);
  follow([...suitePass.toReversed(),upperPath.at(-1),...barPass,landingHigh(1)]);
  assert.equal(w.context(),'Descend stairs');
  follow([...barPass.toReversed(),...upperPath.toReversed(),[-7.24,1.50],[-7.24,3.86],[-6,3.32]]);
  assert.equal(w.place,'Upper gallery');
  assert.ok(w.camera.position.distanceTo(start)<.01);
});

test('the short Quark’s tour returns to its start, with both spiral stairs under visitor control',()=>{
  const route=guidedWalk(w,'arcade');
  const events=[],start=w.camera.position.clone();
  let elapsed=0;
  for(;elapsed<140&&!route.done&&!route.error;elapsed+=.033){
    const previous=w.camera.position.clone();
    route.tick(.033);
    if(events.at(-1)!==w.place)events.push(w.place);
    assert.ok(w.camera.position.distanceTo(previous)<.033*3.6);
  }
  assert.equal(route.error,'');assert.ok(route.done);
  assert.ok(start.distanceTo(w.camera.position)<.012);
  assert.equal(events.filter(s=>s==='Quark’s stairs').length,2);
  for(const label of ['Holosuite','Gallery ramp','Quark’s','Quark’s balcony'])assert.ok(events.includes(label));
  w.jump(2);follow(spiralApproach);assert.equal(w.context(),'Climb stairs');
  console.log('Quark’s loop seconds',elapsed.toFixed(1));
});
