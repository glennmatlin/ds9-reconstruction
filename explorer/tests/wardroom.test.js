import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Raycaster} from 'three';
import {interior} from '../src/interior.js';
import {frame,journey,landing,liftPoint,wardLevel,wardFloor} from '../src/transport.js';
import {navigation} from '../src/navigation.js';
import {station} from '../src/station.js';
import {stops,walker} from '../src/walk.js';
import {floorGrid} from '../src/map.js';
import {guidedWalk} from '../src/tour.js';
import {bayCenters,bayFront} from '../src/five-bay.js';
import {rear,approach,circuit} from '../src/wardroom-plan.js';

const geo=interior(),hull=station(),w=walker(geo,hull),idle=new Set();
hull.updateMatrixWorld(true);geo.root.updateMatrixWorld(true);
w.resize(1440,900);
const world=(x,h,z)=>new Vector3(x,h+wardFloor,z).applyMatrix4(geo.root.matrixWorld);
const direction=(x,y,z)=>new Vector3(x,y,z).transformDirection(geo.root.matrixWorld);
const ray=new Raycaster();
function straight(point){
  for(let i=0;i<320;i++){
    if(Math.hypot(w.point[0]-point[0],w.point[1]-point[1])<.01)return;
    w.update(idle,.05,point);
  }
  assert.fail('Could not reach '+point+' from '+w.point);
}
function waitLift(){
  let ticks=0;
  while(w.moving&&ticks++<1500)w.update(idle,.025);
  assert.ok(!w.moving);
}

test('five distinct viewports cut the shoulder, with solid webs and glass on the actual hull',()=>{
  const glass=hull.getObjectByName('Wardroom windows');
  assert.ok(glass);
  for(const x of bayCenters){
    for(let j=0;j<24;j++){
      const phi=j*Math.PI/12;
      const cast=r=>{
        ray.set(world(x+Math.cos(phi)*r,1.75+Math.sin(phi)*r,bayFront(x)-.46),direction(0,0,1));
        ray.near=.04;ray.far=4.1;
        return ray.intersectObject(hull);
      };
      const hits=cast(.991);
      assert.ok(hits.length>0&&hits.every(hit=>hit.object===glass));
      assert.equal(ray.intersectObject(geo.root).length,0);
      assert.ok(cast(1.376).some(hit=>hit.object!==glass));
    }
  }
  const nav=navigation(hull);
  nav.resize(1440,900);
  w.jump(48);
  const p=w.camera.position.clone();
  w.leave();nav.wardView(w.point[0]);
  assert.strictEqual(nav.pick(0,0).object,glass);
  w.resume();assert.ok(w.camera.position.distanceTo(p)<1e-6);
});

test('Upper Core Level 13 has two independently operating doors and a continuous circuit past both ends of the table',()=>{
  assert.ok(geo.root.getObjectByName('Upper Core Level 13'));
  assert.equal(stops[46].name,'Upper Core Level 13');
  const grid=floorGrid(wardLevel,geo.walls[wardLevel]);
  assert.equal(grid.leak,false);
  // The fitted 4.24 m-deep room and 2.10 m hall include 116.92 m² of
  // visitor-center space on this 0.10 m grid. Check both loss and leakage.
  const area=grid.pending.length*.01;
  assert.ok(Math.abs(area-116.92)<.5,'Walkable area '+area);
  for(const x of [-5,0,5]){
    assert.notEqual(grid.cells[grid.index([x,bayFront(x)+.40])],2,'Outside lip '+x);
    assert.equal(grid.cells[grid.index([x,24.08])],2,'Cross hall '+x);
  }
  for(const p of [...approach,...circuit])assert.equal(grid.cells[grid.index(p)],2,p.join(' '));
  const gates=geo.roomDoors.filter(d=>d.level===wardLevel);
  assert.equal(gates.length,2);
  for(const [i,gate] of gates.entries()){
    const x=(gate.gap.x1+gate.gap.x2)/2;
    assert.equal(gates[1-i].near([x,rear(x)]),false);
    assert.ok(gate.near([x,rear(x)]));
    for(const f of [0,1,0]){
      gate.move(f);geo.root.updateMatrixWorld(true);
      for(const s of [-1,1]){
        ray.set(world(x,1.64,rear(x)-s*.84),direction(0,0,s));
        ray.far=1.69;
        assert.equal(ray.intersectObject(geo.root).length===0,!!f);
      }
    }
  }
});

test('the Lift B call panel reaches the wardroom from the street, then Ops, then the street',()=>{
  w.jump(45);
  assert.equal(w.context(),'Call turbolift');
  w.use();waitLift();
  straight(liftPoint(0,-1,0,1));
  const row=(level,y)=>{
    const {x,z,angle,y:floor}=landing(level,1);
    const target=new Vector3(x-1.94*Math.sin(angle),floor+y,z-1.94*Math.cos(angle)).applyMatrix4(geo.root.matrixWorld);
    const aim=target.sub(w.camera.position).normalize(),look=w.camera.getWorldDirection(new Vector3());
    w.turn((Math.atan2(-look.x,-look.z)-Math.atan2(-aim.x,-aim.z))/2.12,(Math.asin(look.y)-Math.asin(aim.y))/2.12);
    return w.panelHit(.5,.5);
  };
  for(const [from,to,name,slot] of [[0,wardLevel,'Upper Core Level 13 · Wardroom',true],[wardLevel,3,'Ops',true],[3,0,'Promenade',false]]){
    assert.equal(w.floor,from);
    assert.equal(slot?w.alternate:w.context().slice(8),name);
    assert.equal(row(from,slot?1.96:1.69),slot?'alternate':true);
    w.use(slot);waitLift();
    assert.equal(w.floor,to);
    assert.ok(Math.abs(w.camera.position.y-frame.deck-landing(to,1).y-1.64)<.001);
  }
  assert.throws(()=>journey(wardLevel,3,true,0),/Upper Core Level 13/);
});

test('from Ops to the wardroom and back to the Promenade the visitor moves only by car or on foot',()=>{
  for(const dt of [1/24,.075]){
    const guide=guidedWalk(w,'wardroom');
    const places=new Set(),start=w.camera.position.clone();
    let length=0;
    for(let i=0;i*dt<200&&!guide.done&&!guide.error;i++){
      guide.tick(dt);places.add(w.place);
      const distance=w.camera.position.distanceTo(start);
      assert.ok(distance<34*dt,'jumped '+distance+' m in '+dt+' s');
      start.copy(w.camera.position);
      if(w.floor===wardLevel&&w.progress===null)length+=distance;
    }
    assert.equal(guide.error,'');assert.ok(guide.done);
    assert.ok(length>65&&length<135,'Upper Core Level 13 walking distance '+length);
    for(const place of ['Ops pit','Turbolift','Upper Core Level 13 · Lift B','Upper Core Level 13 · Cross hall','Wardroom','Promenade'])assert.ok(places.has(place));
    assert.deepEqual(w.point,[8,-.4]);
  }
});
