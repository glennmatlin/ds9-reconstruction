import {deck,locate,relative} from './ring-layout.js';
import {lines,terminals} from './pylon-layout.js';

// The technical manual's p.110 specifies 252 served levels over six
// pylons. Count each existing arrival hall as 42. All other elevations,
// room boundaries and assignments are fitted to the assembled blade.
export const firstBlade=37;
export const intermediate=41;
export const bladePitch=10.40;
const crewKinds=['structure','ore','rest','watch','air','dispatch'];
const cargoKinds=['inspection','sorting','pallets','conveyor','spares'];
export const fitNames={
  structure:'Maintenance',ore:'Ore control',rest:'Crew mess',watch:'Traffic watch',
  air:'Air handling',dispatch:'Dispatch',inspection:'Inspection',sorting:'Ore sorting',
  pallets:'Ingot stores',conveyor:'Transfer belts',spares:'Parts store'
};
export const rooms={
  crew:{x:12.20,z:4.19,center:-11.25,jamb:3,direction:1,car:-4.55},
  cargo:{x:12.20,z:3.285,center:12.235,jamb:-4.40,direction:-1,car:5.90}
};


// Measure the centerline rather than interpolating the external outline.
// The guide at a given height has a different X on either side of the bend.
function centerline(tip){
  const line=lines.find(l=>l.number===tip.number);
  const last=line.route(0,tip.index,true).legs.at(-1);
  return y=>{
    let l=0,h=1;
    for(let i=0;i<33;i++){
      const t=(l+h)/2;
      if((last.sample(t).y+deck-y)*tip.sign<0)l=t;
      else h=t;
    }
    const p=last.sample((l+h)/2);
    return relative(tip.axis,[p.x,p.z])[0];
  };
}
export const passageWidth=2.36;
export const passageZ=[rooms.crew.center+rooms.crew.z,rooms.cargo.center-rooms.cargo.z];

const at=(axis,u,d)=>{
  const [x,z]=locate(axis,u,d);
  return {x,z,angle:axis.angle,y:0};
};
function setOut(tip,i){
  const radius=centerline(tip);
  return Array.from({length:intermediate},(_,j)=>{
    const n=j+1,level=firstBlade+i*intermediate+j;
    const y=tip.sign*(469.50-bladePitch*(42-n))-1.36;
    const center=radius(y),f=Number(n>=7);
    // The base of the control gondola intrudes into this lower floor.
    const shift=tip.sign<0&&n===40?18.50:0;
    const ref=center+shift;
    const crewX=ref+1,cargoX=ref+18.20-15.20*f;
    const id=(tip.sign>0?'Upper ':'Lower ')+tip.number+' · '+String(n).padStart(2,'0');
    const room=(kind,x,roles)=>{
      const shape=rooms[kind];
      const role=roles[j%roles.length];
      return {...shape,level,kind,role,id:id+' · '+fitNames[role],station:x,pose:at(tip.axis,x,shape.center)};
    };
    return {id,tip,level,n,y,center,bridge:ref+(n<=6?8.83:11.12),
      crew:room('crew',crewX,crewKinds),cargo:room('cargo',cargoX,cargoKinds)};
  });
}
export const bladeStacks=terminals.map((tip,i)=>({tip,index:i,decks:setOut(tip,i)}));
export const bladeFloors=bladeStacks.flatMap(b=>b.decks);
export const bladeAt=level=>bladeFloors[level-firstBlade];
const depth=1.42;

function landing(area,kind){
  const {tip,n,level,y}=area,room=area[kind],s=room.direction;
  const x0=room.station+room.jamb;
  const world={...at(tip.axis,x0,room.car-s*depth),angle:tip.world.angle-s*Math.PI/2,y:y-deck};
  const center={...at(tip.axis,x0,room.car),angle:world.angle,y:world.y};
  return {...world,index:n,world,center,level,name:'Level '+n};
}

function terminalStop(tip,kind){
  const u=kind==='crew'?-4.10:4.10;
  const [x,z]=locate(tip.world,u,0);
  const world={...tip.world,x,z};
  const [a,b]=locate(world,0,-depth);
  return {x:0,z:-u,level:tip.level,angle:Math.PI/2,name:'Terminal',
    index:0,world,center:{...world,x:a,z:b}};
}

function menu(i){
  // Four convenient choices are also on the HUD. All 41 destinations
  // remain selectable directly in the car.
  const near=i===0?[41,1,21,10]:[i-1||0,i===41?0:i+1,0,i<22?41:1];
  const all=Array.from({length:42},(_,j)=>j);
  return [...new Set([...near,21,10,30,...all])].filter(j=>j!==i);
}

function lift(stack,kind){
  const {tip,decks,index}=stack;
  const title=(kind==='crew'?'Deck':'Cargo')+' lift';
  const name=tip.name+' · '+title;
  const stops=[terminalStop(tip,kind),...decks.map(area=>landing(area,kind))];
  const id=29+index*2+Number(kind==='cargo');
  return {id,kind:'blade',type:kind,tip,stops,width:3.60,name,sign:s=>title.toUpperCase()+' '+(s.index||42),
    call:'Call '+title.toLowerCase(),choices:stops.map((s,i)=>menu(i))};
}
export const bladeLines=bladeStacks.flatMap(stack=>['crew','cargo'].map(kind=>lift(stack,kind)));
export const bladeLine=(tip,kind)=>bladeLines.find(l=>l.tip===tip&&l.type===kind);
export const bladeLocal=(area,point)=>relative(area.tip.axis,point);
export const bladePoint=(area,x,z)=>locate(area.tip.axis,x,z);
