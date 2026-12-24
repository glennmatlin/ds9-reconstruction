import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {walker,frame,spawn} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {locate} from '../src/ring-layout.js';
import {halls,mallPoint,closestView,school,tailor,pupilAisle,fittingRoom,west,east,westPath,eastPath,streetPath,streetHeight} from '../src/promenade-plan.js';

const geo=interior(),model=station(),w=walker(geo);
w.resize(1440,900);
model.updateMatrixWorld(true);
const keys=new Set(),brisk=new Set(['ShiftLeft']);
function point(h,x,y,z){
  const [u,v]=locate(h,x,z);
  return new Vector3(u,y,v).applyMatrix4(geo.root.matrixWorld);
}
function walk(path,dt,speed=brisk){
  let total=0;
  for(const p of path){
    const distance=()=>Math.hypot(w.point[0]-p[0],w.point[1]-p[1]);
    for(let k=0;k<1100&&distance()>.007;k++){
      const before=w.camera.position.clone();
      w.update(speed,dt,p);
      const d=w.camera.position.distanceTo(before);total+=d;
      assert.ok(d<4.1*dt,'discontinuous walk to '+p);
      assert.ok(Math.abs(w.camera.position.y-frame.deck-1.64-streetHeight(w.point))<.001);
    }
    assert.ok(distance()<.009,'blocked at '+w.point+' toward '+p);
  }
  return total;
}

test('walk both ways around the same deck, through the classroom and shop',()=>{
  const room=(p,stops)=>stops.map(([u,v])=>locate(p,u,v));
  const route=[spawn,...westPath,...streetPath(west,school.bearing),...room(school,pupilAisle),
    ...streetPath(school.bearing,tailor.bearing),...room(tailor,fittingRoom),
    ...streetPath(tailor.bearing,east),...eastPath.toReversed(),[14.1,-2.65],[11,-2.25],[7,0],
    [4,1.8],[0,2],[-4,1.8],[-7,0],[-11,-2.25],[-14,-2.6],spawn];
  w.jump(0);
  const start=w.camera.position.clone();
  const forward=walk(route,.025);
  assert.ok(start.distanceTo(w.camera.position)<.009);
  const back=walk(route.toReversed(),.064);
  assert.ok(start.distanceTo(w.camera.position)<.009);
  assert.ok(forward>710&&Math.abs(back-forward)<.1);
  assert.equal(w.place,'Arrival airlock');
});

test('street tour visits the three sectors and closes at the arrival airlock',()=>{
  for(const dt of [1/24,.075]){
    const guide=guidedWalk(w,'street'),places=['School passage','Schoolroom','Garden court','Promenade · Arc 3','Observation hall','Promenade · Arc 1','Exchange gallery','Garak’s Clothiers','Market passage','Arrival airlock'];
    const start=w.camera.position.clone();let time=0;
    for(;!guide.done&&!guide.error&&time<550;time+=dt){
      const before=w.camera.position.clone();guide.tick(dt);
      if(w.place===places[0])places.shift();
      assert.ok(before.distanceTo(w.camera.position)<4.1*dt);
      assert.equal(w.floor,0);
    }
    assert.equal(guide.error,'');
    assert.ok(guide.done);assert.deepEqual(places,[]);
    assert.ok(start.distanceTo(w.camera.position)<.012);
  }
});

test('each hall has real treads and a return path to the public deck',()=>{
  for(const [index,h] of halls.entries()){
    w.jump(31+index);
    const start=w.camera.position.clone();
    assert.equal(w.place,'Promenade · Arc '+(index===0?'2':index===1?'3':'1'));
    const route=[mallPoint(h.bearing,103.78),locate(h,0,-4.74),locate(h,0,3.83),
      ...h.panes.map(x=>locate(h,x,3.83))];
    walk(route,1/60,keys);
    assert.equal(w.place,h.name);
    assert.ok(Math.abs(w.camera.position.y-frame.deck-5.04)<.001);
    walk(route.toReversed(),1/30,keys);
    assert.ok(w.camera.position.distanceTo(start)<.009);
  }
});

