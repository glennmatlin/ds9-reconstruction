import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {deck,locate,relative} from '../src/ring-layout.js';
import {plantFor,serviceLines} from '../src/service-plan.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),w=walker(geo);
w.resize(1440,900);
const idle=new Set(),forward=new Set(['KeyW']);
const eyeHeight=1.64,approachDepth=1.75,cabinDepth=-1.08,offset=.12;
const order=[2,1,3,0,1,2,3,1,0,3,2,0];
const buttons=[true,'alternate','third'];

function worldPoint(stop,u,d,h=eyeHeight){
  const [x,z]=locate(stop.world,u,d);
  return new Vector3(x,stop.world.y+deck+h,z);
}

function aim(target){
  const old=w.camera.getWorldDirection(new Vector3());
  const next=target.clone().sub(w.camera.position).normalize();
  w.turn((Math.atan2(-old.x,-old.z)-Math.atan2(-next.x,-next.z))/2.12,
    (Math.asin(old.y)-Math.asin(next.y))/2.12);
}

function walk(stop,u,d){
  const target=worldPoint(stop,u,d);
  aim(target);
  const seconds=target.distanceTo(w.camera.position)/1.68;
  const frames=Math.max(1,Math.ceil(seconds/.05));
  for(let i=0;i<frames;i++)w.update(forward,seconds/frames);
  assert.ok(w.camera.position.distanceTo(target)<.005,
    'Cannot walk through '+stop.name+' to '+[u,d]+' from camera '+w.camera.position.toArray());
}

function click(stop,u,d,h){
  const p=worldPoint(stop,u,d,h).project(w.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,
    stop.name+' panel target is off screen '+p.toArray());
  return w.panelHit((p.x+1)/2,(1-p.y)/2);
}

function shutter(car,stop,open){
  const from=worldPoint(stop,0,.55,1.20),to=worldPoint(stop,0,-.40,1.20);
  const ray=new Raycaster(from,to.sub(from).normalize(),0,.95);
  const {doors}=car.landings[stop.index];
  const leaves=open?[...doors,...car.body.children.filter(o=>o.name==='Express sliding shutter')]:doors;
  geo.root.updateMatrixWorld(true);
  assert.equal(ray.intersectObjects(leaves,true).length===0,open,
    stop.name+' landing shutters should be '+(open?'open':'closed'));
}

function standing(stop,u,d){
  assert.equal(w.floor,stop.level,stop.name+' navigation floor');
  const eye=worldPoint(stop,u,d);
  assert.ok(w.camera.position.distanceTo(eye)<.005,stop.name+' eye and landing datum disagree');
  geo.root.updateMatrixWorld(true);
  const from=eye.clone().add(new Vector3(0,.03-eyeHeight,0));
  const ray=new Raycaster(from,new Vector3(0,-1,0),0,.075);
  assert.ok(ray.intersectObject(geo.root,true).length,
    stop.name+' missing floor under the controller at '+[u,d]);
}

function operate(car,from,to,slot,rider){
  const riderFloor=w.floor,eye=w.camera.position.clone();
  const title=car.line.name+' '+from.name+' to '+to.name;
  w.use(slot);
  assert.ok(w.moving,title+' did not start');
  assert.equal(w.context(),rider?'Traveling to '+to.name:'Calling '+car.line.name.toLowerCase());
  if(rider)assert.equal(w.place,car.line.name);
  let percent=0,arrived=false;
  const dt=1/24;
  const destination=new Vector3(to.center.x,to.center.y,to.center.z);
  const old=new Vector3(),before=new Vector3(),expected=new Vector3();
  for(let i=0;i<2400&&w.moving;i++){
    old.copy(w.camera.position);
    before.copy(car.body.position);
    w.update(idle,dt);
    const body=car.body.position;
    const aligned=body.distanceTo(destination)<.00001;
    if(body.distanceTo(before)>.00001){
      for(const leaf of car.landings[from.index].doors){
        assert.ok(Math.abs(leaf.position.x)<.401,title+' moved before the origin doors closed');
      }
    }
    if(!aligned){
      for(const leaf of car.landings[to.index].doors){
        assert.ok(Math.abs(leaf.position.x)<.401,title+' opened before the cabin aligned');
      }
    }
    if(rider){
      if(w.floor===to.level){
        assert.ok(aligned,title+' floor changed away from the landing');
        arrived=true;
      }
      assert.equal(w.floor,arrived?to.level:from.level,title+' reported the wrong floor');
      assert.ok(w.camera.position.distanceTo(old)<17*dt+.015,title+' camera jumped');
      const [x,z]=locate({x:body.x,z:body.z,angle:car.body.rotation.y},offset,cabinDepth+1.42);
      assert.ok(w.camera.position.distanceTo(expected.set(x,body.y+deck+eyeHeight,z))<.005,
        title+' rider detached from the moving cabin');
    }else{
      assert.equal(w.floor,riderFloor,title+' empty call changed the floor');
      assert.ok(w.camera.position.distanceTo(eye)<.00001,title+' empty call moved the visitor');
    }
    if(w.progress!==null){
      assert.ok(w.progress>=percent&&w.progress<=100,title+' invalid progress');
      percent=w.progress;
    }
  }
  assert.equal(w.moving,false,title+' timed out');
  assert.equal(percent,100,title+' never reported arrival');
  if(rider)assert.ok(arrived,title+' never changed to the destination floor');
  shutter(car,to,true);
}

