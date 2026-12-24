import {spokes,atRing,locate,relative,half,ringLevel} from './ring-layout.js';
import {ventralSites} from './ventral-plan.js';
import {secondarySill} from './port-layout.js';

// The manual counts bays station-wide, but does not assign a plan or an
// address to every one. Count the 108 insulated stores within the 253.
export const freightDoor=2.10;
const standard={halfWidth:6.36,depth:22.48,height:8.32};
function branch(spoke,sign,x){
  const [u,d]=locate(spoke,x,sign*half);
  return {x:u,z:d,angle:spoke.angle+(sign===1?0:Math.PI),y:0};
}
const serial=i=>String(i+1).padStart(2,'0');
const sector=s=>String((360-s.theta)%360).padStart(3,'0')+'°';
export function holdsAt(spoke,sign){
  const side=sign<0?'A':'B';
  const run=(n,start,pitch,kind,prefix)=>Array.from({length:n},(_,i)=>{
    const x=start+i*pitch;
    return {...standard,id:prefix+' '+sector(spoke)+' '+side+serial(i),kind,x,sign,spoke,
      pose:branch(spoke,sign,x)};
  });
  return [...run(18,303,13.8,'stores','Stores'),...run(4,562,15,'pylon','Pylon hold')];
}
export const spokeRooms=spokes.filter(p=>p.primary).flatMap(s=>[-1,1].flatMap(side=>holdsAt(s,side)));
// The episode links the numbered bay and berth on foot. Fit the hall
// between D01 and D02, beyond the first row of 22.48 m stores.
const fourTheta=94.60;
export const inspectionSite={id:'Freight inspection',kind:'inspection',theta:fourTheta,
  halfWidth:4.4,depth:39.40,height:4.7,pose:atRing(fourTheta,secondarySill)};
export const cargoFourSite={id:'Cargo Bay Four',kind:'four',theta:fourTheta,
  halfWidth:11.4,depth:25.6,height:12.71,pose:atRing(fourTheta,secondarySill+inspectionSite.depth)};
const offsets=[3.3,5.9,8.5,11.1,13.1,16.9,18.9,21.5,24.1,26.7];
export const dockRooms=[...Array.from({length:12},(_,j)=>offsets.map((offset,i)=>{
  const theta=j*30+offset;
  return {...standard,kind:'freight',theta,id:'Freight '+String.fromCharCode(65+j)+serial(i),
    pose:atRing(theta,secondarySill)};
})).flat(),cargoFourSite];
export const freightRooms=[...spokeRooms,...dockRooms];

// Fit a disused processing unit to either side of the passenger crossover
// at each paired pylon root. The six addresses are a working arrangement.
export const oreX=624;
export const oreSites=spokes.filter(s=>s.primary).flatMap(spoke=>[-1,1].map(sign=>({
  id:(sign<0?'Upper':'Lower')+' '+(1+spoke.theta/120)+' ore works',
  kind:'ore',halfWidth:9.25,depth:28.40,height:12.7,spoke,sign,x:oreX,
  pose:branch(spoke,sign,oreX)
})));
export const workingRooms=[...freightRooms,...ventralSites,...oreSites,inspectionSite];
const bins=new Map();
const tile=v=>Math.floor(v/24),key=(x,z)=>x+4096*z;
for(const room of workingRooms){
  const {pose,halfWidth:w,depth:d}=room;
  const corners=[locate(pose,-w,0),locate(pose,w,0),locate(pose,w,d),locate(pose,-w,d)];
  const x=corners.map(p=>tile(p[0])),z=corners.map(p=>tile(p[1]));
  for(let i=Math.min(...x);i<=Math.max(...x);i++)for(let j=Math.min(...z);j<=Math.max(...z);j++){
    const k=key(i,j);
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push(room);
  }
}
export function freightAt(point){
  for(const room of bins.get(key(tile(point[0]),tile(point[1])))??[]){
    const [u,d]=relative(room.pose,point);
    if(Math.abs(u)<room.halfWidth&&d>=0&&d<=room.depth)return room;
  }
}
export function roomStart(room,point,target,name=room.id,pitch=-.05){
  const [x,z]=locate(room.pose,...point),[a,b]=locate(room.pose,...target);
  return {name,level:ringLevel,point:[x,z],yaw:Math.atan2(x-a,z-b),pitch};
}
