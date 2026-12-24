import * as T from 'three';
import {passengerRise} from './place-decks.js';
import {armHeight} from './elevations.js';
import {barPerimeter,landingHigh,landingLow,stairPoint,steps} from './spiral-plan.js';
export {stairPoint,steps} from './spiral-plan.js';
import {barHeight,upperHeight,arcadeLocation} from './arcade-plan.js';
export {barHeight} from './arcade-plan.js';
import {mallPoint,onConcourse,school,tailor,streetHeight,halls} from './promenade-plan.js';
import {homeViews} from './residential-visit.js';
import {padStarts} from './public-visit.js';
import {securityLocation} from './security-plan.js';
import {westShop} from './west-shop-plan.js';
import {columnAt} from './column-plan.js';
import {columnStarts,columnName,columnLobbies} from './column-stops.js';
import {bladeAt} from './blade-plan.js';
import {bladeDirectory,bladeStarts,bladeLocation} from './blade-stops.js';
import {annexAt,annexLabel,annexStarts} from './annex-plan.js';
import {supplyAt,supplyStarts,supplyLocation} from './supply-plan.js';
import {deliveryStarts,deliveryLocation,goodsLocation} from './delivery-plan.js';
import {atReturn,inCargoLock} from './port-four-plan.js';
import {cargoLinkAt} from './cargo-link-plan.js';
import {trunkDatum,trunkFor} from './trunk-plan.js';
import {accessLabel,crawlEye,crawlHeight,walkRate} from './crawl.js';
import {rescueAt,rescueY,bankLabel} from './rescue-plan.js';
import {sharedViews} from './shared-views.js';
import {opsViews} from './ops-views.js';
import {stageViews,shopStart,kioskStart} from './stage-views.js';
import {publicViews,templeStreet,diningEntrance} from './public-views.js';
import {controlStarts} from './control-plan.js';
import {rescueStarts} from './rescue-visit.js';
import {processingStarts} from './processing-plan.js';
import {trunkStarts} from './trunk-visit.js';
import {accessStarts} from './access-visit.js';
import {portStarts,lockViews} from './port-four-visit.js';
import {arrivalStarts} from './arrival-visit.js';
import {clinicStarts} from './clinic-visit.js';
import {clinicOutline} from './clinic-annex.js';
import {arrivalLocation} from './arrival-plan.js';
import {dispatch} from './express.js';
import {flight} from './flight.js';
import {watchStop,fleetWatchStops} from './overlook.js';
import {terminal,pylonStarts,atPylonLift,checkDoor,endWall} from './pylon-layout.js';
import {instruments} from './instruments.js';
import {bay,parked,bayLocation,insideBay,aboard,nearHelm} from './hangar-layout.js';
import {deck,ringLevel,location,home,locate,stations,arc,doorX} from './ring-layout.js';
import {opsHeight,opsName} from './ops-layout.js';
import {freightHeight,freightStops} from './freight.js';
import {exchangeView,atExchange} from './exchange.js';
import {jumjaView,atKiosk} from './jumja.js';
import {tradeStops} from './market-rooms.js';
import {crownStarts,galleryStarts,lookoutStarts} from './upper-stops.js';
import {crownFloor,crownName,upperDatum,onAxis,staffLevel} from './upper-plan.js';
import {bayUpper,bayHeight,bayFloor,shopLocation} from './bay-plan.js';
import {bayStarts} from './bay-visit.js';
import {stairHeight,stairMapWall} from './ops-stair.js';
import {midFloor,midLocation} from './midcore-plan.js';
import {midStarts,roomDirectory} from './midcore-stops.js';
import {housingStarts} from './housing-stops.js';
import {address,locateHousing} from './housing-plan.js';
import {plantFor,plantName} from './service-plan.js';
import {serviceStarts} from './service-stops.js';
import {cargoStarts,padAt,padDetails} from './cargo-transport-plan.js';
import {freightAt} from './freight-plan.js';
import {examViews} from './exam-plan.js';
import {loopStops,transitStops} from './loop-stops.js';
import {wardViews,wardPlace} from './wardroom-plan.js';
import {slidePair} from './lift-doors.js';
import {frame,liftAngle,liftPoint,liftLocal,opsBase,landing,journey,advanceTrip,names,wardLevel,wardFloor,destination,service} from './transport.js';
export {galleryHeight,frame,liftAngle,liftPoint,liftLocal,landingA,landingB,liftCenter} from './transport.js';
import {spawn,suites,inRoom,airlock,secondAirlock,cafe,temple} from './stage.js';
export {airlock,secondAirlock,midpoint,spawn} from './stage.js';

