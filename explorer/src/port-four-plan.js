import {locate,relative,arc} from './ring-layout.js';
import {cargoLink} from './cargo-link-plan.js';
import {cargoFourSite,inspectionSite} from './freight-plan.js';
import {inRoom} from './stage.js';

// The plan is a partial dorsal view. Its angles increase clockwise on paper.
// arc() and the positive Y rotation run in the opposite direction.
export const portFour=cargoLink.port;
export const crossoverTheta=120;
export const atBridge=r=>arc(crossoverTheta,r);
export const atPort=(r,u=0)=>locate(portFour,r,u);
export const inBay=(x,z)=>locate(cargoFourSite.pose,x,z);
export const atInspection=d=>locate(inspectionSite.pose,0,d);
export const portPoint=p=>relative(portFour,p);

// Keep a straight run clear of the original freight inspection desks.
// Both corners fit between the back of D01 and the near wall of Bay Four.
export const exitOffset=-7.10;
export const passageHalf=1.30,exitHalf=.98,passageHeight=2.77;
// The chamber dimensions are modeled in metres. Its location in Bay Four is fitted.
export const lockHalf=1.525,lockLength=3.27,innerPlane=.10,outerPlane=innerPlane-lockLength;
export const lockPoint=(x,z)=>inBay(exitOffset+x,z);
const turn=portPoint(lockPoint(0,-7));
const threshold=portPoint(lockPoint(0,0));
const {end,z}=cargoLink.outboard;
const centers=[[end,z],[turn[0],z],turn,threshold];

function normal([x,z],[u,v]){
  const length=Math.hypot(u-x,v-z);
  return [(z-v)/length,(u-x)/length];
}
const run=[...centers.slice(0,-1),portPoint(lockPoint(0,-lockLength))];
const bearings=run.slice(1).map((b,i)=>normal(run[i],b));
// Intersect the two parallels at each elbow, so panel ends, collision
// boundaries and the finished edges of both slabs meet at the same point.
export const passageEdges=run.map(([x,z],i)=>{
  const a=bearings[Math.max(0,i-1)],b=bearings[Math.min(i,bearings.length-1)];
  const scale=1/(1+a[0]*b[0]+a[1]*b[1]);
  return offset=>[x+(a[0]+b[0])*scale*offset,z+(a[1]+b[1])*scale*offset];
});
// The concrete floor continues from the cargo passage to the inner sill.
// Turn each edge out at the outer jamb and run it into the wider chamber.
const flank=s=>[...passageEdges.map(p=>p(-s*passageHalf)),
  portPoint(lockPoint(s*lockHalf,-lockLength)),portPoint(lockPoint(s*lockHalf,0))];
export const passageOutline=[...flank(1),...flank(-1).reverse()];
export const returnPath=centers.map(p=>atPort(...p));
export function inCargoLock(point){
  const [x,z]=relative(cargoFourSite.pose,point);
  return z<=0&&z>=outerPlane&&Math.abs(x-exitOffset)<=lockHalf;
}
export function atReturn(point){
  if(point[1]>=-662||point[0]>=-13||point[0]<=-52)return false;
  const [u,d]=relative(cargoFourSite.pose,point);
  // Both mesh floors include the join. Classify its floating point
  // boundary here so the HUD stays in the gallery until the door.
  return Math.abs(u-exitOffset)<exitHalf&&Math.abs(d)<.002||
    inRoom(portPoint(point),passageOutline);
}
export const returnVolumes=centers.slice(1).map((b,i)=>{
  const a=centers[i];
  const [x,z]=atPort(...a);
  const angle=portFour.angle-Math.atan2(b[1]-a[1],b[0]-a[0]);
  const run=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const half=i===2?2.13:1.52;
  const limits=[i===0?-.08:-1.66,run+(i===2?.08:1.66),-.16,3.24,-half,half];
  return {pose:{x,z,y:0,angle},limits};
});
