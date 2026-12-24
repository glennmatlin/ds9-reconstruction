import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {flightSpace} from '../src/flight-space.js';
import {departure} from '../src/flight.js';
import {materials,station} from '../src/station.js';
import {interior} from '../src/interior.js';
import {walker} from '../src/walk.js';
import {deck} from '../src/ring-layout.js';
import {danube,pilot,runabout,sill} from '../src/runabout.js';
import {insideBay,aboard,parked,roofName,ascent} from '../src/hangar-layout.js';
import {collar,slideRoof} from '../src/launch-roof.js';

const model=station(),geo=interior();
model.updateMatrixWorld(true);
let w,ship,eye;
const rig=geo.network.launch;
const world=flightSpace(model);
const keys=new Set();
const pos=([x,z],y)=>new T.Vector3(x,y,z);
const near=(a,b,t=.002)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
test.beforeEach(()=>{
  w=walker(geo,model);ship=w.runabout;eye=w.camera.position;
  w.resize(1280,800);
  slideRoof(model.getObjectByName(roofName),0);
  rig.position(0,0,0);rig.body.position.set(parked.x,0,parked.z);
  rig.body.rotation.set(0,parked.angle,0);
  model.updateMatrixWorld(true);geo.root.updateMatrixWorld(true);
});
function walk(target){
  for(let i=0;i<480;i++){
    if(Math.hypot(w.point[0]-target[0],w.point[1]-target[1])<.01)return;
    w.update(keys,1/30,target);
  }
  assert.fail('Stopped near '+w.point+' walking to '+target);
}
function wait(phase,option=()=>{},dt=1/60){
  for(let i=0;i<210/dt&&ship.phase!==phase;i++){
    const p=eye.clone();
    w.update(keys,dt);
    option(p);
  }
  assert.equal(ship.phase,phase);
}
function board(){
  w.jump(22);w.use();wait('ready');
}
function exit(){
  w.use(1);wait('foot');
  assert.equal(w.context(),'Take pilot seat');
}
test('runabout envelope, clear cabin sightlines and a walk below the wing',()=>{
  const palette=new Proxy({},{get:(target,key)=>target[key]??=new T.MeshStandardMaterial({name:key,side:T.DoubleSide})});
  const {body}=runabout(palette,()=>{});
  body.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(body,true),size=bounds.getSize(new T.Vector3());
  near(size.x,danube.beam);near(size.y,danube.height);near(size.z,danube.length);near(bounds.min.y,-sill);
  for(const [p,d] of [[pilot,[0,0,-1]],[[1.008,1.64,9.2],[0,0,1]]]){
    const ray=new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d));
    const hits=ray.intersectObject(body,true);
    assert.ok(hits.length>0);
    assert.ok(hits.every(h=>h.object.material.name==='Runabout flight glass'));
  }
  w.jump(20);
  for(const p of [insideBay(-6.16,13.46),insideBay(-6.16,11.96),aboard(0,-6.16),aboard(0,8.55),aboard(0,-6.16),aboard(-.86,-7.38)])walk(p);
  assert.equal(w.context(),'Take pilot seat');
  w.turn((w.heading-parked.angle)/2.12,(w.tilt+.471)/2.12);
  assert.ok(w.panelHit(.5,.5));
  const before=eye.clone();
  w.use();wait('ready',p=>assert.ok(p.distanceTo(eye)<.054));
  near(eye.y,deck+pilot[1]);
  exit();near(eye.distanceTo(before),0);
});
test('open shaft clears the whole runabout and the rising pad, with pressure covers parked',()=>{
  const roof=model.getObjectByName(roofName);
  const up=new T.Vector3(0,1,0);
  const vertical=(u,d)=>new T.Raycaster(pos(insideBay(u,d),deck+.18),up,0,125);
  assert.ok(vertical(0,0).intersectObject(model,true).length);
  slideRoof(roof,1);model.updateMatrixWorld(true);
  const holes=[-14.966,-11.55,-6,0,6,11.55,14.966];
  for(const x of holes)for(const z of [-10.87,-6.85,0,6.85,10.87]){
    const hit=vertical(x,z).intersectObject(model,true)[0];
    assert.equal(hit?.object.name,undefined,'shaft obstruction at '+x+','+z+' '+hit?.object.name);
  }
  const stock=collar(materials(),undefined,'A',true,false).getObjectByName(roofName);
  const height=y=>18.02+(y-18.02)*(22.20-18.02)/(24.55-18.02);
  for(const fraction of [0,.25,.5,.75,1]){
    slideRoof(roof,fraction);model.updateMatrixWorld(true);
    slideRoof(stock,fraction);stock.updateWorldMatrix(true,true);
    const panels=roof.children.map(o=>new T.Box3().setFromObject(o,true));
    const original=stock.children.map(o=>new T.Box3().setFromObject(o,true));
    assert.equal(original.length,4);
    assert.equal(panels.length,4);
    assert.ok(original.every(box=>box.min.y>=22.2&&box.max.y<24.67));
    for(const [i,panel] of panels.entries()){
      near(panel.min.y,height(original[i].min.y),.0001);
      near(panel.max.y,height(original[i].max.y),.0001);
      assert.ok(panel.min.y>=20.7&&panel.max.y<22.28);
    }
  }
  slideRoof(roof,0);model.updateMatrixWorld(true);
  for(let t=0;t<21.8;t+=.071){
    const phase=departure(t);
    if(phase.bridge>0)near(phase.hatch,1);
    if(phase.lift>0){near(phase.bridge,1);near(phase.roof,1);}
    if(phase.pos.y<deck+ascent)near(phase.pos.y,deck+ascent*phase.lift);
    if(phase.pos.y>42)assert.ok(world.clear(phase.pos));
  }
});

