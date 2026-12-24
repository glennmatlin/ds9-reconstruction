import test from 'node:test';
import assert from 'node:assert/strict';
import {station} from '../src/station.js';
import {Matrix4} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {ringLockLayout} from '../src/ring-gates.js';
import {deck} from '../src/ring-layout.js';
import {secondaryPorts,secondaryLockSetback,secondarySill} from '../src/port-layout.js';

const model=station();

test('the finished Docking Ring leaves all nine liners and both rolling gate pockets unobstructed',()=>{
  const scan=indexStructure(model);
  for(const port of secondaryPorts){
    const basis=new Matrix4().makeRotationY(port.angle).setPosition(0,deck,0);
    const probe=(...extent)=>scan(basis,clearanceBox(...extent));
    assert.deepEqual(probe(secondarySill+.02,port.end+.25,-.175,3.514,-2.59,2.59),[],port.label);
    for(const {x} of ringLockLayout.mounts){
      const radius=port.end-secondaryLockSetback+x;
      assert.deepEqual(probe(radius-.36,radius+.36,-.18,3.50,-3.57,3.57),[],port.label+' gate at '+x);
    }
  }
});
