import {saucerPlans} from './saucer.js';
import {inRoom} from './stage.js';
import {rad} from './parts.js';
import {frame} from './transport.js';
import {barHeight,suiteFace} from './arcade-plan.js';
import {mallPoint,mallLocal} from './promenade-plan.js';
import {half,locate,relative} from './ring-layout.js';
import {verticalLine,liftRecess} from './stack-lift.js';
import {bridgeSites,bridgeHeight,hallDoorD,hallDoorHalf} from './upper-bridges.js';
import {stairHeight,stairLevel} from './ops-stair.js';
import {marketHeight} from './market-stair.js';
import {lookoutRise,lookoutName} from './lookout-plan.js';
import {galleryEntries,galleryName} from './gallery-layout.js';

export const aisle=83;
export const crownFloors=[
  {number:2,level:26,y:101.70,name:'Command support'},
  {number:3,level:27,y:97.20,name:'Environmental support'},
  {number:4,level:28,y:76.00,name:'Transfer landing'},
  {number:5,level:29,y:54.10,name:'Level 5 · Holosuites'},
  {number:6,level:30,y:49.60,name:'Level 6 · Offices'}
];
export const crownFloor=level=>crownFloors[level-26];
export const isMall=level=>level===29||level===30;
export const onAxis=level=>level===3||level>=26&&level<=28;
export const axisPoint=([x,z],level)=>[x,z-(isMall(level)?frame.radius:0)];
export function worldPoint(level,point){
  const [x,z]=point;
  return locate({x:0,z:0,angle:frame.angle},x,z+(onAxis(level)?0:frame.radius));
}

// The third bore must stay in the 9.4 m opening within the mounting
// annulus. Only the navigation maps change frame at the Promenade.
const shaftFront=6.40-liftRecess;
const [x,z]=worldPoint(26,[0,shaftFront]);
export const crownLine=verticalLine(0,19,'Lift C','UPPER CORE',
  {x,z,angle:frame.angle},crownFloors);
for(const stop of crownLine.stops){
  stop.x=0;stop.z=axisPoint([0,shaftFront],stop.level)[1];stop.angle=0;
}
export const crownGate=(level,d=2.4)=>axisPoint([0,6.40+d],level);
export const ringPoint=b=>mallPoint(b,aisle);
function pose(b,side){
  const [x,z]=mallPoint(b,aisle+side*half);
  return {x,z,angle:-b*rad+(side<0?Math.PI:0),y:0};
}

export const stairWells=[10,130,250].map((bearing,i)=>({
  bearing,pose:pose(bearing,-1),id:'Commercial stair '+(i+1)
}));
const set=(kind,level,side,angles,label,first=1)=>angles.map((bearing,i)=>({
  level,kind,side,bearing,pose:pose(bearing,side),id:label+' '+(i+first),
  span:{holo:6.25,office:5.05,retailStore:4.85,lounge:5.8}[kind],
  depth:{holo:14,office:10.5,retailStore:10.5,lounge:14.2}[kind]
}));
// Dramatis Personae names suite six. Numbers 2-6 sit on the floor above
// the filmed arcade. Neither its phase nor that split is specified.
export const commercialRooms=[
  ...set('holo',29,1,[340,350,0,10,20],'Holosuite',2),
  ...set('retailStore',29,-1,[31,68,95,155,187,218,274,307,333],'Upper stores'),
  ...set('retailStore',29,1,[49,82,117,146,168,205,247,282,320],'Stockroom'),
  ...set('office',30,1,[18,49,84,106,139,190,211,235,260,298,317,339],'Promenade office'),
  ...set('retailStore',30,-1,[48,76,101,171,201,226,293,319,339],'Market stores'),
  ...set('lounge',30,-1,[30,150,270],'Passenger lounge')
];