export function wallList(){
  const walls=[];
  return {walls, add:(x1,z1,x2,z2,r=0.1)=>walls.push({x1,z1,x2,z2,r})};
}

// The avatar's 0.24 m radius and 1.64 m eye height are navigation assumptions.
export const visitorRadius=0.24;
export function resolve(position,motion,walls){
  const steps=Math.max(1,Math.ceil(Math.hypot(...motion)/0.09));
  let [x,z]=position;
  for(let i=0;i<steps;i++){
    x+=motion[0]/steps; z+=motion[1]/steps;
    for(let j=0;j<3;j++){
      let collision=false;
      for(const {x1,z1,x2,z2,r} of walls){
        const dx=x2-x1,dz=z2-z1;
        const u=T.MathUtils.clamp(((x-x1)*dx+(z-z1)*dz)/(dx*dx+dz*dz||1),0,1);
        const a=x-x1-u*dx,b=z-z1-u*dz;
        const d=Math.hypot(a,b);
        if(d<r+visitorRadius && d>0.000001){
          const push=(r+visitorRadius-d)/d;
          x+=a*push;z+=b*push;collision=true;
        }
      }
      if(!collision)break;
    }
  }
  return [x,z];
}

// Index only the fixed partitions. Padded cells include contact across
// their edges and the entire swept step. Doors stay dynamic and are added last.
export function wallIndex(walls){
  if(walls.length<512)return ()=>walls;
  // Four metres separates neighboring apartment partitions in the hash.
  // Keep the swept-step and corner padding independent of the cell size.
  const cell=4,step=1;
  const bin=v=>Math.floor(v/cell),key=(x,z)=>x+4096*z;
  const nearby=new Map();
  for(const wall of walls){
    const {x1,z1,x2,z2,r}=wall;
    const pad=r+visitorRadius+step+.16;
    const left=bin(Math.min(x1,x2)-pad),right=bin(Math.max(x1,x2)+pad);
    const top=bin(Math.min(z1,z2)-pad),bottom=bin(Math.max(z1,z2)+pad);
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const k=key(i,j);
      if(!nearby.has(k))nearby.set(k,[]);
      nearby.get(k).push(wall);
    }
  }
  return ([x,z],v)=>Math.hypot(...v)>step?walls:nearby.get(key(bin(x),bin(z)))??[];
}