function jump(name){
  const index=stops.findIndex(stop=>stop.name===name);
  assert.ok(index>=0,'Missing '+name+' shortcut');
  w.jump(index);
}

function call(car,from,to){
  const {line}=car;
  walk(to,0,approachDepth);
  standing(to,0,approachDepth);
  shutter(car,to,false);
  aim(worldPoint(to,0,cabinDepth));
  for(let i=0;i<60;i++)w.update(forward,.05);
  const [,d]=relative(to,w.point);
  assert.ok(d>.29&&d<.41,to.name+' closed doorway stopped the visitor at '+d);

  walk(to,0,approachDepth);
  aim(worldPoint(to,0,.20,1.45));
  assert.equal(w.context(),line.call,to.name+' call context');
  assert.equal(click(to,0,.08,1.45),false,to.name+' shutter accepted a call click');
  const hit=click(to,1.128,.221,1.452);
  assert.equal(hit,true,to.name+' call button could not be picked');
  assert.equal(click(to,-1.128,.221,1.452),true,to.name+' second call button could not be picked');
  operate(car,from,to,0,false);
  assert.equal(w.context(),'Enter turbolift');
}

for(const [lineIndex,line] of serviceLines.entries()){
  test(line.name+' serves every directed stop pair using the actual panels and walker',()=>{
    const car=geo.network.services.find(item=>item.line.id===line.id);
    assert.ok(car,'Missing installed '+line.name);
    const start=lineIndex===0?1:3;
    const first=line.stops[0],lower=line.stops[start];
    jump(line.name);
    call(car,first,first);

    jump(lineIndex===0?'Computer cores':'Air circulation');
    call(car,first,lower);
    let from=lower;
    const visited=new Set();
    for(const index of order){
      const to=line.stops[(index+start)%line.stops.length];
      walk(from,offset,cabinDepth);
      standing(from,offset,cabinDepth);
      assert.equal(w.place,line.name);
      assert.deepEqual([w.context(),w.alternate,w.third],
        line.choices[from.index].map((i,j)=>(j===0?'Ride to ':'')+line.stops[i].name));
      aim(worldPoint(from,0,-2.51,1.41));
      assert.equal(click(from,-.57,-2.51,1.81-from.index*.265),false,
        from.name+' should not offer itself as a destination');
      const hit=click(from,-.57,-2.51,1.81-to.index*.265);
      const slot=line.choices[from.index].indexOf(to.index);
      assert.equal(hit,buttons[slot],from.name+' panel selection for '+to.name);
      const action=hit==='third'?2:hit==='alternate'?1:0;
      operate(car,from,to,action,true);
      standing(to,offset,cabinDepth);
      assert.equal(w.place,line.name);
      assert.equal(w.context(),'Ride to '+line.stops[line.choices[to.index][0]].name);
      shutter(car,from,false);

      walk(to,0,approachDepth);
      assert.equal(w.context(),'Enter turbolift');
      standing(to,0,approachDepth);
      walk(to,0,2.42);
      assert.equal(w.context(),'');
      assert.equal(w.place,plantFor(to.level)?.title??'Core circuit');
      visited.add(from.index+' to '+to.index);
      from=to;
    }
    assert.equal(visited.size,line.stops.length*(line.stops.length-1));

    jump(line.name);
    call(car,from,first);
    walk(first,offset,cabinDepth);
    standing(first,offset,cabinDepth);
  });
}
