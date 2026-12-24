import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three';
import {departure,flight} from '../src/flight.js';
import {flightSpace} from '../src/flight-space.js';
import {ascent,coverName,landings,top} from '../src/hangar-layout.js';
import {watchLocation,watchTransfer} from '../src/overlook.js';
import {deck,locate} from '../src/ring-layout.js';
import {pilot,sill} from '../src/runabout.js';

const elevation={core:20.5,habitat:35,docking:0};
const held=new Set();
const near=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);
const close=(a,b,height=0)=>near(a.distanceTo(b.clone().add(new Vector3(0,height,0))),0);
const material=new MeshBasicMaterial();

function scene(tiers){
  const station=new Group(),network=new Group();
  if(tiers)station.userData.elevation=tiers;
  const height=tiers?.habitat??0;
  network.position.y=deck;
  const fleet=[];
  for(const landing of landings){
    const {letter,pose}=landing;
    const cover=new Group();
    cover.name=coverName(letter);
    cover.position.set(pose.x,height,pose.z);
    cover.rotation.y=pose.angle;
    for(let i=0;i<4;i++){
      const leaf=new Group();
      leaf.add(new Mesh(new BoxGeometry(7.5,.32,22),material));
      cover.add(leaf);
    }
    station.add(cover);
    if(!'ABD'.includes(letter))continue;
    const berth={...pose,angle:pose.angle+Math.PI/2},body=new Group();
    body.position.set(berth.x,height,berth.z);
    body.rotation.y=berth.angle;
    const room=new Group(),platform=new Group();
    room.position.set(berth.x,height,berth.z);
    room.add(platform);
    network.add(room,body);
    fleet.push({station:landing,berth,body,platform,cover,
      position(lift){platform.position.y=-sill+ascent*lift;}});
  }
  return {station,network,fleet,ship:flight({fleet},station)};
}

function approach(rig){
  const camera=new PerspectiveCamera(67,4/3);
  camera.position.copy(rig.body.localToWorld(new Vector3(-.91,1.64,-7.40)));
  camera.lookAt(rig.body.localToWorld(new Vector3(.1,1.02,-9.98)));
  return camera;
}

test('all three raised ships share the nominal seat, launch, orbit and return curves',()=>{
  const nominal=scene(),published=scene(elevation),height=elevation.habitat;
  const dt=1/30;
  for(const letter of ['A','B','D']){
    const base=nominal.fleet.find(row=>row.station.letter===letter);
    const raised=published.fleet.find(row=>row.station.letter===letter);
    const a=approach(base),b=approach(raised),entry=b.position.clone();
    const {ship}=published,reference=nominal.ship;
    ship.enter(b,raised);reference.enter(a,base);
    function update(){
      const previous=b.position.clone();
      ship.update(held,dt);reference.update(held,dt);
      if(ship.engaged){ship.sync(b);reference.sync(a);}
      assert.equal(ship.phase,reference.phase);
      close(ship.position,reference.position,height);
      close(raised.body.getWorldPosition(new Vector3()),ship.position);
      if((ship.phase==='depart'||ship.phase==='dock')&&ship.position.y<deck+ascent+height-.002){
        near(raised.platform.getWorldPosition(new Vector3()).y+sill,ship.position.y);
      }
      close(b.position,a.position,height);
      near(b.quaternion.angleTo(a.quaternion),0);
      return previous.distanceTo(b.position);
    }
    function wait(phase,limit){
      let motion=0;
      const phases=new Set();
      for(let i=0;i<limit/dt&&ship.phase!==phase;i++){
        motion=Math.max(motion,update());
        phases.add(ship.phase);
      }
      assert.equal(ship.phase,phase,letter);
      return {motion,phases};
    }
    close(ship.position,departure(0,base.berth).pos,height);
    assert.ok(wait('ready',3).motion<.15,letter+' abrupt seat entry');
    close(b.position,raised.body.localToWorld(new Vector3(...pilot)));
    ship.toggleWindow();
    reference.toggleWindow();
    ship.sync(b);reference.sync(a);
    assert.ok(ship.watching);
    close(b.position,a.position,letter==='A'?elevation.core:height);
    assert.equal(ship.observation,letter==='A'?'Exchange window':'Bay '+letter+' gallery');
    ship.toggleWindow();
    reference.toggleWindow();
    ship.use(2);reference.use(2);
    ship.toggleView();reference.toggleView();
    ship.sync(b);reference.sync(a);
    const result=wait('ready',90);
    assert.deepEqual([...result.phases],['depart','circuit','dock','ready'],letter);
    assert.ok(result.motion<9,letter+' flight camera discontinuity '+result.motion);
    close(ship.position,departure(0,base.berth).pos,height);
    near(raised.platform.getWorldPosition(new Vector3()).y+sill,ship.position.y);
    for(const leaf of raised.cover.children){
      const point=leaf.getWorldPosition(new Vector3());
      assert.ok(point.y>top+height-1 && point.y<top+height);
    }
    ship.toggleView();reference.toggleView();
    ship.sync(b);reference.sync(a);
    ship.use(1);reference.use(1);
    assert.ok(wait('foot',3).motion<.18,letter+' abrupt seat exit');
    near(b.position.distanceTo(entry),0,.0001);
  }
});

