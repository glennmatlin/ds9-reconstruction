import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,MeshBasicMaterial,Vector3} from 'three';
import {bladeButton} from '../src/blade-panel.js';
import {dispatch,transitCar} from '../src/express.js';
import {deck,locate} from '../src/ring-layout.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
const height=(pose)=>17+.36*pose.x+.12*pose.y;

function fixture(kind,raised){
  const stops=[[12,-4,8],[112,20,24]].map(([x,y,z],index)=>{
    const angle=Math.PI/2;
    const sill={x,y,z,angle},[u,d]=locate(sill,0,-1.42);
    return {...sill,index,level:index+8,name:'Level '+(index+8),world:Object.freeze(sill),
      center:Object.freeze({...sill,x:u,z:d})};
  });
  function route(from,to,rider){
    const start=stops[from].center,end=stops[to].center,total=Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z);
    return {from,to,rider,t:0,arrived:from===to,progress:0,total,
      legs:from===to?[]:[{start,end,duration:2,length:total}]};
  }
  const name='Test lift',call='Call test lift';
  const line={kind,id:11,stops,name,call,route,sign:'TEST LIFT',choices:[[1],[0]]};
  const root=new Group();
  root.position.y=deck;
  const mats=new Proxy({}, {get:(m,name)=>m[name]??=new MeshBasicMaterial({name})});
  const car=transitCar(root,mats,line,()=>()=>{});
  const rise=raised?height:()=>0;
  if(raised)car.rise=rise;
  const portals=stops.map(stop=>{
    const pane=root.getObjectByName(name+' / '+stop.name+' transit landing');
    pane.position.y+=rise(stop.world);
    return pane;
  });
  // Install the static cabin at the same physical stop as the publisher.
  car.body.position.y+=rise(stops[0].center);
  root.updateMatrixWorld(true);
  return {car,root,portals,stops,control:dispatch(car),rise,call};
}

function physicalPanel(car,stop,kind){
  car.body.updateWorldMatrix(true,true);
  if(kind==='column'){
    const {x,y,z}=bladeButton(1,car.line);
    return car.body.localToWorld(new Vector3(x,y,z));
  }
  return car.body.getObjectByName('Destination '+stop.name).getWorldPosition(new Vector3());
}

for(const [kind,raised] of [['service',false],['service',true],['column',true]]){
  test(kind+(raised?' raised':' nominal')+' car, camera, call, and cabin controls use aligned elevations',()=>{
    const {car,portals,stops,control,rise,call}=fixture(kind,raised);
    const [start,end]=stops;
    const landing=locate(start,0,.84),rider=locate(start,0,-1.36);
    const resetY=start.center.y+rise(start.center);
    control.reset();
    near(car.body.position.y,resetY);
    assert.equal(control.context(start.level,landing),call);
    const button=portals[0].localToWorld(new Vector3(1.128,1.41,.221));
    assert.equal(control.panel(start.level,landing,button),true);
    if(raised)assert.equal(control.panel(start.level,landing,button.clone().setY(button.y-rise(start.world))),false);
    control.use(start.level,landing,0);
    control.update(1,rider);
    assert.deepEqual(control.options(start.level,rider),[end.name]);
    const press=physicalPanel(car,end,kind);
    assert.equal(control.panel(start.level,rider,press),true);
    if(raised)
      assert.equal(control.panel(start.level,rider,press.clone().setY(press.y-rise(start.center))),false);
    control.use(start.level,rider,0);
    control.update(1,rider);
    assert.equal(control.between,true);
    control.update(1,rider);
    const midway=Object.fromEntries(['x','y','z','angle'].map(key=>[key,(start.center[key]+end.center[key])/2]));
    const expected=midway.y+rise(midway);
    near(car.body.position.y,expected);
    near(car.body.position.x,midway.x);
    const eye=new Vector3();
    near(control.camera(rider,.26,eye),.26);
    near(eye.y,deck+expected+1.64);
    assert.equal(control.coordinates,'R '+Math.round(Math.hypot(midway.x,midway.z))+' m · Y '+Math.round(deck+expected)+' m');
    const arrival=control.update(1.01,rider);
    assert.equal(arrival.level,end.level);
    assert.deepEqual(arrival.point,locate(end,0,-1.36));
    near(car.body.position.y,end.center.y+rise(end.center));
    control.reset();
    near(car.body.position.y,end.center.y+rise(end.center));
    control.reset();
    near(car.body.position.y,end.center.y+rise(end.center));

    // Calling from the other level carries the empty cabin but no rider.
    control.use(start.level,landing,0);
    assert.equal(control.riding,false);
    control.update(1,rider);
    near(car.body.position.y,expected);
    control.update(1.01,rider);
    near(car.body.position.y,resetY);

    // The assembler and route planner still see the original endpoint poses.
    assert.equal(start.center.y,-4);
    assert.equal(end.center.y,20);
    assert.equal(start.world.y,-4);
    assert.equal(car.line.route(0,1,true).legs[0].end,end.center);
  });
}
