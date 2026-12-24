import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {bayUpper,upperY} from '../src/bay-plan.js';
import {departure} from '../src/flight.js';
import {flightSpace} from '../src/flight-space.js';
import {coverName,landings} from '../src/hangar-layout.js';
import {interior} from '../src/interior.js';
import {slideRoof} from '../src/launch-roof.js';
import {fleetWatchStops,watchLocation,watchStop,watchTransfer} from '../src/overlook.js';
import {deck,locate} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {resolve} from '../src/walk.js';

const root=station(),geo=interior(),V=(...p)=>new Vector3(...p);
const movable=new Map();
for(const {letter} of landings){
  const cover=root.getObjectByName(coverName(letter));
  if(cover){cover.parent.updateWorldMatrix(true,false);movable.set(letter,cover);}
}
const hull=root.clone();
for(const letter of movable.keys()){
  const copy=hull.getObjectByName(coverName(letter));
  copy.removeFromParent();
}
const hullSpace=flightSpace(hull);
const rect=[16/9,390/844];
const screen=V();
const ray=new Raycaster();

function hullCorners(body){
  const clone=body.clone();
  clone.position.set(0,0,0);
  clone.rotation.set(0,0,0);
  const {min,max}=new Box3().setFromObject(clone,true);
  return [min.x,max.x].flatMap(x=>[min.y,max.y].flatMap(y=>[min.z,max.z].map(z=>V(x,y,z))));
}

function isVisible(camera,target,spaces,objects){
  const origin=camera.position;
  const offset=target.clone().sub(origin);
  for(const space of spaces)if(space.behind(origin,offset,V()).distanceTo(target)>.002)return false;
  ray.set(origin,offset.clone().normalize());
  ray.near=.027;ray.far=offset.length()-.12;
  return ray.intersectObjects(objects).length===0;
}

test('the two gallery stops stand on the fitted deck and retain the original Bay A view',()=>{
  assert.deepEqual(fleetWatchStops.map(s=>s.name),['Bay B flight overlook','Bay D flight overlook']);
  for(const spot of fleetWatchStops){
    const letter=spot.name[4],{pose}=landings.find(b=>b.letter===letter);
    assert.equal(spot.level,bayUpper);
    const source=locate(pose,17.15,-14.42),delta=spot.point.map((p,i)=>p-source[i]);
    assert.deepEqual(resolve(source,delta,geo.walls[bayUpper]).map(n=>+n.toFixed(6)),
      spot.point.map(n=>+n.toFixed(6)));
    const [x,z]=spot.point,room=geo.network.root.getObjectByName('Launch bay '+letter);
    ray.set(V(x,deck+upperY+.1,z),V(0,-1,0));
    ray.near=.001;ray.far=.15;
    assert.ok(Math.abs(ray.intersectObject(room)[0]?.point.y-deck-upperY)<.002);
  }
  const p=departure(16).pos;
  const a=new PerspectiveCamera(71,16/9),b=a.clone();
  watchTransfer(a,p);
  watchTransfer(b,p,'A');
  assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
  assert.deepEqual(a.projectionMatrix.elements,b.projectionMatrix.elements);
  assert.equal(watchStop.name,'Bay overlook');
  assert.equal(watchLocation('A',90),'Exchange window');
});

for(const letter of ['B','D'])test('Bay '+letter+' tracks the craft through lift and departure on both screens',()=>{
  const berth=geo.network.launch.fleet.find(x=>x.station.letter===letter);
  const cover=movable.get(letter);
  assert.ok(berth&&cover);
  const body=berth.body;
  const corners=hullCorners(body),bodyBounds=new Box3().setFromPoints(corners);
  const {room}=berth;
  const stationary=new Group();
  // The first two room children are the fixed pressure shell and workshop.
  // The platform and hoist use their actual transfer positions separately.
  stationary.matrix.copy(room.matrixWorld);stationary.matrixAutoUpdate=false;
  stationary.add(room.children[0].clone(),room.children[1].clone());
  const roomSpace=flightSpace(stationary);
  const dynamics=[berth.platform,room.children.find(o=>o.name.endsWith('elevator hoist')),cover];
  assert.ok(dynamics.every(Boolean));
  const cameras=rect.map((aspect,i)=>new PerspectiveCamera(i===0?71:82,aspect,.027,18000));
  let past,zoom,previousCut=0;
  const shots=new Map();
  for(let i=0;i<=128;i++){
    const t=21.63*i/128;
    const state=departure(t,berth.berth);
    berth.position(state.lift,state.bridge,state.hatch);
    slideRoof(cover,state.roof);
    cover.updateWorldMatrix(true,true);
    room.updateWorldMatrix(true,true);
    body.position.copy(state.pos);body.position.y-=deck;
    body.rotation.set(state.pitch,state.heading,0,'YXZ');
    body.updateWorldMatrix(true,true);
    const track=watchLocation(letter,state.pos.y);
    const count=shots.get(track)??0;
    shots.set(track,count+1);

    for(const camera of cameras){
      watchTransfer(camera,state.pos,letter);
      assert.ok(Number.isFinite(camera.zoom)&&camera.zoom>0);
      let left=Infinity,right=-Infinity;
      for(const corner of corners){
        screen.copy(corner).applyMatrix4(body.matrixWorld).project(camera);
        const label=track+' at '+t.toFixed(3)+' / '+camera.aspect.toFixed(3);
        assert.ok(Math.abs(screen.x)<.97&&Math.abs(screen.y)<.97&&screen.z<1,label+' clipped '+screen.toArray());
        left=Math.min(left,screen.x);right=Math.max(right,screen.x);
      }
      assert.ok(right-left>.14,track+' is too distant to read at '+t.toFixed(3));
    }
    const camera=cameras[0];
    if(past){
      if(!past.equals(camera.position))previousCut++;
      else assert.ok(Math.abs(Math.log(camera.zoom/zoom))<.19,track+' zoom jumps at '+t.toFixed(3));
    }
    past=camera.position.clone();
    zoom=camera.zoom;
    assert.ok(bodyBounds.distanceToPoint(body.worldToLocal(past.clone()))>.25,track+' intersects the moving craft');
    const center=V(0,1.44,0).applyMatrix4(body.matrixWorld);
    assert.ok(isVisible(camera,center,[hullSpace,roomSpace],dynamics),track+' loses the cabin at t='+t.toFixed(3)+' and y='+state.pos.y.toFixed(3));
    assert.ok(hullSpace.clear(camera.position,.05)&&roomSpace.clear(camera.position,.05),track+' eye intersects the station');
  }
  assert.deepEqual([...shots.keys()],['Bay '+letter+' gallery','Bay '+letter+' exterior']);
  assert.ok(shots.get('Bay '+letter+' gallery')>40);
  assert.equal(previousCut,1);
});