test('manual flight rewinds to the same raised pad after changing direction',()=>{
  const {fleet,ship}=scene(elevation),rig=fleet[1];
  const camera=approach(rig);
  ship.enter(camera,rig);
  function until(phase,seconds){
    for(let i=0;i<30*seconds&&ship.phase!==phase;i++){
      ship.update(held,1/30);
      ship.sync(camera);
    }
    assert.equal(ship.phase,phase);
  }
  until('ready',3);
  ship.use();
  until('fly',25);
  close(ship.position,departure(21.63,rig.berth).pos,elevation.habitat);
  const origin=ship.position;
  for(let i=0;i<22;i++)ship.update(new Set(['KeyD']),1/30);
  ship.turn(.185,-.104);
  for(let i=0;i<32;i++)ship.update(new Set(['KeyW','Space']),1/30);
  assert.ok(origin.distanceTo(ship.position)>24);
  ship.use();
  until('ready',38);
  close(ship.position,departure(0,rig.berth).pos,elevation.habitat);
  close(camera.position,rig.body.localToWorld(new Vector3(...pilot)));
});

test('all six flight collision spaces reserve the raised pad and index real raised triangles',()=>{
  const {station}=scene(elevation);
  for(const landing of landings){
    const {pose}=landing,raised=top+elevation.habitat;
    const world=flightSpace(station,landing);
    const above=y=>new Vector3(pose.x,y,pose.z);
    const lower=new Vector3(0,-1.25,0);
    assert.equal(world.move(above(raised+15),lower),false,landing.letter);
    assert.equal(world.move(above(top+15),lower),true,landing.letter);
    const [x,z]=locate(pose,45,0),obstacle=new Mesh(new BoxGeometry(1,1,1),material);
    obstacle.position.set(x,raised,z);
    station.add(obstacle);
    const checked=flightSpace(station,landing);
    const point=new Vector3(x,raised+15.35,z);
    assert.ok(checked.clear(point));
    assert.equal(checked.move(point,lower),false,landing.letter);
    assert.ok(checked.clear(new Vector3(x,top+14.95,z)));
  }
});

test('raised observers track the same nearby and far positions on both scales',()=>{
  for(const landing of landings.filter(({letter})=>'ABD'.includes(letter))){
    const {letter,pose}=landing,berth={...pose,angle:pose.angle+Math.PI/2};
    for(const time of [0,8,12,16,21.63]){
      const initial=departure(time,berth),raised=departure(time,berth,elevation.habitat);
      const a=new PerspectiveCamera(72,4/3),b=a.clone();
      close(raised.pos,initial.pos,elevation.habitat);
      assert.equal(watchLocation(letter,initial.pos.y),watchLocation(letter,raised.pos.y,elevation));
      watchTransfer(a,initial.pos,letter);
      watchTransfer(b,raised.pos,letter,elevation);
      close(b.position,a.position,letter==='A'?elevation.core:elevation.habitat);
      near(b.zoom,a.zoom);
      if(letter!=='A')near(b.quaternion.angleTo(a.quaternion),0);
      const ahead=new Vector3();
      b.getWorldDirection(ahead);
      assert.ok(ahead.dot(raised.pos.clone().sub(b.position).normalize())>.98);
    }
  }
});
