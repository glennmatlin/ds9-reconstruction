import assert from 'node:assert/strict';
import test from 'node:test';
import {assembledStation} from '../src/assembled-station.js';
import {bladeDirectory} from '../src/blade-stops.js';
import {directoryLocation} from '../src/directory.js';
import {interior} from '../src/interior.js';
import {roomDirectory} from '../src/midcore-stops.js';
import {placeDecks} from '../src/place-decks.js';
import {stops,walker} from '../src/walk.js';

test('directory floor heights agree with the visitor throughout the assembled station',t=>{
  const rooms=placeDecks(interior()),model=assembledStation();
  model.add(rooms.root);
  model.updateMatrixWorld(true);
  const visitor=walker(rooms,model);
  const entries=[...stops,...roomDirectory,...bladeDirectory];
  let displayed=0;
  for(const [i,entry] of entries.entries()){
    const {position,y,text}=directoryLocation(entry);
    if(y===undefined){
      assert.ok(i<stops.length&&!/Y /.test(text??''),entry.name);
      continue;
    }
    visitor.jump(i);
    const point=visitor.camera.position;
    assert.ok(Math.hypot(position[0]-point.x,position[1]-point.z)<.002,entry.name);
    const floor=point.y-visitor.eyeHeight;
    assert.ok(Math.abs(floor-y)<.002,entry.name+'   '+floor+' vs '+y);
    assert.ok(text.includes('Y '+y.toFixed(2)+' m')&&!/undefined|NaN/.test(text),entry.name);
    displayed++;
  }
  assert.equal(displayed,1937);
  t.diagnostic(displayed+' floor readings for '+entries.length+' directory entries');
});