test('the new ports see the same ring and are backed by interior surfaces',()=>{
  const original=station({rebuildHabitatCaps:false});
  original.updateMatrixWorld(true);
  for(const h of halls)for(const x of h.panes){
    assert.deepEqual(closestView(locate(h,x,3.86)),{angle:h.angle,x});
    const eye=point(h,x,5.04,3.86),forward=point(h,x,4.81,4.86).sub(eye).normalize();
    const ray=new Raycaster(eye,forward);
    const hull=ray.intersectObject(model,true);
    assert.equal(hull[0].object.name,'Gallery windows');
    const ring=hull.find(hit=>!hit.object.material.transparent);
    assert.ok(ring.distance>120&&ring.distance<150);
    assert.equal(ring.object.parent.name,h.bearing===288?'Bay A dorsal coaming':'Habitat ring');
    const rooms=ray.intersectObject(geo.root,true);
    assert.ok(!rooms.some(hit=>hit.distance<ring.distance));
    if(h.bearing===180){
      // Bay C moved along the ring. A normal ray now meets the
      // residential shell. All three panes still have a view of C.
      assert.match(ring.object.name,/^Habitat ring/);
      const pane=h.panes.indexOf(x);
      const legacy=ray.intersectObject(original,true).find(hit=>!hit.object.material.transparent);
      assert.ok(Math.abs(legacy.distance-[134.465,133.795,133.574][pane])<.025);
      // The broader paired fan puts the left and center rays on armor. The right ray reaches bare titanium.
      assert.equal(ring.object.name,'Habitat ring / Titanium');
      assert.equal(ring.object.geometry.attributes.capKind.getX(ring.face.a),pane<2?9:1);
      assert.ok(Math.abs(ring.distance-[134.554,134.554,135.803][pane])<.002);
      if(x<0){
        assert.equal(rooms[0].object.parent.parent.name,'Quarters 11-058');
        assert.ok(Math.abs(rooms[0].distance-170.869)<.025);
      }else assert.equal(rooms.length,0);
      const toward=point(h,x+(x<0?.21:.20),4.81,4.86).sub(eye).normalize();
      const oblique=new Raycaster(eye,toward);
      const surfaces=oblique.intersectObject(model,true);
      assert.equal(surfaces[0].object.name,'Gallery windows');
      const cover=surfaces.find(hit=>!hit.object.material.transparent);
      assert.match(cover.object.name,/Bay covers/);
      assert.ok(cover.distance>120&&cover.distance<150);
      const space=oblique.intersectObject(geo.root,true)[0];
      assert.equal(space.object.parent.parent.name,'Launch bay C');
      assert.ok(space.distance>cover.distance);
      assert.ok(Math.abs(space.distance-[150.640,166.100,164.510][h.panes.indexOf(x)])<.03);
    }
    const outside=point(h,x,5.04,16);
    const reverse=new Raycaster(outside,eye.clone().sub(outside).normalize());
    const wall=reverse.intersectObject(geo.root,true)[0];
    const skin=reverse.intersectObject(model,true);
    assert.equal(skin[0].object.name,'Gallery windows');
    assert.ok(wall.distance>skin[0].distance&&wall.distance<30);
    assert.ok(!skin.some(hit=>!hit.object.material.transparent&&hit.distance<wall.distance));
  }
});

test('the Exchange flight camera watches the real craft through the same port as a walking visitor',()=>{
  const v=walker(geo,model),ship=v.runabout;
  v.resize(1440,900);
  v.jump(35);
  assert.equal(v.place,'Exchange gallery');
  const eye=v.camera.position.clone();
  v.jump(22);v.use();
  v.update(keys,1.6);
  assert.equal(ship.phase,'ready');
  v.watchWindow();
  assert.ok(ship.watching&&eye.distanceTo(v.camera.position)<.001);
  v.use(2);
  const sightline=()=>{
    geo.root.updateMatrixWorld(true);model.updateMatrixWorld(true);
    const p=ship.position;p.y+=1.8;
    const r=new Raycaster(eye,p.clone().sub(eye).normalize());
    const first=r.intersectObject(model,true);
    assert.equal(first[0].object.name,'Gallery windows');
    const through=r.intersectObject(geo.root,true)[0];
    const active=geo.network.launch.fleet.find(r=>r.station.letter===ship.bay);
    assert.ok(active&&through.object===active.body.getObjectById(through.object.id),'Sightline misses the active runabout body');
    assert.ok(through.distance>125&&through.distance<320);
    assert.ok(!first.some(h=>!h.object.material.transparent&&h.distance<through.distance));
    p.project(v.camera);
    assert.ok(Math.abs(p.x)<.001&&Math.abs(p.y)<.075);
  };
  const advance=seconds=>{
    for(let i=0;i<Math.round(60*seconds);i++)v.update(keys,1/60);
  };
  advance(12.8);sightline();
  v.resize(390,844);sightline();
  advance(2.2);sightline();advance(2.2);sightline();
  v.resize(1400,900);
  advance(4.5);
  assert.equal(ship.phase,'circuit');
  assert.ok(!ship.watching&&!ship.canWatch);
  assert.equal(v.camera.zoom,1);
  advance(35+7);
  assert.ok(ship.watching&&eye.distanceTo(v.camera.position)<.001);
  sightline();
  advance(15);
  assert.equal(ship.phase,'ready');
  v.use(1);advance(1.6);
  assert.ok(!ship.engaged&&!ship.watching);
  assert.equal(v.camera.zoom,1);
  assert.equal(v.place,'Runabout cockpit');
});
