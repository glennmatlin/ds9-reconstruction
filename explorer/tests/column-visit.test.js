import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {columnStarts,columnLobbies} from '../src/column-stops.js';
import {columnLines} from '../src/column-plan.js';
import {bladeButton} from '../src/blade-panel.js';
import {deck,locate} from '../src/ring-layout.js';
import {stops,walker} from '../src/walk.js';
import {interior} from '../src/interior.js';
import {guidedWalk} from '../src/tour.js';

const geo=interior(),v=walker(geo);
v.resize(1480,950);
const keys=new Set(['ShiftLeft']);
const dt=.05;
function step(target){
  const last=v.camera.position.clone();
  v.update(keys,dt,target);
  assert.ok(v.camera.position.distanceTo(last)<=17*dt+.001,'Jump at '+v.place);
}
function go(p){
  for(let i=0;i<240;i++){
    if(Math.hypot(p[0]-v.point[0],p[1]-v.point[1])<.01)return;
    step(p);
  }
  assert.fail('Blocked at '+v.place+' '+v.point+' heading to '+p);
}
function aim(stop,x,y,z){
  const [u,d]=locate(stop.world,x,z);
  const dir=new Vector3(u,stop.world.y+deck+y,d).sub(v.camera.position).normalize();
  const prev=v.camera.getWorldDirection(new Vector3());
  v.turn((Math.atan2(-prev.x,-prev.z)-Math.atan2(-dir.x,-dir.z))/2.12,
    (Math.asin(prev.y)-Math.asin(dir.y))/2.12);
  return v.panelHit(.5,.5);
}
function press(slot=0){
  assert.equal(v.moving,false);
  v.use(slot);
  assert.equal(v.moving,true);
  for(let i=0;i<280&&v.moving;i++)step();
  assert.equal(v.moving,false);
}
test('both columns stop where the illuminated cabin and hall keys say they do',()=>{
  for(const [index,line] of columnLines.entries()){
    v.jump(stops.indexOf(columnLobbies[index]));
    assert.equal(v.context(),line.call);
    const {stops:sites}=line;
    assert.equal(aim(sites[0],1.128,1.41,.20),true);
    press();
    go(locate(sites[0],0,-1.42));
    let i=0;
    // Step by four to exercise buttons outside the four quick actions.
    for(let k=1;k<=sites.length;k++){
      const next=(4*k)%sites.length,stop=sites[i],to=sites[next];
      assert.equal(new Set(v.choices).size,sites.length-1);
      assert.ok(!v.choices.includes(stop.name));
      assert.ok(line.sign(stop).endsWith(String(18+i)));
      const slot=v.choices.indexOf(to.name);
      assert.ok(slot>=0);
      const b=bladeButton(next,line);
      assert.equal(aim(stop,b.x,b.y,b.z-1.42),[true,'alternate','third','fourth'][slot]??slot,stop.name);
      press(slot);
      assert.equal(v.floor,to.level);
      assert.ok(Math.abs(v.camera.position.y-to.center.y-deck-1.64)<.001);
      go(locate(to,0,2.21));go([0,0]);
      const floor=geo.network.column.floors[next];
      for(const room of floor.rooms.slice(0,2)){
        for(const p of room.path){
          go(locate(room.pose,...p));
          assert.equal(v.place,room.id);
        }
        go([0,0]);
      }
      go(locate(to,0,2.21));go(locate(to,0,-1.42));
      i=next;
    }
    assert.equal(i,0);
  }
});
test('starting locations and the through route agree with all four original pressure passages',()=>{
  for(const record of [...columnStarts,...columnLobbies]){
    v.jump(stops.indexOf(record));
    assert.equal(v.place,record.name);
  }
  for(const delta of [.043,.075]){
    const guide=guidedWalk(v,'column'),places=new Set();
    let length=0;
    for(let i=0;i<15000&&!guide.done&&!guide.error;i++){
      const before=v.camera.position.clone(),rest=v.progress===null;
      guide.tick(delta);
      const d=before.distanceTo(v.camera.position);
      assert.ok(d<=17*delta+.002,'Step '+guide.step+' jumped '+d);
      if(rest&&v.progress===null)length+=d;
      places.add(v.place);
    }
    assert.equal(guide.error,'');
    assert.ok(guide.done);
    assert.equal(v.place,'Core circuit');
    for(const name of ['Engineering lift','Computer cores','Core lift','Air reserve 7','Plant diagnostics 2',
      'Plant lift','Lower core tank hall','Air circulation','Utility lift'])assert.ok(places.has(name),name);
    assert.ok(Math.abs(length-584.14)<.36,length.toFixed(2));
  }
});
