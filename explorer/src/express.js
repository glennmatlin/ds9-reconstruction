import {group,box,batch} from './parts.js';
import {routeDisplay} from './route-display.js';
import {buildCrewCage} from './crew-cage.js';
import {bladeButtonHit,bladePanel} from './blade-panel.js';
import {letters} from './fronts.js';
import {stations as ringStops,relative,locate,deck,choices as ringChoices,expressRoute} from './ring-layout.js';
import {advanceTrip} from './transport.js';

const stroke=0.845;
const numbered=line=>line.kind==='blade'||line.kind==='column';
const cabinY=(car,pose)=>pose.y+(car.rise?.(pose)??0);
const panelRows=stations=>stations.length>4?
  {top:1.83,pitch:0.205,height:0.174,hitHalf:0.087,track:0.82}:
  {top:1.81,pitch:0.265,height:0.22,hitHalf:0.13,track:0.87};
export function place(root,pose){
  root.position.set(pose.x,pose.y,pose.z);
  root.rotation.y=pose.angle;
  return root;
}
function panels(root,m,z,side){
  return [-1,1].map(s=>{
    const g=group('Express sliding shutter');
    box(g,m.charcoal,0,1.205,0,0.805,2.41,0.047);
    box(g,m.metal,0,1.18,side*0.026,0.76,2.31,0.016);
    box(g,m.rust,0,1.33,side*0.038,0.59,1.63,0.011);
    box(g,m.bronze,-s*0.286,1.27,side*0.046,0.068,2.24,0.018);
    for(const y of [0.42,1.58,1.72,2.08]){
      box(g,y===1.58?m.amber:m.brass,0,y,side*0.056,0.76,0.027,0.017).rotation.z=-s*0.17;
    }
    const leaf=batch(g);
    leaf.position.set(s*0.4,0,z);
    root.add(leaf);
    return leaf;
  });
}

function chassis(root,m,line){
  if(line.kind==='blade'&&line.type==='crew'){
    buildCrewCage(root,m);
    return {select:bladePanel(root,m,line),shutters:panels(root,m,1.333,-1)};
  }
  const {stops:stations}=line;
  const g=group('Transit car');
  box(g,m.bronze,0,-0.075,-0.0025,2.73,0.15,2.845);
  box(g,m.deck,0,0,0,2.56,0.012,2.69);
  // Cover the last 55 mm over the sill while staying inside the same
  // footprint as the underframe on both open and enclosed landings.
  box(g,m.charcoal,0,2.565,-.0025,2.83,0.17,2.845);
  // The fixed sill ends at the stopping plane. Seal the moving side
  // independently so riders never see the shaft above the closed leaves.
  box(g,m.charcoal,0,2.456,1.273,2.76,0.092,0.183);
  box(g,m.bronze,0,2.391,1.208,1.75,0.10,0.084);
  box(g,m.luminous,0,2.475,0,1.67,0.017,2.06);
  for(let i=-4;i<=4;i++)box(g,m.brass,0,2.45,i*0.25,1.72,0.043,0.03);
  box(g,m.bronze,0,1.245,-1.30,2.77,2.51,0.14);
  for(const s of [-1,1]){
    box(g,m.rust,s*1.31,1.23,0,0.14,2.49,2.68);
    box(g,m.metal,s*1.075,1.23,1.204,0.56,2.5,0.12);
    box(g,m.charcoal,s*0.801,1.218,1.192,0.092,2.436,0.11);
    box(g,m.charcoal,s*0.809,1.216,1.31,0.062,2.432,0.095);
    for(const z of [-1.08,-0.36,0.36,1.08]){
      box(g,m.wall,s*1.224,1.22,z,0.072,2.32,0.62);
      box(g,m.trim,s*1.182,1.37,z,0.02,1.45,0.54);
    }
    for(const h of [0.18,0.92,2.25]){
      box(g,m.charcoal,s*1.157,h,0,0.09,0.14,2.32);
      box(g,h===0.92?m.brass:m.amber,s*1.1,h,0,0.05,0.045,2.32);
    }
    box(g,m.charcoal,s*0.94,1.22,-1.18,0.23,2.54,0.13);
    box(g,m.teal,s*0.94,1.36,-1.105,0.046,1.86,0.04);
    box(g,m.luminous,s*0.864,1.25,1.13,0.024,2.28,0.03);
  }
  if(numbered(line)){
    root.add(batch(g));
    return {select:bladePanel(root,m,line),shutters:panels(root,m,1.333,-1)};
  }
  box(g,m.metal,0,1.51,-1.201,1.59,1.66,0.073);
  box(g,m.glassDark,0,1.51,-1.148,1.47,1.54,0.05);
  letters(g,'TRANSIT',m.luminous,0.89,2.085,0.107,-1.114);
  const labels=[];
  const {top,pitch,height,track}=panelRows(stations);
  for(const stop of stations){
    const y=top-stop.index*pitch;
    box(g,m.charcoal,0,y,-1.106,1.37,height,0.041);
    letters(g,stop.name.toUpperCase(),m.trim,0.89,y,0.091,-1.08);
    box(g,m.brass,-0.57,y,-1.071,0.08,0.046,0.018);
    const light=box(root,m.teal,0.58,y,-1.063,0.063,0.11,0.019);
    light.name='Destination '+stop.name;
    labels.push(light);
  }
  box(g,m.charcoal,0,track,-1.098,1.26,0.04,0.055);
  const dot=box(root,m.amber,0,track,-1.054,0.15,0.037,0.044);
  dot.name='Transit indicator';
  root.add(batch(g));
  function select(index,trip){
    labels.forEach((label,i)=>{label.visible=i===index;});
    dot.position.x=trip?(trip.progress-0.5)*1.09:0.545;
  }
  return {select,shutters:panels(root,m,1.333,-1)};
}