export const arcadeX=-6,arcadeHalf=1.1,arcadeRun=2.20;
export const arcadeEntry={x:arcadeX,z:Math.sqrt((aisle+half)**2-arcadeX**2)-frame.radius,y:0,angle:0};
export const arcadeGate=[arcadeX,suiteFace];
export const arcadeLane=[arcadeX,Math.sqrt(aisle**2-arcadeX**2)-frame.radius];
export const arcadeAngle=mallLocal(arcadeLane)[0];
export const hubJoin=pose(0,-1);
export function cutsFor(level){
  const slots=[
    {pose:hubJoin,side:-1,half},
    ...stairWells.map(s=>({...s,side:-1,half:1.80})),
    ...commercialRooms.filter(s=>s.level===level).map(s=>({...s,half:s.kind==='lounge'?1.51:1.68}))
  ];
  if(level===30){
    slots.push(...galleryEntries);
    slots.push({pose:arcadeEntry,side:1,half:arcadeHalf});
    for(const site of bridgeSites)slots.push({...site,side:1});
  }
  return slots.map(({pose,side,half})=>({
    x:pose.x,z:pose.z+frame.radius,side,width:half,c:Math.cos(pose.angle),s:-Math.sin(pose.angle)
  }));
}

export function staffLevel(level,point,previous){
  if(level===26||level===27||level===3)return stairLevel(level,point,previous);
  if(level===2||level===30){
    const inArcade=Math.abs(point[0]-arcadeX)<arcadeHalf;
    if(inArcade&&Math.abs(point[1]-suiteFace)<1.0)return point[1]<suiteFace?30:2;
  }
  if(level===0||level===30)for(const {hall} of bridgeSites){
    const [u,d]=relative(hall,point);
    if(Math.abs(d-hallDoorD)<hallDoorHalf&&Math.abs(u-hall.half)<.86)return u>hall.half?30:0;
  }
  if(isMall(level))for(const site of stairWells){
    const [x,z]=relative(site.pose,point);
    if(z>4.80&&z<6.86&&Math.abs(x)<1.82)return x<0?29:30;
  }
  return level;
}

export function upperDatum(level,point){
  if(onAxis(level))return stairHeight(level,point)??crownFloor(level)?.y;
  for(const site of stairWells){
    const y=marketHeight(level,relative(site.pose,point));
    if(y!==undefined)return y;
  }
  if(level===29)return crownFloor(level).y+(lookoutRise(point)??0);
  const [x,z]=point;
  if(Math.abs(x-arcadeX)<arcadeHalf+.10&&z>=suiteFace-arcadeRun&&z<=suiteFace+.01)
    return frame.deck+barHeight-.1*(suiteFace-z)/arcadeRun;
  return frame.deck+bridgeHeight(point);
}

export function crownName(level,point){
  const area=crownFloor(level);
  if(!area)return undefined;
  if(!isMall(level)){
    if(stairHeight(level,point)!==undefined)return 'Ops stairs';
    return saucerPlans[area.number]?.rooms.find(r=>inRoom(point,r.foot))?.name??area.name;
  }
  if(level===29){
    const name=lookoutName(point);
    if(name)return name;
  }
  for(const site of stairWells)if(marketHeight(level,relative(site.pose,point))!==undefined)return site.id;
  for(const site of commercialRooms)if(site.level===level){
    const [x,z]=relative(site.pose,point);
    if(z>0&&z<site.depth+.03&&Math.abs(x)<site.span)return site.id;
  }
  const [,r]=mallLocal(point);
  if(level===30&&r>aisle+half){
    const gallery=galleryName(point);
    if(gallery)return gallery;
    if(Math.abs(point[0]-arcadeX)<1.2&&point[1]<=suiteFace+.04&&point[1]>arcadeEntry.z-.16)return 'Quark’s passage';
    for(const {hall,u} of bridgeSites){
      const [x,z]=relative(hall,point);
      if(Math.abs(x-u)<2&&z>=-29&&z<4)return hall.name+' bridge';
    }
  }
  if(r<aisle-half)return r<=16?'Lift C lobby':'Structural passage';
  return area.name;
}