export const stops=[
  {name:'Airlock',point:spawn,yaw:-0.95},
  {name:'Promenade',point:[-5.02,1.62],yaw:-1.26},
  {name:"Quark’s",point:[0,-2.24],yaw:0},
  {name:'Turbolift',point:liftPoint(0,2.45),yaw:liftAngle},
  {name:'Gallery',point:[-6,3.32],yaw:-1.29,level:1},
  {name:'Windows',point:[0,3.86],yaw:Math.PI,level:1},
  {name:'Ops',point:[0,4.74],yaw:0,pitch:-0.12,level:3},
  {name:'Office',point:[0,6.65],yaw:Math.PI,pitch:-0.18,level:3},
  {name:'Infirmary',point:[-10.72,3.72],yaw:-2.165,pitch:-.211},
  {name:'Security',point:[12.90,1.91],yaw:-2.62,pitch:-0.13},
  templeStreet,diningEntrance,
  {name:'Ring lift',point:locate(stations[0],0,1.936),yaw:stations[0].angle,pitch:0.019},
  {name:'Crossover',point:[104,0],yaw:-Math.PI/2,level:ringLevel},
  {name:'Habitat',point:[272,0],yaw:0,level:ringLevel},
  {name:'Quarters',point:locate(home,0,1.86),yaw:home.angle-Math.PI,pitch:-0.094,level:ringLevel},
  {name:'Viewports',point:locate(home,-0.49,11.24),yaw:home.angle-Math.PI+0.122,level:ringLevel},
  {name:'Circular hall',point:arc(11),yaw:11*Math.PI/180,level:ringLevel},
  {name:'Lounge',point:[652,-3.69],yaw:0,pitch:-0.111,level:ringLevel},
  {name:'Docking lock',point:[doorX-6,0],yaw:-Math.PI/2,pitch:-0.048,level:ringLevel},
  {name:'Launch bay',point:insideBay(-16.66,13.49),yaw:bay.angle-.906,pitch:.085,level:ringLevel},
  {name:'Boarding',point:insideBay(-6.16,11.98),yaw:bay.angle,pitch:-.082,level:ringLevel},
  {name:'Helm',point:aboard(-.86,-7.38),yaw:parked.angle,pitch:-.274,level:ringLevel},
  {name:'Aft cabin',point:aboard(0,4.59),yaw:parked.angle+Math.PI,pitch:-.153,level:ringLevel},
  {name:'Holding',point:[25.5,-3.2],yaw:-Math.PI/2,pitch:-.088},
  {name:'Holosuite',point:[.6,-20.7],yaw:Math.PI,pitch:-.072,level:2},
  {name:'Bar balcony',point:[-1.13,-9.89],yaw:-2.907,pitch:-.538,level:2},
  {name:'Schoolroom',point:locate(school,2.85,1.04),yaw:school.angle+2.179,pitch:-.157},
  {name:'Clothier',point:locate(tailor,.1,.38),yaw:tailor.angle+Math.PI,pitch:-.082},
  {name:'Arc 2',point:mallPoint(38),yaw:Math.PI/2-40*Math.PI/180,pitch:.012},
  {name:'Arc 3',point:mallPoint(211),yaw:Math.PI/2-213*Math.PI/180,pitch:.01},
  ...halls.map(h=>({name:h.name,point:mallPoint(h.bearing,103.78),yaw:h.angle+Math.PI,pitch:.174})),
  {name:'Opposite windows',point:locate(halls[1],.041,3.83),yaw:halls[1].angle+Math.PI,pitch:-.196},
  watchStop,...pylonStarts,...wardViews,...loopStops,...freightStops,...serviceStarts,...housingStarts,...midStarts,...crownStarts,...tradeStops,exchangeView,jumjaView,...cargoStarts,...padDetails,...deliveryStarts,...supplyStarts,...annexStarts,...bladeStarts,...columnStarts,...columnLobbies,...padStarts,...homeViews,...bayStarts,...fleetWatchStops,...arrivalStarts,...clinicStarts,...portStarts,...accessStarts,...trunkStarts,...processingStarts,...rescueStarts,...controlStarts,...stageViews,...opsViews,...sharedViews,...lockViews,...publicViews,...transitStops,...examViews,shopStart,...galleryStarts,...lookoutStarts,kioskStart
];
const approach=(x,target,dx)=>x+T.MathUtils.clamp(target-x,-dx,dx);