const bladeLandings=new WeakMap();
const bladeShutters=new WeakMap();

function portalMesh(m,name,width,sign,header){
  const g=group(name);
  for(const s of [-1,1]){
    box(g,m.bronze,s*(0.395+width/4),1.44,0.05,width/2-0.79,2.88,0.1);
    box(g,m.rust,s*1.13,1.235,0.092,0.39,2.46,0.09);
    box(g,m.charcoal,s*0.871,1.22,0.117,0.134,2.44,0.155);
    box(g,m.luminous,s*0.847,1.22,0.206,0.028,2.25,0.031);
    box(g,m.glassDark,s*1.128,1.41,0.159,0.296,0.636,0.092);
    for(let i=0;i<4;i++){
      box(g,i===0?m.teal:m.brass,s*1.128,1.548-i*0.096,0.221,0.162,0.062,0.041);
    }
  }
  box(g,m.bronze,0,2.65,0.05,width,0.52,0.1);
  box(g,m.glassDark,0,2.64,0.106,width-0.14,0.38,0.047);
  letters(g,sign,m.luminous,width-0.4,2.64,0.16,0.145);
  if(header)box(g,m.wall,0,3.095,0.05,width,0.43,0.10);
  box(g,m.brass,0,-0.03,0.0725,1.75,0.071,0.145);
  return batch(g);
}

function bladePortal(m,name,width,sign,header){
  let templates=bladeLandings.get(m);
  if(!templates){
    templates=new Map();
    bladeLandings.set(m,templates);
  }
  const key=JSON.stringify([width,sign,header]);
  if(!templates.has(key)){
    templates.set(key,portalMesh(m,name,width,sign,header));
  }
  const result=templates.get(key).clone();
  result.name=name;
  return result;
}

