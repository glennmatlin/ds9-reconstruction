import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Matrix4,Raycaster,Vector3} from 'three';
import {bladeButton,bladeButtonHit} from '../src/blade-panel.js';
import {dispatch,transitCar} from '../src/express.js';
import {finishes} from '../src/interior-finishes.js';
import {deck,locate} from '../src/ring-layout.js';
import {verticalLine} from '../src/stack-lift.js';

const m=finishes();
function setup(size){
  const plan=Array.from({length:size},(_,i)=>({level:300+i,number:18+i,y:-93.2-4.8*i}));
  const line=verticalLine(27,39,'Test Lower Core lift',s=>'LOWER CORE '+s.name,
    {x:38.17,z:-11.28,angle:.582},plan);
  line.kind='column';
  line.choices=line.stops.map(s=>line.stops.toReversed().map(p=>p.index).filter(i=>i!==s.index));
  const station=new Group();
  station.position.y=deck;
  const car=transitCar(station,m,line,()=>()=>{});
  return {car,line,station,rider:dispatch(car)};
}

function pointAt(stop,u,d,y){
  const [x,z]=locate(stop.world,u,d);
  return new Vector3(x,stop.world.y+deck+y,z);
}
function complete(rider,point){
  for(let i=0;i<250&&rider.busy;i++)rider.update(.058,point);
  assert.equal(rider.busy,false);
}
function hit(station,object,start,target){
  station.updateMatrixWorld(true);
  return new Raycaster(start,target.clone().sub(start).normalize(),0,3.95).intersectObject(object,true)[0];
}

for(const size of [17,19])test('the column '+size+'-stop physical panel exposes exactly its real stops',()=>{
  const {car,line,station,rider}=setup(size),first=line.stops[0];
  const {level}=first,there=locate(first,0,1.52),inside=locate(first,0,-1.10);
  const caller=hit(station,station,pointAt(first,0,1.52,1.64),pointAt(first,1.128,.221,1.452));
  assert.ok(caller);
  assert.equal(rider.panel(level,there,caller.point),true);
  rider.use(level,there,0);complete(rider,there);
  const selector=car.body.getObjectByName('Lower Core deck selector');
  const led=car.body.getObjectByName('Selected column deck indicator');
  assert.ok(selector&&led);
  assert.equal(led.visible,false);
  assert.ok(selector.children.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)));
  const offered=rider.options(level,inside);
  assert.deepEqual(offered,line.stops.slice(1).toReversed().map(s=>s.name));
  const eyes=pointAt(first,0,-1.10,1.64);
  const known=(x,y,z)=>{
    const ray=hit(station,car.body,eyes,pointAt(first,x,z-1.42,y));
    assert.ok(ray?.distance>0);
    return rider.panel(level,inside,ray.point);
  };
  const keys=line.stops.map((_,i)=>bladeButton(i,line));
  assert.equal(keys[0].number,18);assert.equal(keys.at(-1).number,17+size);
  const slots=[true,'alternate','third','fourth'];
  keys.forEach(({number,x,y,z},i)=>{
    assert.equal(number,18+i);
    assert.equal(bladeButtonHit(x,y,z,line),i);
    const slot=line.choices[0].indexOf(i);
    assert.equal(known(x,y,z),i===0?false:slots[slot]??slot,'Level '+number);
  });
  const [a,b]=keys,px=b.x-a.x,py=a.y-keys[5].y;
  assert.equal(known((a.x+b.x)/2,a.y,a.z),false);
  for(let i=size;i<20;i++){
    const x=a.x+(i%5)*px,y=a.y-Math.floor(i/5)*py;
    assert.equal(bladeButtonHit(x,y,a.z,line),-1);
    assert.equal(known(x,y,a.z),false);
  }
  const last=line.stops.at(-1);
  rider.use(level,inside,0);
  assert.equal(rider.context(level,inside),'Traveling to '+last.name);
  rider.update(.016,inside);
  assert.equal(led.visible,true);
  const target=keys.at(-1);
  assert.ok(led.position.distanceTo(new Vector3(target.x+.075,target.y+.053,-1.054))<.00001);
  assert.equal(car.body.getObjectByName('Lift route screen'),undefined);
  complete(rider,inside);
  assert.equal(led.visible,false);
  car.body.updateWorldMatrix(true,true);
  const local=new Matrix4().makeRotationY(last.angle);
  local.setPosition(last.center.x,last.center.y+deck,last.center.z);
  assert.ok(car.body.matrixWorld.equals(local)||car.body.position.distanceTo(
    new Vector3(last.center.x,last.center.y,last.center.z))<.00001);
  assert.equal(rider.options(last.level,locate(last,0,-1.10)).at(-1),'Level 18');
});
