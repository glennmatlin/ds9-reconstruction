import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {opsHeader,opsLeaf} from '../src/ops-doors.js';
import {finishes} from '../src/interior-finishes.js';
import {group} from '../src/parts.js';

const tolerance=1e-6;
const materials=finishes();
const bounds=part=>new Box3().setFromObject(part,true);
function hits(part,x,y,side=1){
  part.updateMatrixWorld(true);
  const ray=new Raycaster(new Vector3(x,y,side),new Vector3(0,0,-side),0,2);
  return ray.intersectObject(part,true);
}

test('each fan door fits the moving leaf and has an opaque backing through its full area',()=>{
  for(const side of [-1,1]){
    const leaf=group('Sliding leaf');
    opsLeaf(leaf,materials,side);
    const {min,max}=bounds(leaf);
    assert.ok(Math.abs(min.x+.5)<tolerance&&Math.abs(max.x-.5)<tolerance);
    assert.ok(Math.abs(min.y)<tolerance&&Math.abs(max.y-2.82)<tolerance);
    assert.ok(min.z>=-.053&&max.z<=.070);
    for(const x of [-.498,-.32,0,.32,.498])for(const y of [.012,.58,1.84,2.75,2.816]){
      const rear=hits(leaf,x,y,-1)[0];
      assert.ok(rear&&!rear.object.material.transparent);
      assert.ok(Math.abs(rear.point.z+.033)<tolerance);
    }
    assert.ok(hits(leaf,side*(.43-.5),2.30)[0].object.material===materials.charcoal);
    assert.ok(hits(leaf,side*(.95-.5),2.24)[0].object.material===materials.bronze);
  }
});

test('paired leaves meet at center and clear a two-metre opening at full travel',()=>{
  const pair=group('Ops landing doors');
  for(const side of [-1,1]){
    const leaf=group('Sliding leaf');
    opsLeaf(leaf,materials,side);
    leaf.position.set(side*.5,0,-.056);
    pair.add(leaf);
  }
  for(const x of [-.998,-.5,0,.5,.998])assert.ok(hits(pair,x,1.6).length);
  for(const [i,leaf] of pair.children.entries())leaf.position.x=i?1.53:-1.53;
  for(const x of [-1,-.5,0,.5,1])for(const y of [.015,1.6,2.7])assert.equal(hits(pair,x,y).length,0);
});

test('the fitted lintel bows above the leaves and stays behind the destination label',()=>{
  const header=group('Landing');
  opsHeader(header,materials);
  const {min,max}=bounds(header);
  assert.ok(min.x>=-1.94-tolerance&&max.x<=1.94+tolerance);
  assert.ok(min.y>=2.70&&max.y<=3.4);
  assert.ok(min.z>=.02-tolerance&&max.z<.15);
  assert.equal(hits(header,0,2.826).length,0);
  assert.ok(hits(header,.94,2.775).length);
  assert.ok(hits(header,0,3.17).length);
  for(const x of [-1.31,1.31])assert.equal(hits(header,x,1.43).length,0);
});
