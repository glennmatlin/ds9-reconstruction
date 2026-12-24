import assert from 'node:assert/strict';
import test from 'node:test';
import {LoadingManager} from 'three';
import {redrawAfterTextureBatch} from '../src/texture-redraw.js';

test('a finished atlas batch invalidates the idle view once, after all texture updates and the previous callback',()=>{
  const manager=new LoadingManager(),events=[];
  manager.onLoad=function(){
    assert.equal(this,manager);
    events.push('previous callback');
  };
  redrawAfterTextureBatch(manager,()=>events.push('invalidate'));
  manager.itemStart('receiver');
  manager.itemStart('habitat');
  events.push('receiver texture');
  manager.itemEnd('receiver');
  assert.deepEqual(events,['receiver texture']);
  events.push('habitat texture');
  manager.itemEnd('habitat');
  assert.deepEqual(events,['receiver texture','habitat texture','previous callback','invalidate']);
  assert.equal(events.filter(e=>e==='invalidate').length,1);
  manager.itemStart('later atlas');
  assert.equal(events.filter(e=>e==='invalidate').length,1);
  manager.itemEnd('later atlas');
  assert.deepEqual(events.slice(-2),['previous callback','invalidate']);
  assert.equal(events.filter(e=>e==='invalidate').length,2);
});
