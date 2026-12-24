import {arc,atRing,half,locate,relative,ringLevel} from './ring-layout.js';
import {facing} from './housing-plan.js';
import {annexFloors,annexLines} from './annex-lifts.js';

// The manual locates most water storage on 10, 13 and 16. These vessel
// stations are tangential to let a visitor pass the ward backs and shafts.
export const annexRadius=79.80;
export const annexAt=level=>annexFloors.find(a=>a.level===level);
export const lowerLoops=annexFloors.slice(3);
export const annexBay=240;
export const annexMouth=1.84;
export const inside16=77.42,outside16=91.10,outside13=44;
export const annexHeights={4:9.24,25:9.19};
const water=(level,radius,angles,start)=>angles.map((theta,i)=>({
  id:'Water '+(start+i),level,kind:'water',theta,radius,
  pose:{...atRing(theta,radius),angle:atRing(theta,radius).angle-Math.PI/2}
}));
export const waterBank=[
  ...water(ringLevel,24.92,[4.5,39,81,115.5,150,184.5,219,261,295.5,330],37),
  ...water(ringLevel,36.8,[36,80,154,178,202,225,257,281,306],47),
  ...water(25,85.95,Array.from({length:32},(_,i)=>5.625+11.25*i),56)
];
export const centralStores=[-8.85,8.85].map((x,i)=>({
  id:'Food warehouse '+(5+i),kind:'warehouse',level:ringLevel,
  pose:{x,y:0,z:-8.80,angle:0},half:1.80
}));

const blocks=(level,kind,label,angles,start=1)=>angles.map((theta,i)=>({
  level,theta,kind,side:-1,half:1.80,id:label+' '+(i+start),setback:.65,
  pose:facing(theta,annexRadius-half-.65,-1)
}));
export const lowerRooms=[
  ...blocks(35,'control','Processor control',[60,180,300]),
  ...blocks(35,'diagnostics','Diagnostics',[84,204,324]),
  ...blocks(35,'library','Optical library',[36,156,276]),
  ...blocks(36,'warehouse','Food warehouse',[45,195],7),
  ...blocks(36,'air','Air reserve',[12,72,132,222,282,342])
];
export const annexRooms=[...centralStores,...lowerRooms];
const names=['Processor service','Reserve distribution'];
export function annexLabel(level,p){
  const area=annexAt(level);
  if(!area)return;
  for(const line of annexLines){
    const stop=line.stops.find(s=>s.level===level);
    const [x,d]=relative(stop,p);
    if(Math.abs(x)<1.83&&d>=-2.75&&d<=(level===25?.39:86.06-area.rim))return line.name;
  }
  for(const {pose,id,level:L} of annexRooms)if(L===level){
    const [x,d]=relative(pose,p);
    if(Math.abs(x)<=7.59&&d>0&&d<17.65)return id;
  }
  if(level>=35)return names[level-35];
  const r=Math.hypot(...p);
  if(level===25&&r>=inside16-.04)return 'Lower water gallery';
  if(level===ringLevel&&r<=outside13+.01){
    for(const theta of [0,120]){
      const [x,d]=relative(atRing(theta,29.79),p);
      if(Math.abs(x)<9.42&&d>=0)return;
    }
    return 'Central water gallery';
  }
  const [x,d]=relative(atRing(annexBay,65.84),p);
  if(Math.abs(x)<annexMouth+.02&&((level===25&&d>half&&d<=inside16-65.84+.1)||
    (level===ringLevel&&d< -half&&d>=outside13-65.84-.1)))return 'Reservoir passage';
}

const view=(name,level,point,t,pitch=-.063)=>({name,level,point,
  yaw:Math.atan2(point[0]-t[0],point[1]-t[1]),pitch,section:'Water and air'});
export const annexStarts=[
  ...annexLines.map(({name,stops})=>view(name,ringLevel,locate(stops[1],0,1.76),locate(stops[1],0,0))),
  view('Central water gallery',ringLevel,arc(240,42.83),arc(234,28.11),.196),
  view('Inner water aisle',ringLevel,arc(60,19.4),arc(69,31.64),.189),
  view('Lower water gallery',25,arc(240,79.65),arc(248,85.61),.148),
  ...lowerLoops.map(({level},i)=>view(names[i],level,arc(149,annexRadius),arc(154,annexRadius))),
  ...annexRooms.map(s=>view(s.id,s.level,locate(s.pose,0,1.94),locate(s.pose,0,11.43))),
  view('Air store aisle',36,locate(lowerRooms.at(-1).pose,0,6.67),locate(lowerRooms.at(-1).pose,2.62,8.14),-.04)
];
