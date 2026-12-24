import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {hatch,runabout} from '../src/runabout.js';

const {body}=runabout(finishes(),()=>{});
body.updateMatrixWorld(true);
const down=new Vector3(0,-1,0);
function top(x,z){
  const [hit]=new Raycaster(new Vector3(x,5,z),down,0,3).intersectObject(body,true);
  assert.ok(hit);
  return hit;
}

test('dorsal cap and flanking banks lie aft of midships on the measured profile',()=>{
  assert.equal(body.userData.crownLayout,'aft-cap-v1');
  const summit=top(0,3.35);
  assert.ok(Math.abs(summit.point.y-4.05)<.001);
  assert.ok(top(0,-3.35).point.y<3.16);
  assert.ok(top(0,hatch).point.y<3.01);
  for(const side of [-1,1]){
    for(const z of [1.46,5.17]){
      const bank=top(side*.48,z+.181);
      assert.equal(bank.object.material.name,'Runabout ivory composite');
      assert.ok(bank.point.y>3.62&&bank.point.y<3.72);
    }
  }
});

test('the center grille is behind the two rigid brow panels',()=>{
  assert.equal(top(0,-4.57).object.material.name,'Brushed pewter');
  const frame=body.getObjectByName('Runabout paired brow panels');
  assert.ok(Math.abs(frame.position.z+7.22)<.001);
  for(const side of [-1,1]){
    const well=top(side*.61,-7.44);
    assert.equal(well.object.parent,frame);
    // The baseline model measures 2.55 m at the skin below this well.
    assert.ok(well.point.y>2.57&&well.point.y<2.69);
    assert.ok(top(side*1.86,-7.44).point.y<well.point.y);
  }
  assert.notEqual(top(0,-7.22).object.parent,frame);
});
