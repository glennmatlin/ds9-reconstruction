import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {tradingFloor,tradeStops} from '../src/market-rooms.js';
import {exchangeView} from '../src/exchange.js';
import {jumjaView} from '../src/jumja.js';
import {locate} from '../src/ring-layout.js';
import {mallLocal,mallPoint,rooms,tailor} from '../src/promenade-plan.js';

const geo=interior(),w=walker(geo);
const dt=.049,brisk=new Set(['ShiftLeft']),idle=new Set();
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function walkTo(p){
  const n=30+Math.ceil(distance(w.point,p)/.091);
  for(let i=0;i<n&&distance(w.point,p)>.011;i++)w.update(brisk,dt,p);
  assert.ok(distance(w.point,p)<.012,w.place+' blocked at '+w.point+' heading for '+p);
  assert.equal(w.floor,0);
}

test('separate bays preserve the recovered inward frontages and the return past the clothier',()=>{
  const stores=tradingFloor.map(s=>s.site);
  assert.deepEqual(stores.filter(s=>s.side<0).map(s=>s.number),[10,13,24,25]);
  const after=stores.filter(s=>s.bearing>tailor.bearing);
  assert.deepEqual(after.map(s=>s.number),[27,28,30]);
  for(const site of rooms){
    for(const other of rooms)if(site!==other)assert.ok(site.hi<other.lo||site.lo>other.hi);
    for(const p of site.boundary){
      const radius=mallLocal(p)[1];
      assert.ok(site.side===1?radius>108&&radius<118.5:radius>90&&radius<100);
    }
  }
});

test('each new shop has its own working door and a round trip from its inside viewpoint',()=>{
  assert.equal(tradingFloor.length,17);
  const seen=new Set();
  for(const {site,stop,path} of tradingFloor){
    w.jump(stops.indexOf(stop));assert.equal(w.place,site.name);
    const opening=locate(site,0,-site.neck+.194);
    const doors=geo.roomDoors.filter(d=>!d.level&&d.near(opening));
    assert.equal(doors.length,1);seen.add(doors[0]);
    assert.ok(Math.abs(distance([doors[0].gap.x1,doors[0].gap.z1],[doors[0].gap.x2,doors[0].gap.z2])-1.94)<.001);
    const view=path.findIndex(p=>distance(p,stop.point)<.001);
    assert.ok(view>=0);
    for(const p of path.slice(view))walkTo(p);
    walkTo(mallPoint(site.bearing));
    for(let j=0;j<14;j++)w.update(idle,dt);
    assert.ok(!w.moving);
    walkTo(path[0]);assert.equal(w.place,site.name);
    for(const p of path.slice(0,view+1))walkTo(p);
    assert.ok(distance(w.point,stop.point)<.012);
  }
  assert.equal(seen.size,17);
});

test('the shop tour visits all fittings, the kiosk and the exchange and closes at the airlock',()=>{
  const expected=[...tradeStops.slice(0,9),jumjaView,...tradeStops.slice(9),exchangeView].map(p=>p.name);
  const route=guidedWalk(w,'shops'),start=w.point,seen=new Set();
  let time=0,dist=0;
  while(!route.done&&!route.error&&time<700){
    const p=w.point,delta=[.014,.041,.073,.052][route.step%4];
    route.tick(delta);time+=delta;
    const moved=distance(p,w.point);
    assert.ok(moved<=3.451*delta+.001);
    dist+=moved;
    assert.equal(w.floor,0);
    if(expected.includes(w.place))seen.add(w.place);
  }
  assert.equal(route.error,'');assert.ok(route.done);
  assert.deepEqual([...seen],expected);
  assert.equal(w.place,'Arrival airlock');assert.ok(distance(w.point,start)<.012);
  assert.ok(Math.abs(dist-1124.53)<.5);
});