function landing(root,m,stop,wall,line){
  const name=stop.name+' lift portal';
  const width=line.width??stop.gateWidth??(stop.index===0?2.8:3.6);
  const boundary=(a,b,r)=>wall(...locate(stop,...a),...locate(stop,...b),r);
  for(const s of [-1,1]){
    // Both faces of the doorway have raised parts. A single segment
    // on the sill left a shoulder inside the call pad or the open shutter.
    boundary([s*.85,.082],[s*width/2,.082],.176);
    boundary([s*.82,-.221],[s*1.29,-.221],.17);
    boundary([s*1.24,-.04],[s*1.24,-2.64],.174);
  }
  boundary([-1.24,-2.64],[1.24,-2.64],.197);
  const sign=typeof line.sign==='function'?line.sign(stop):line.sign;
  const header=Boolean(stop.index||line.id);
  const portal=place(group((line.id?line.name+' / ':'')+stop.name+' transit landing'),stop.world);
  const deckPanel=numbered(line);
  portal.add(deckPanel?bladePortal(m,name,width,sign,header):portalMesh(m,name,width,sign,header));
  root.add(portal);
  let doors;
  if(deckPanel){
    if(!bladeShutters.has(m))bladeShutters.set(m,panels(group('Blade shutter templates'),m,.026,1));
    doors=bladeShutters.get(m).map(leaf=>leaf.clone());
    portal.add(...doors);
  }else doors=panels(portal,m,.026,1);
  const [x1,z1]=locate(stop,-0.83,0),[x2,z2]=locate(stop,0.83,0);
  return {doors,gap:{x1,z1,x2,z2,r:0.11}};
}

const ringLine={stops:ringStops,name:'Ring lift',sign:'RING TRANSIT',call:'Call ring lift',choices:ringChoices,route:expressRoute};
export function expressCar(root,m,ground,outer){
  return transitCar(root,m,ringLine,s=>s.index?outer:ground);
}
export function transitCar(root,m,line,wallFor){
  const {stops:stations}=line;
  const landings=stations.map(s=>landing(root,m,s,wallFor(s),line));
  const body=place(group(line.id?line.name+' cabin':'Ring transit cabin'),stations[0].center);
  const {shutters,select}=chassis(body,m,line);
  // Column travel leaves the numbered grid and selected key visible.
  const route=line.kind==='column'?null:routeDisplay(body,line);
  root.add(body);
  function draw(pose,stop,door,trip){
    place(body,pose);
    body.position.y=cabinY(car,pose)-(car.parentRise??0);
    route?.(pose,trip);
    select(trip?.to??stop,trip);
    function slide(pair,u){
      pair.forEach((leaf,j)=>{leaf.position.x=(j?1:-1)*(0.4+stroke*u);});
    }
    slide(shutters,door);
    landings.forEach(({doors},i)=>slide(doors,i===stop?door:0));
  }
  const car={draw,landings,body,line};
  draw(stations[0].center,0,0);
  return car;
}

