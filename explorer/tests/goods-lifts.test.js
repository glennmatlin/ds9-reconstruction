import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {goodsLines} from '../src/goods-hoists.js';
import {interior} from '../src/interior.js';
import {deck,locate,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),model=station();
const {cars}=geo.network.delivery;
const eyeHeight=1.64,offset=.09,cabinDepth=-1.09,approach=1.81;
const idle=new Set();

function cabinBounds(car,toAxis){
  const bounds=new Box3(),vertex=new Vector3();
  car.body.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const transform=toAxis.clone().multiply(mesh.matrixWorld);
    const {position}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      bounds.expandByPoint(vertex.fromBufferAttribute(position,i).applyMatrix4(transform));
    }
  });
  assert.ok(!bounds.isEmpty(),car.line.name+' is missing its physical cabin');
  return bounds;
}

function intersectingMesh(root,ignore,toAxis,bounds){
  const triangle=new Triangle(),box=new Box3(),transform=new Matrix4();
  let collision;
  root.traverse(mesh=>{
    if(collision||!mesh.isMesh)return;
    for(let part=mesh;part;part=part.parent)if(part===ignore)return;
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    transform.multiplyMatrices(toAxis,mesh.matrixWorld);
    if(!box.copy(geometry.boundingBox).applyMatrix4(transform).intersectsBox(bounds))return;

    const {index,attributes:{position}}=geometry;
    const vertices=[triangle.a,triangle.b,triangle.c];
    for(let i=0;i<(index?.count??position.count);i+=3){
      vertices.forEach((p,j)=>p.fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(transform));
      if(!bounds.intersectsTriangle(triangle))continue;
      const names=[];
      for(let part=mesh;part&&part!==root;part=part.parent)if(part.name)names.unshift(part.name);
      collision={mesh:names.join(' / '),
        triangle:vertices.map(p=>p.toArray().map(v=>+v.toFixed(4)))};
      break;
    }
  });
  return collision;
}

test('all three closed goods cabins clear the real station over their continuous sweeps',()=>{
  assert.equal(cars.length,3);
  model.updateWorldMatrix(true,true);
  for(const line of goodsLines){
    const car=cars.find(item=>item.line.id===line.id);
    assert.ok(car,'Missing '+line.name);
    const [lower,upper]=line.stops;
    assert.deepEqual(line.stops.map(s=>[s.level,s.name]),[[ringLevel,'Spoke'],[0,'Receiving']]);
    for(const [from,to] of [[lower,upper],[upper,lower]]){
      const {legs}=line.route(from.index,to.index,true);
      assert.equal(legs.length,1,'Sweep check expects one straight route');
      assert.deepEqual([legs[0].start,legs[0].end],[from.center,to.center]);
      const a=legs[0].start,b=legs[0].end;
      assert.deepEqual([a.x,a.z,a.angle],[b.x,b.z,b.angle],'The cabin must only translate vertically');
      assert.ok(legs[0].duration>0);
    }

    car.draw(lower.center,lower.index,0,null);
    geo.root.updateWorldMatrix(true,true);
    const toAxis=new Matrix4().makeRotationY(-lower.center.angle);
    const sweep=cabinBounds(car,toAxis);
    sweep.max.y+=upper.center.y-lower.center.y;
    // Discard coplanar contact at the stopped cabin's mating sill.
    sweep.expandByScalar(-.0002);
    for(const [name,root] of [['interior',geo.root],['exterior',model]]){
      const hit=intersectingMesh(root,car.body,toAxis,sweep);
      assert.equal(hit,undefined,line.name+' crosses '+name+' '+JSON.stringify(hit));
    }
  }
});

function inWorld(stop,u,d,h=eyeHeight){
  const [x,z]=locate(stop.world,u,d);
  return new Vector3(x,stop.world.y+deck+h,z);
}

function click(w,stop,u,d,h){
  const target=inWorld(stop,u,d,h);
  const old=w.camera.getWorldDirection(new Vector3());
  const dir=target.clone().sub(w.camera.position).normalize();
  w.turn((Math.atan2(-old.x,-old.z)-Math.atan2(-dir.x,-dir.z))/2.12,
    (Math.asin(old.y)-Math.asin(dir.y))/2.12);
  const p=target.project(w.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,stop.name+' panel is off screen');
  return w.panelHit((p.x+1)/2,(1-p.y)/2);
}

function walk(w,stop,u,d){
  const target=locate(stop,u,d);
  for(let i=0;i<375;i++){
    if(Math.hypot(w.point[0]-target[0],w.point[1]-target[1])<.006)break;
    w.update(idle,.05,target);
  }
  assert.ok(w.camera.position.distanceTo(inWorld(stop,u,d))<.007,
    'Landing route to '+stop.name+' blocked at '+w.point);
  assert.equal(w.floor,stop.level);
}

function operate(w,car,from,to,rider){
  w.use(0);
  assert.ok(w.moving,car.line.name+' ignored the selected panel');
  let y=w.camera.position.y;
  const direction=Math.sign(to.center.y-from.center.y);
  const target=new Vector3(to.center.x,to.center.y,to.center.z);
  for(let i=0;i<450&&w.moving;i++){
    w.update(idle,.05);
    const aligned=car.body.position.distanceTo(target)<.00001;
    if(rider&&w.floor===to.level)assert.ok(aligned,'The floor changed before alignment');
    if(!aligned)assert.ok(car.landings[to.index].doors.every(leaf=>Math.abs(leaf.position.x)<.401),
      'The destination opened before the cabin aligned');
    const next=w.camera.position.y;
    if(rider)assert.ok((next-y)*direction>=-.00001&&Math.abs(next-y)<.70,'Discontinuous cabin ride');
    else assert.ok(Math.abs(next-y)<.00001,'Calling an empty lift moved the visitor');
    y=next;
  }
  assert.equal(w.moving,false,car.line.name+' timed out');
  assert.equal(w.floor,to.level);
}

test('projected landing and cabin controls complete all six rides',()=>{
  const w=walker(geo);
  w.resize(1360,900);
  for(const car of cars){
    const {line}=car,[lower,upper]=line.stops;
    const index=stops.findIndex(s=>s.name===line.name&&s.level===ringLevel);
    assert.ok(index>=0,line.name+' has no lower shortcut');
    w.jump(index);
    assert.equal(w.context(),line.call);
    assert.equal(click(w,lower,1.128,.221,1.452),true);
    operate(w,car,lower,lower,false);

    for(const [from,to,rowY] of [[lower,upper,1.545],[upper,lower,1.81]]){
      walk(w,from,offset,cabinDepth);
      assert.equal(w.context(),'Ride to '+to.name);
      assert.equal(click(w,from,-.57,-2.51,rowY),true,'Wrong destination control at '+from.name);
      operate(w,car,from,to,true);
      assert.ok(w.camera.position.distanceTo(inWorld(to,offset,cabinDepth))<.007,
        to.name+' did not preserve the rider position');
      walk(w,to,0,approach);
      assert.equal(w.context(),'Enter turbolift');
    }
  }
});