export function walker(interior,model){
  const partitions=interior.walls.map(list=>wallIndex(list.filter(edge=>!edge.mapOnly&&!stairMapWall(edge))));
  const runabout=flight(interior.network.launch,model);
  const {fleet}=interior.network.launch;
  const consoles=new Map(fleet.map((rig,i)=>[rig.station.letter,instruments(runabout,rig,i)]));
  for(const paint of consoles.values())paint();
  const paintConsole=()=>consoles.get(runabout.bay)();
  const atChair=()=>level===ringLevel&&fleet.find(({berth})=>nearHelm(position,berth));
  const camera=new T.PerspectiveCamera(71,1,0.027,18000);
  let position,yaw,pitch,level=0,trip=null,active=0;
  const express=dispatch(interior.network.express,[...interior.network.pylons,...interior.network.services,...interior.network.housing.cars,...interior.network.midcore.cars,interior.network.upper.car,...interior.network.delivery.cars,...interior.network.supplies.cars,...interior.network.annex.cars,...interior.network.blades.cars,...(interior.network.column?.cars??[]),interior.network.arrival]);
  const cars=interior.lifts.map(({initial},bank)=>({level:initial,pose:landing(initial,bank),door:0}));
  const entrances=interior.roomDoors.map(door=>({...door,t:0}));
  for(const door of entrances)if(door.pairedWith){
    const other=entrances.find(d=>d.name===door.pairedWith&&d.level===door.level);
    if(other?.pairedWith!==door.name||other===door)throw new Error('Incomplete door pair at '+door.name);
    door.partner=other;
  }
  let opening=false;
  function slide(dt){
    opening=false;
    for(const door of entrances){
      const requested=level===(door.level??0)&&door.near(position);
      // The first shutter must seat before the opposite leaves slide apart.
      // A directory jump (dt=1) sets both to the new resting positions.
      const waiting=requested&&dt<1&&door.partner?.t>0;
      if(waiting)opening=true;
      const target=requested&&!waiting?1:0;
      if(door.t===target&&dt<1)continue;
      door.t=approach(door.t,target,dt*2.5);
      door.move(door.t*door.t*(3-2*door.t));
      if(door.t!==target)opening=true;
    }
  }
  const bankHere=()=>level===wardLevel||(level!==1&&position[0]>0)?1:0;
  const onNetwork=()=>level>=ringLevel&&level!==wardLevel;
  const windowControl=()=>interior.network.windowControl?.(level,position);
  let firstPerson=false,stairs=null;
  function nearSpiral(){
    if(level===1||level>=3||trip||stairs)return false;
    const [x,z]=position;
    const [u,v]=(level===2?landingHigh:landingLow)(Math.sign(x));
    return Math.hypot(x-u,z-v)<(level===2?.526:.571);
  }
  const local=new T.Vector3();
  const gaps=cars.map((_,bank)=>Object.fromEntries(service(bank).map(i=>{
    const [x1,z1]=liftPoint(-1.2,0,i,bank),[x2,z2]=liftPoint(1.2,0,i,bank);
    return [i,{x1,z1,x2,z2,r:0.08}];
  })));
  function syncCar({cab,doors,signs,indicator,shutters,display},bank){
    const {pose,door,level:car}=cars[bank];
    const current=trip?.bank===bank?trip:null;
    display(pose,current?.to??car,current&&!current.arrived?current.progress:1);
    cab.position.set(pose.x,pose.y,pose.z);
    cab.rotation.y=pose.angle;
    for(const {level:i,panel} of signs)panel.visible=i===car;
    const location=i=>i===3?1:i===wardLevel?0:i===1?.17:bank?.25:0;
    const progress=trip?.bank===bank?T.MathUtils.lerp(location(trip.from),location(trip.to),trip.progress):location(car);
    indicator.position.x=-0.225+progress*0.45;
    slidePair(shutters,door);
    doors.forEach((pair,i)=>{
      const open=car===i?door:0;
      slidePair(pair,open);
    });
  }
  function sync(){
    if(runabout.engaged){runabout.sync(camera);paintConsole();return;}
    let heading=yaw;
    const site=terminal(level);
    const stationFrame=express.between||onNetwork()&&!crownFloor(level);
    const escape=rescueAt(level,position);
    if(express.between)heading=express.camera(position,yaw,local);
    else if(site){
      const [u,d]=locate(site.world,-position[1],position[0]);
      local.set(u,site.world.y+deck+1.64,d);
      heading+=site.world.angle-site.angle;
    }
    else if(escape)local.set(position[0],rescueY(escape)+1.64,position[1]);
    else if(crownFloor(level))local.set(position[0],upperDatum(level,position)+1.64-frame.deck,position[1]-(onAxis(level)?frame.radius:0));
    else if(level!==ringLevel&&(address(level)||midFloor(level))){
      const trunk=trunkFor(level);
      const y=trunk?trunkDatum(trunk,Math.hypot(...position)):(address(level)??midFloor(level)).y;
      local.set(position[0],y+crawlEye(level,position),position[1]);
    }
    else if(columnAt(level))local.set(position[0],columnAt(level).y+crawlEye(level,position),position[1]);
    else if(bladeAt(level))local.set(position[0],bladeAt(level).y+1.64,position[1]);
    else if(level>=35&&annexAt(level))local.set(position[0],annexAt(level).y+1.64,position[1]);
    else if(supplyAt(level))local.set(position[0],supplyAt(level).y+1.64,position[1]);
    else if(plantFor(level))local.set(position[0],plantFor(level).y+1.64,position[1]);
    else if(level===ringLevel||level===bayUpper)local.set(position[0],deck+1.64+bayHeight(level,position)+(level===ringLevel?freightHeight(position):0),position[1]);
    else if(trip?.rider&&!trip.arrived){
      const {pose}=cars[trip.bank];
      const [u,d]=liftLocal(position,level,trip.bank);
      const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
      local.set(pose.x+c*u+s*d,1.64+pose.y,pose.z-s*u+c*d);
      heading+=pose.angle-landing(level,trip.bank).angle;
    }else if(level===wardLevel){
      local.set(position[0],1.64+wardFloor,position[1]);
    }else if(level===3){
      const y=stairHeight(level,position);
      local.set(position[0],crawlEye(level,position)+(y===undefined?opsBase+opsHeight(position):y-frame.deck),position[1]-frame.radius);
    }else{
      const y=stairs?stairs.y:level?upperHeight(position):streetHeight(position);
      local.set(position[0],1.64+y,position[1]);
    }
    if(!stationFrame)local.applyMatrix4(interior.root.matrixWorld);
    else if(interior.elevation&&!express.between&&!site&&!bladeAt(level)){
      // The blade tips return over the inner ring but stay on the outer
      // datum. Elevate only the occupied deck below them.
      if(level===ringLevel)local.y+=passengerRise(local.x,local.z);
      else if(trunkFor(level))local.y+=armHeight(local.x,local.z);
      else{
        const r=Math.hypot(local.x,local.z);
        local.y+=r<180?interior.elevation.core:r<328?interior.elevation.habitat:0;
      }
    }
    camera.position.copy(local);
    camera.rotation.set(pitch,stationFrame?heading:frame.angle+heading,0,'YXZ');
    camera.updateMatrixWorld();
    interior.lifts.forEach(syncCar);
  }
  function resume(){
    if(!position)jump(1);
    else {firstPerson=true;sync();}
  }
  function jump(i){
    if(runabout.engaged)return;
    const stop=stops[i]??roomDirectory[i-stops.length]??bladeDirectory[i-stops.length-roomDirectory.length];
    position=[...stop.point];yaw=stop.yaw;pitch=stop.pitch||0;level=stop.level||0;active=i;
    trip=null;stairs=null;express.reset();slide(1);
    cars.forEach((car,bank)=>{car.door=0;car.pose=landing(car.level,bank);});
    firstPerson=true;
    sync();
  }
  function turn(dx,dy){
    if(runabout.engaged){runabout.turn(dx,dy);sync();return;}
    yaw-=dx*2.12;
    pitch=T.MathUtils.clamp(pitch-dy*2.12,-1.43,1.43);
    sync();
  }
  function context(){
    if(runabout.engaged)return runabout.label;
    if(atChair())return 'Take pilot seat';
    if(stairs)return 'On the spiral stairs';
    if(nearSpiral())return level===2?'Descend stairs':'Climb stairs';
    if(level===2)return '';
    if(trip)return trip.rider?'Traveling to '+names[trip.to]:'Calling turbolift';
    const route=express.context(level,position);
    if(route||onNetwork())return route||windowControl()?.label||'';
    const bank=bankHere(),car=cars[bank];
    const [u,d]=liftLocal(position,level,bank);
    if(Math.abs(u)>2.22||d>3.15||d<-2.13)return '';
    if(d< -0.49 && Math.abs(u)<1.2)return 'Ride to '+names[destination(level,bank)];
    if(d<0)return Math.abs(u)<1?'Step into the lift':'';
    if(car.level!==level || car.door<1)return 'Call turbolift';
    return 'Enter turbolift';
  }
  function alternate(){
    if(runabout.engaged)return runabout.phase==='ready'?'Stand up':'';
    const other=express.options(level,position)[1];
    if(other!==undefined)return other;
    return !onNetwork()&&context().startsWith('Ride ')?names[destination(level,bankHere(),true)]:'';
  }
  function use(other=false){
    if(runabout.engaged){runabout.use(Number(other));sync();return;}
    if(trip||stairs||express.busy)return;
    const chair=atChair();
    if(chair){
      runabout.enter(camera,chair);active=-1;
      sync();return;
    }
    if(express.nearby(level,position)){
      express.use(level,position,Number(other));return;
    }
    if(onNetwork()){
      if(!other)windowControl()?.toggle();
      return;
    }
    if(nearSpiral()){
      stairs={from:position,side:Math.sign(position[0]),t:0,y:level===2?barHeight:0,down:level===2};
      return;
    }
    const label=context(),bank=bankHere(),car=cars[bank];
    if(label.startsWith('Ride')){
      trip=journey(car.level,destination(level,bank,other),true,bank);
    }else if(label==='Call turbolift')trip=journey(car.level,level,false,bank);
  }
  function update(keys,dt,goal=null){
    if(runabout.engaged){runabout.update(keys,dt);sync();if(!runabout.engaged)paintConsole();return;}
    slide(dt);
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const dx=axis('ArrowRight','ArrowLeft'),dy=axis('ArrowDown','ArrowUp');
    if(dx||dy)turn(dx*dt*0.75,dy*dt*0.67);
    if(express.busy){
      const riding=express.riding;
      const arrival=express.update(dt,position);
      if(arrival){
        position=arrival.point;level=arrival.level;yaw+=arrival.delta;
      }
      sync();if(riding)return;
    }
    if(stairs){
      const a=stairs;
      a.t=Math.min(1,a.t+dt/6.2);
      const t=a.down?1-a.t:a.t;
      const fraction=T.MathUtils.clamp((t-0.10)/0.80,0,1);
      const [x,z]=stairPoint(a.side,fraction);
      const end=(a.down?landingLow:landingHigh)(a.side);
      const other=a.t<0.5?a.from:end;
      const k=Math.max(0,1-Math.min(a.t,1-a.t)/0.10);
      position=[x+(other[0]-x)*k,z+(other[1]-z)*k];
      a.y=barHeight*(fraction*(steps-1)+Math.min(1,t*10))/steps;
      if(a.t===1){level=a.down?0:2;stairs=null;}
      sync();return;
    }
    if(trip){
      const car=cars[trip.bank];
      const riding=trip.rider;
      if(!trip.arrived){
        if(car.door>0)car.door=approach(car.door,0,dt*1.6);
        else{
          car.pose=advanceTrip(trip,dt);
          if(trip.arrived){
            car.level=trip.to;
            if(riding){
              const [u,d]=liftLocal(position,level,trip.bank);
              position=liftPoint(u,d,car.level,trip.bank);
              yaw+=car.pose.angle-landing(level,trip.bank).angle;
              level=car.level;
            }
          }
        }
      }else{
        car.door=approach(car.door,1,dt*1.6);
        if(car.door===1)trip=null;
      }
      sync();if(riding)return;
    }
    const x=axis('KeyD','KeyA'),z=axis('KeyS','KeyW');
    if(!x&&!z&&!goal)return;
    const speed=walkRate(level,position,keys.has('ShiftLeft')||keys.has('ShiftRight'));
    // Both a guided walk and the keyboard pass through the same doors and walls.
    const vx=goal?goal[0]-position[0]:x*Math.cos(yaw)+z*Math.sin(yaw);
    const vz=goal?goal[1]-position[1]:z*Math.cos(yaw)-x*Math.sin(yaw);
    const k=Math.min(goal?1:Infinity,dt*speed/(Math.hypot(vx,vz)||1));
    const v=[k*vx,k*vz];
    const walls=partitions[level](position,v);
    const blocked=cars.flatMap((car,i)=>{
      if(!gaps[i][level]||(car.level===level&&car.door===1))return [];
      return [gaps[i][level]];
    });
    express.block(level,blocked);
    for(const door of entrances)if((door.level??0)===level&&door.t<1)blocked.push(door.gap);
    const previous=position;
    position=resolve(position,v,blocked.length?[...walls,...blocked]:walls);
    level=staffLevel(level,position,previous);
    level=bayFloor(level,position);
    if(level===1||level===2)level=position[1]< -7.40?2:1;
    active=-1;
    sync();
  }
  function panelHit(u,v){
    const pick=new T.Raycaster();
    pick.setFromCamera({x:u*2-1,y:1-v*2},camera);
    interior.root.updateMatrixWorld(true);
    const hit=pick.intersectObject(interior.root,true)[0];
    if(!hit||hit.distance>3.95)return false;
    if(runabout.engaged)return runabout.hit(hit.point);
    const chair=atChair();
    if(chair)return runabout.hit(hit.point,chair.body);
    if(express.nearby(level,position))return express.panel(level,position,hit.point);
    if(onNetwork())return windowControl()?.hit(hit.point)??false;
    const p=interior.root.worldToLocal(hit.point.clone());
    const [wide,depth]=liftLocal([p.x,p.z+(level===3?frame.radius:0)],level,bankHere());
    const y=p.y-landing(level).y;
    const call=Math.abs(Math.abs(wide)-1.31)<0.23&&Math.abs(depth-0.29)<0.12&&Math.abs(y-1.43)<0.35;
    const ride=Math.abs(wide)<0.37&&Math.abs(depth+1.98)<0.12&&Math.abs(y-1.82)<0.38;
    if(ride&&context().startsWith('Ride '))return y>1.83?'alternate':true;
    return call&&context()==='Call turbolift';
  }
  return {camera,jump,resume,turn,use,update,context,panelHit,runabout,
    switchView(chase=!runabout.chase){
      if(runabout.watching)runabout.toggleWindow();
      if(runabout.chase!==chase)runabout.toggleView();
      sync();
    },
    watchWindow(){runabout.toggleWindow();sync();},
    get alternate(){return alternate();},
    get choices(){return express.options(level,position);},
    get fourth(){return express.options(level,position)[3]||'';},
    get third(){if(runabout.phase==='ready')return 'Fly circuit';return express.options(level,position)[2]||'';},
    resize(w,h){camera.aspect=w/h;camera.fov=w/h<0.8?82:71;camera.updateProjectionMatrix();if(runabout.watching)sync();},
    leave(){firstPerson=false;},
    get balconyWalls(){return interior.walls[2];},
    get eyeHeight(){return crawlEye(level,position);},
    get bodyHeight(){return crawlHeight(level,position);},
    get heading(){return yaw;},get tilt(){return pitch;},
    get active(){return active;},get enabled(){return firstPerson;},
    get point(){return [...position];},get floor(){return level;},
    get moving(){return !!trip||!!stairs||opening||express.busy||runabout.engaged&&runabout.phase!=='ready';},
    get progress(){if(runabout.engaged)return runabout.progress;return trip?Math.round(100*trip.progress):express.progress;},
    get coordinates(){
      if(runabout.engaged)return runabout.coordinates;
      if(express.riding)return express.coordinates;
      if(!trip?.rider)return '';
      const {pose}=cars[trip.bank];
      return 'R '+Math.round(Math.hypot(pose.x,pose.z+frame.radius))+' m · Y '+Math.round(pose.y+frame.deck+(interior.elevation?.core??0))+' m';
    },
    get place(){
      if(runabout.engaged)return 'Runabout';
      if(express.riding)return express.transitName;
      if(express.options(level,position).length)return express.name(level,position);
      const escape=rescueAt(level,position);
      if(escape)return bankLabel(escape);
      const service=accessLabel(level,position);
      if(service)return service;
      const arrival=arrivalLocation(level,position);
      if(arrival)return arrival;
      const entry=level===0&&atPylonLift(position);
      if(entry)return entry.name;
      const berth=terminal(level);
      if(berth){
        const x=position[0];
        return berth.name+(x>=endWall-4.35?' · Outer lock':x>checkDoor?' · Transfer tube':x>13.6?' · Pressure gate':'');
      }
      if(crownFloor(level))return crownName(level,position);
      const column=columnAt(level);
      if(column){
        const label=columnName(column,position);
        if(label)return label;
      }
      if(bladeAt(level))return bladeLocation(bladeAt(level),position);
      const annex=annexLabel(level,position);
      if(annex)return annex;
      if(supplyAt(level))return supplyLocation(level,position);
      const mid=midLocation(level,position);
      if(mid)return mid;
      const shop=shopLocation(level,position);
      if(shop)return shop;
      const unit=locateHousing(level,position);
      if(unit)return unit.id;
      if(plantFor(level))return plantName(plantFor(level),position);
      if(level===ringLevel&&atReturn(position))return inCargoLock(position)?'Cargo airlock':'Transfer gallery';
      if(level===ringLevel)return cargoLinkAt(position)||goodsLocation(level,position)||padAt(position)?.id||freightAt(position)?.id||bayLocation(position)||location(position);
      if(trip?.rider)return 'Turbolift';
      if(stairs)return 'Quark’s stairs';
      if(level===wardLevel)return wardPlace(position);
      if(level===3)return stairHeight(level,position)!==undefined?'Ops stairs':opsName(position);
      if(level)return arcadeLocation(position);
      if(inRoom(position,clinicOutline)){
        const [x,z]=position;
        return x< -24.35?'Infirmary research':x< -21.93&&z<4.29?'Infirmary intensive care':'Infirmary surgery';
      }
      if(inRoom(position,westShop.outline))return westShop.name;
      if(atExchange(position))return exchangeView.name;
      if(atKiosk(position))return jumjaView.name;
      const street=deliveryLocation(position)||onConcourse(position);
      if(street)return street;
      const security=securityLocation(position);
      if(security)return security;
      if(inRoom(position,temple))return 'Bajoran temple';
      if(inRoom(position,cafe))return 'Replimat';
      for(const suite of suites)if(inRoom(position,suite.outline))return suite.title;
      if(inRoom(position,airlock))return 'Arrival airlock';
      if(inRoom(position,secondAirlock))return 'Second airlock';
      if(inRoom(position,barPerimeter))return 'Quark’s';
      return 'Promenade';
    }
  };
}