test('a full circuit and recovery preserve the cabin, clearances and chase view',()=>{
  board();w.use(2);w.switchView();
  const phases=new Set(),initial=rig.body;
  let maxJump=0,checks=0;
  wait('ready',p=>{
    phases.add(ship.phase);
    maxJump=Math.max(maxJump,p.distanceTo(eye));
    assert.equal(rig.body,initial);
    const position=ship.position;
    if(ship.phase==='circuit'&&checks++%12===0)assert.ok(world.clear(position));
    if(ship.phase==='depart'||ship.phase==='dock'){
      if(position.y<deck+ascent-.002)near(position.y,rig.platform.position.y+deck+sill);
      if(++checks%12===0)assert.ok(world.clear(eye,.078),'chase camera touches the hull at '+eye.toArray());
    }
  });
  assert.ok(maxJump<4.3,'maximum camera displacement in one frame '+maxJump);
  assert.deepEqual([...phases],['depart','circuit','dock','ready']);
  assert.ok(checks>3000);
  near(ship.position.distanceTo(new T.Vector3(parked.x,deck,parked.z)),0);
  w.switchView();exit();
  walk(aboard(0,-6.16));walk(insideBay(-6.16,13.53));
  assert.equal(w.place,'Launch bay');
});

test('manual boost stops outside the pressure hull and can retrace a bent path',()=>{
  board();w.use();
  wait('fly');
  const throttle=new Set(['KeyW','ShiftLeft']);
  for(let i=0;i<100;i++){
    w.update(throttle,.075);
    assert.ok(world.clear(ship.position,14.01));
  }
  assert.equal(ship.blocked,true);
  const back=new Set(['KeyS']);
  for(let i=0;i<55;i++)w.update(back,.066);
  w.turn(.517,.081);
  for(let i=0;i<67;i++)w.update(throttle,.066);
  w.use();
  wait('dock',()=>{
    assert.ok(world.clear(ship.position,14.01));
  });
  wait('ready');
  near(eye.y,deck+pilot[1]);exit();
});

test('a visitor can take over a circuit and come back without a position reset',()=>{
  board();w.use(2);wait('circuit');
  for(let i=0;i<170;i++)w.update(keys,.064);
  const here=ship.position;
  w.update(new Set(['KeyD']),.064);
  assert.equal(ship.phase,'fly');
  assert.ok(here.distanceTo(ship.position)<1.7);
  w.use();
  wait('ready',p=>assert.ok(eye.distanceTo(p)<15.5),.06);
  exit();
});
