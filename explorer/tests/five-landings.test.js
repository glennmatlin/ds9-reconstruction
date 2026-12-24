import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {dispatch,transitCar} from '../src/express.js';
import {atRing,deck,locate} from '../src/ring-layout.js';

const landings=[[13,-1.36],[14,-6.86],[15,-12.36],[11,9.56],[12,4.1]];
const theta=147;
function fixture(count=5){
  const stops=landings.slice(0,count).map(([number,y],index)=>{
    const p=atRing(theta,272);
    const [x,z]=locate(p,0,-1.42);
    return {...p,index,level:47+index,name:'Level '+number,world:{...p,y:y-deck},
      center:{x,z,y:y-deck,angle:p.angle}};
  });
  const choices=stops.map(from=>stops.filter(s=>s!==from).map(s=>s.index));
  function route(from,to,rider){
    const start=stops[from].center,end=stops[to].center,total=Math.abs(start.y-end.y);
    return {from,to,rider,total,t:0,arrived:from===to,progress:0,
      legs:from===to?[]:[{start,end,length:total,duration:1}]};
  }
  const materials=new Proxy({}, {get:(m,name)=>m[name]??=new T.MeshBasicMaterial({name})});
  const line={id:10,kind:count===5?'housing':'service',name:'Habitat lift',sign:'HABITAT LIFT',
    call:'Call habitat lift',stops,choices,route};
  const car=transitCar(new T.Group(),materials,line,()=>()=>{});
  const control=dispatch(car);
  const stop=stops[0],point=locate(stop,0,-1.5);
  control.use(stop.level,locate(stop,0,0.5),0);
  control.update(1,point);
  return {car,control,stop,point};
}

function hitRow(body,stop,label){
  body.updateMatrixWorld();
  const hit=body.getObjectByName('Destination '+label).getWorldPosition(new T.Vector3());
  hit.y+=deck;
  assert.equal(body.rotation.y,stop.angle);
  return hit;
}

test('five physical panel rows offer four choices and the last one reaches Level 12',()=>{
  const {car,control,stop,point}=fixture();
  const names=['Level 14','Level 15','Level 11','Level 12'];
  assert.deepEqual(control.options(stop.level,point),names);
  const rows=names.map(name=>hitRow(car.body,stop,name));
  assert.deepEqual(rows.map(p=>control.panel(stop.level,point,p)),[true,'alternate','third','fourth']);
  assert.equal(control.panel(stop.level,point,hitRow(car.body,stop,stop.name)),false);
  assert.equal(control.panel(stop.level,point,rows[0].clone().lerp(rows[1],0.5)),false);
  const marker=car.body.getObjectByName('Transit indicator');
  assert.ok(rows.at(-1).y-(marker.position.y+stop.world.y+deck)>0.15);

  control.use(stop.level,point,3);
  assert.equal(control.context(stop.level,point),'Traveling to Level 12');
  control.update(1,point);
  const arrival=control.update(1.1,point);
  assert.equal(arrival.level,car.line.stops[4].level);
  control.update(1,arrival.point);
  assert.deepEqual(control.options(arrival.level,arrival.point),['Level 13','Level 14','Level 15','Level 11']);
});

test('a four-stop cabin keeps its three projected choices',()=>{
  const {car,control,stop,point}=fixture(4);
  const names=control.options(stop.level,point);
  assert.equal(names.length,3);
  const hits=names.map(name=>hitRow(car.body,stop,name));
  assert.deepEqual(hits.map(p=>control.panel(stop.level,point,p)),[true,'alternate','third']);
  assert.equal(control.panel(stop.level,point,hits[2].clone().setY(hits[2].y-.265)),false);
});

test('the housing route diagram places all five stations in elevation order',()=>{
  const labels=[],marks=[];
  const context={
    fillText:(name,x,y)=>labels.push({name,x,y}),arc:(x,y,r)=>marks.push({x,y,r}),
    beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},fillRect(){}
  };
  globalThis.document={createElement:()=>({getContext:()=>context})};
  try{
    const {car}=fixture();
    const trip=car.line.route(0,4,true);
    const {start,end}=trip.legs[0],pose={...start,y:(3*start.y+end.y)/4};
    trip.progress=0.25;
    car.draw(pose,0,0,trip);
    const plotted=labels.filter(l=>/^LEVEL \d+$/.test(l.name)&&l.y>269).sort((a,b)=>a.y-b.y);
    assert.deepEqual(plotted.map(l=>l.name),['LEVEL 11','LEVEL 12','LEVEL 13','LEVEL 14','LEVEL 15']);
    assert.ok(plotted.every((l,i)=>l.y<584&&(!i||l.y-plotted[i-1].y>48)));
    const cabin=marks.find(m=>m.r===22);
    const [upper,lower]=[plotted[1].y-9,plotted[2].y-9];
    assert.ok(Math.abs(cabin.y-(0.25*upper+0.75*lower))<0.01);
  }finally{
    delete globalThis.document;
  }
});
