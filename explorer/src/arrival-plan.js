import {airlock,inRoom,midpoint} from './stage.js';
import {frame} from './transport.js';
import {atRing,deck,locate,relative,ringLevel} from './ring-layout.js';
import {verticalLine,liftRecess} from './stack-lift.js';

// The Stage 17 scan stops at the airlock wall. This return bends between
// the school passage and clinic, keeping the shaft clear of both rooms.
const theta=310.8,radius=111.4;
const pose=atRing(theta,radius);
pose.angle-=Math.PI;
export const arrivalFloors=[
  {level:0,number:7,y:frame.deck},
  {level:ringLevel,number:13,y:deck},
];
export const arrivalCut={theta,side:1,half:1.72};
export const arrivalLine=verticalLine(theta,43,'Arrival lift','ARRIVALS',pose,arrivalFloors);
const [upper,lower]=arrivalLine.stops;
upper.name='Promenade';lower.name='Core circuit';
const [x,z]=relative({x:0,z:0,angle:frame.angle},[pose.x,pose.z]);
Object.assign(upper,{x,z:z-frame.radius,angle:pose.angle-frame.angle});
export const width=arrivalCut.half;
export const start=liftRecess-.024;
export const vestibule=[
  airlock[2],[-20.85,1.45],[-22.65,.46],
  locate(upper,-width,start),locate(upper,width,start),
  locate(upper,width,3.05),[-25.85,-7.45],[-24.03,-7.04],[-21.16,-3.46],
  [-19.72,-1.56],airlock[3],
];
export const lockCenter=midpoint(airlock[2],airlock[3]);
export const towardCore=(distance,u=0)=>locate(lower,u,distance);
export const entry=(distance,u=0)=>locate(upper,u,distance);
export const arrivalRun=radius-82.4;
export const arrivalPath=[lockCenter,[-18.8,.01],[-21.13,-.56],[-22.33,-2.75],[-23.32,-4.54],entry(1.57)];
export function arrivalLocation(level,p){
  if(level!==0&&level!==ringLevel)return;
  const [a,b]=relative(level===0?upper:lower,p);
  if(Math.abs(a)<1.24&&b<start&&b>=-2.65)return 'Arrival lift';
  if(level===0&&inRoom(p,vestibule))return 'Arrival concourse';
  if(level===ringLevel&&Math.abs(a)<width&&b>0&&b<arrivalRun)return 'Arrival passage';
}