function controller(car){
  const {stops:stations,choices,call,route}=car.line;
  const {top,pitch,hitHalf}=panelRows(stations);
  const deckPanel=numbered(car.line);
  let stop=0,pose=stations[0].center,door=0,trip=null;
  function nearby(level,point){
    for(const station of stations){
      if(level!==station.level)continue;
      const [u,d]=relative(station,point);
      if(Math.abs(u)<1.6&&d> -2.7&&d<2.01)return {station,u,d};
    }
    return null;
  }
  function options(level,point){
    if(trip)return [];
    const near=nearby(level,point);
    if(near&&near.station.index===stop&&door===1&&near.d< -0.51&&Math.abs(near.u)<1.24)return choices[stop];
    return [];
  }
  function context(level,point){
    if(trip)return trip.rider?'Traveling to '+stations[trip.to].name:'Calling '+car.line.name.toLowerCase();
    const near=nearby(level,point);
    if(!near)return '';
    const dest=options(level,point);
    if(dest.length)return 'Ride to '+stations[dest[0]].name;
    if(near.station.index!==stop||door<1)return call;
    return near.d<0?'Step into the lift':'Enter turbolift';
  }
  function use(level,point,index){
    const near=nearby(level,point);
    if(!near||trip)return;
    if(context(level,point)===call){
      trip=route(stop,near.station.index,false);
    }else{
      const to=options(level,point)[index];
      if(to!==undefined)trip=route(stop,to,true);
    }
  }
  function update(dt,point){
    if(!trip)return;
    let arrival;
    if(trip.arrived){
      door=Math.min(1,door+1.65*dt);
      if(door===1)trip=null;
    }else if(door>0)door=Math.max(0,door-1.65*dt);
    else{
      pose=advanceTrip(trip,dt);
      if(trip.arrived){
        stop=trip.to;
        if(trip.rider){
          const from=stations[trip.from],to=stations[stop];
          arrival={point:locate(to,...relative(from,point)),delta:to.angle-from.angle,level:to.level};
        }
      }
    }
    car.draw(pose,stop,door,trip);
    return arrival;
  }
  function camera(point,yaw,position){
    const from=stations[trip.from];
    const [u,d]=relative(from,point);
    const [x,z]=locate(pose,u,d+1.42);
    position.set(x,cabinY(car,pose)+deck+1.64,z);
    return yaw+pose.angle-from.angle;
  }
  function block(level,blocked){
    for(const s of stations){
      if(s.level===level&&(s.index!==stop||door!==1))blocked.push(car.landings[s.index].gap);
    }
  }
  function panel(level,point,hit){
    const near=nearby(level,point);
    if(!near||trip)return false;
    const s=near.station;
    const [u,d]=relative(s.world,[hit.x,hit.z]);
    const calling=context(level,point)===call;
    const h=hit.y-cabinY(car,calling?s.world:s.center)-deck;
    if(calling)return Math.abs(Math.abs(u)-1.128)<0.16&&Math.abs(d-0.20)<0.065&&Math.abs(h-1.41)<0.34;
    if(deckPanel){
      const destination=bladeButtonHit(u,h,d+1.42,car.line);
      const slot=options(level,point).indexOf(destination);
      return slot>=4?slot:[true,'alternate','third','fourth'][slot]??false;
    }
    const row=Math.round((top-h)/pitch);
    if(Math.abs(d+2.51)<0.07&&Math.abs(u)<0.705&&Math.abs(h-(top-row*pitch))<hitHalf){
      const slot=options(level,point).indexOf(row);
      return [true,'alternate','third','fourth'][slot]||false;
    }
    return false;
  }
  return {nearby,options,context,use,update,camera,block,panel,line:car.line,
    reset(){trip=null;door=0;pose=stations[stop].center;car.draw(pose,stop,door);},
    get riding(){return !!trip?.rider;},
    get between(){return trip?.rider&&!trip.arrived;},
    get coordinates(){return 'R '+Math.round(Math.hypot(pose.x,pose.z))+' m · Y '+Math.round(cabinY(car,pose)+deck)+' m';},
    get busy(){return !!trip;},
    get progress(){return trip?Math.round(trip.progress*100):null;},
  };
}

// A single visitor can operate one car at a time. All landing doors still
// block passage when their cars are away, including after a viewpoint change.
export function dispatch(ring,others=[]){
  const cars=[ring,...others].map(controller);
  let active=cars[0];
  const at=(floor,point)=>cars.find(car=>car.nearby(floor,point));
  function options(floor,point){
    const car=at(floor,point);
    if(!car||active.busy)return [];
    return car.options(floor,point).map(i=>car.line.stops[i].name);
  }
  return {
    options,
    nearby:(...args)=>at(...args)?.nearby(...args),
    name:(...args)=>at(...args)?.line.name,
    context:(level,p)=>(active.busy?active:at(level,p))?.context(level,p)||'',
    panel:(level,p,hit)=>!active.busy&&at(level,p)?.panel(level,p,hit),
    use(level,p,i){
      if(active.busy)return;
      const car=at(level,p);
      if(car){active=car;active.use(level,p,i);}
    },
    camera:(...args)=>active.camera(...args),
    update:(...args)=>active.update(...args),
    block:(...args)=>cars.forEach(car=>car.block(...args)),
    reset:()=>cars.forEach(car=>car.reset()),
    get transitName(){return active.line.id?active.line.name:'Ring transit';},
    get riding(){return active.riding;},
    get between(){return active.between;},
    get busy(){return active.busy;},
    get coordinates(){return active.coordinates;},
    get progress(){return active.progress;}
  };
}
