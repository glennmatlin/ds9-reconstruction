import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Vector3} from 'three';
import {landings,parked} from '../src/hangar-layout.js';
import {bladeButton} from '../src/blade-panel.js';
import {transitCar} from '../src/express.js';
import {finishes} from '../src/interior-finishes.js';
import {box} from '../src/parts.js';
import {deck,locate,ringLevel} from '../src/ring-layout.js';
import {verticalLine} from '../src/stack-lift.js';
import {stops,walker,wallList} from '../src/walk.js';

const m=finishes(),idle=new Set(),buttons=[true,'alternate','third','fourth'];
const approach=1.78,inside=-1.10;
const bladeStops=Array.from({length:42},(_,number)=>({
  level:number===0?ringLevel:number===41?31:80+number,
  number,y:number===41?36.18:deck+4*number
}));
const order=[...Array.from({length:20},(_,i)=>2*i+2),
  ...Array.from({length:21},(_,i)=>2*i+1),0];

function bladeLine(sign){
  const line=verticalLine(0,90,'Test blade',sign,{x:121,z:18.2,angle:.63},bladeStops);
  line.kind='blade';
  line.stops[0].name='Terminal';
  line.choices=line.stops.map(s=>order.filter(i=>i!==s.index));
  return line;
}

function shortLine(count,x){
  return verticalLine(0,92+count,'Test lift '+count,'TEST LIFT',
    {x,z:17,angle:-.37},Array.from({length:count},(_,i)=>({
      number:i+1,level:i===0?ringLevel:110+i,y:deck+4.5*i
    })));
}

function withCanvas(run){
  const words=[];
  const context={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},
    fillText(value){words.push(value);}};
  const prior=globalThis.document;
  globalThis.document={createElement(){return {getContext(){return context;}};}};
  try{return {car:run(),words};}
  finally{
    if(prior===undefined)delete globalThis.document;
    else globalThis.document=prior;
  }
}

function fixture(){
  const root=new Group(),network=new Group(),walls=Array.from({length:123},wallList);
  network.position.y=deck;
  root.add(network);
  const layout=line=>transitCar(network,m,line,s=>walls[s.level].add);
  const blade=bladeLine(s=>'TEST BLADE / '+(s.index||42));
  const {car,words}=withCanvas(()=>layout(blade));
  const legacy=[layout(shortLine(3,177)),layout(shortLine(5,211))];
  const geo={root,walls:walls.map(r=>r.walls),lifts:[],roomDoors:[],network:{
    express:legacy[0],arrival:layout(shortLine(2,243)),pylons:[],services:[],housing:{cars:[]},midcore:{cars:[]},
    upper:{car:legacy[1]},delivery:{cars:[]},supplies:{cars:[]},annex:{cars:[]},
    blades:{cars:[car]},launch:{fleet:[{body:new Group(),berth:parked,station:landings[0]}]}
  }};
  const w=walker(geo);
  w.resize(1440,1000);
  return {root,w,car,words,legacy};
}

function jump(w,stop){
  const index=stops.length;
  stops.push({name:'Panel test approach',point:locate(stop,0,approach),level:stop.level,yaw:stop.angle});
  try{w.jump(index);}finally{stops.pop();}
}

function world(stop,u,d,y){
  const [x,z]=locate(stop.world,u,d);
  return new Vector3(x,stop.world.y+deck+y,z);
}

function aim(w,target){
  const old=w.camera.getWorldDirection(new Vector3());
  const dir=target.clone().sub(w.camera.position).normalize();
  w.turn((Math.atan2(-old.x,-old.z)-Math.atan2(-dir.x,-dir.z))/2.12,
    (Math.asin(old.y)-Math.asin(dir.y))/2.12);
}

function click(w,target){
  const p=target.clone().project(w.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,'Projected target is off screen');
  return w.panelHit((p.x+1)/2,(1-p.y)/2);
}

function finish(w,floor){
  for(let i=0;i<850&&w.moving;i++)w.update(idle,.052);
  assert.equal(w.moving,false);
  assert.equal(w.floor,floor);
}

function board(w,car){
  const first=car.line.stops[0];
  jump(w,first);
  assert.equal(w.context(),car.line.call);
  const caller=world(first,1.128,.221,1.452);
  aim(w,caller);
  assert.equal(click(w,caller),true);
  w.use(0);
  assert.ok(w.moving);
  finish(w,first.level);
  const destination=locate(first,0,inside);
  for(let i=0;i<120;i++)w.update(idle,.047,destination);
  assert.ok(w.camera.position.distanceTo(world(first,0,inside,1.64))<.005,
    'The visitor could not walk through the opened shutters');
  return first;
}

function key(stop,index){
  const {x,y,z}=bladeButton(index);
  return world(stop,x,z-1.42,y);
}

test('the physical 42-button grid picks every available choice through actual projected rays',()=>{
  const {root,w,car,words}=fixture(),first=board(w,car);
  const plan=car.line.choices[0],selector=car.body.getObjectByName('Blade deck selector');
  const led=car.body.getObjectByName('Selected blade deck indicator');
  assert.ok(selector&&selector.children.length<8&&led);
  selector.traverse(mesh=>{
    if(mesh.isMesh)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),
      mesh.name+' carries invalid panel vertices');
  });
  assert.equal(led.visible,false);
  assert.equal(bladeButton(0).number,42);
  assert.equal(bladeButton(41).number,41);
  assert.equal(car.body.getObjectByName('Lift route screen'),undefined);

  aim(w,world(first,0,-2.48,1.46));
  assert.deepEqual([w.alternate,w.third,w.fourth],plan.slice(1,4).map(i=>car.line.stops[i].name));
  assert.equal(click(w,key(first,0)),false,'The current floor must be disabled');
  for(const [slot,index] of plan.entries()){
    assert.equal(click(w,key(first,index)),buttons[slot]??slot,'Wrong button mapping for '+index);
  }
  const gutter=key(first,1).lerp(key(first,2),.5);
  assert.equal(click(w,gutter),false,'The space between buttons must be inactive');

  const destination=plan.at(-1),target=key(first,destination);
  const mid=target.clone().lerp(w.camera.position,.35);
  const blocker=box(root,m.charcoal,mid.x,mid.y,mid.z,.27,.27,.07);
  assert.equal(click(w,target),false,'A ray cannot pass through an opaque obstruction');
  blocker.removeFromParent();

  const hit=click(w,target);
  assert.equal(hit,40);
  w.use(hit);
  assert.equal(w.context(),'Traveling to Level 41');
  w.update(idle,.052);
  const display=car.body.getObjectByName('Lift route screen');
  assert.ok(display?.visible,'Travel should project the route readout in front of the selector');
  assert.ok(words.includes('LEVEL 41')&&words.includes('TEST BLADE / 41'));
  assert.equal(click(w,target),false,'The moving cabin must ignore selection');
  assert.equal(led.visible,true);
  const button=bladeButton(destination);
  assert.ok(led.position.distanceTo(new Vector3(button.x+.064,button.y+.045,-1.054))<.00001);

  const last=car.line.stops[destination];
  finish(w,last.level);
  assert.equal(led.visible,false);
  assert.equal(car.body.getObjectByName('Lift route screen'),undefined);
  assert.ok(w.camera.position.distanceTo(world(last,0,inside,1.64))<.005);
  aim(w,world(last,0,-2.48,1.46));
  assert.equal(click(w,key(last,destination)),false);
  const returning=click(w,key(last,0));
  assert.equal(returning,40,'Button 42 should select the Terminal using the current choice order');
  w.use(returning);
  finish(w,first.level);
});

test('blade landings share sign and shutter geometry while retaining independent door poses',()=>{
  const a=new Group(),b=new Group(),signCalls=[];
  const sign=stop=>{
    signCalls.push(stop.index);
    return 'BLADE DECK '+(stop.index||42);
  };
  const one=transitCar(a,m,bladeLine(sign),()=>()=>{});
  const two=transitCar(b,m,bladeLine(sign),()=>()=>{});
  assert.equal(signCalls.length,84);
  assert.equal(new Set(signCalls).size,42);
  for(const [i,landing] of one.landings.entries()){
    const copy=two.landings[i],expected=one.line.stops[i];
    assert.ok(landing.doors[0].parent.position.distanceTo(
      new Vector3(expected.world.x,expected.world.y,expected.world.z))<.00001);
    const first=landing.doors[0];
    assert.notEqual(first,copy.doors[0]);
    assert.equal(first.children[0].geometry,copy.doors[0].children[0].geometry);
    assert.equal(first.parent.children[0].children[0].geometry,
      copy.doors[0].parent.children[0].children[0].geometry);
    const [x1,z1]=locate(expected,-.83,0),[x2,z2]=locate(expected,.83,0);
    assert.deepEqual(landing.gap,{x1,z1,x2,z2,r:.11});
  }
  one.draw(one.line.stops[5].center,5,1,null);
  assert.ok(one.landings[5].doors[0].position.x<-.4);
  assert.equal(two.landings[5].doors[0].position.x,-.4);
  assert.equal(one.landings[4].doors[0].position.x,-.4);
});

test('legacy three-stop and five-stop panels keep their row and call controls',()=>{
  const {w,legacy}=fixture();
  for(const car of legacy){
    const first=board(w,car),long=car.line.stops.length>4;
    aim(w,world(first,0,-2.49,1.49));
    assert.equal(click(w,world(first,-.57,-2.49,long?1.83:1.81)),false);
    for(const [slot,index] of car.line.choices[0].entries()){
      const y=long?1.83-index*.205:1.81-index*.265;
      assert.equal(click(w,world(first,-.57,-2.49,y)),buttons[slot]);
    }
  }
});
