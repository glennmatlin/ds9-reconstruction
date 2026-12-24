import {MathUtils} from 'three';
import {branchName,trunkDepth,trunkFor} from './trunk-plan.js';
import {opsAccessDepth} from './ops-access-plan.js';
import {bypassDepth,bypassLevel} from './column-bypass-plan.js';

// Lower the visitor with distance, so reversing direction, pausing in
// a hatch or taking over a tour cannot leave the eye inside the lintel.
// The final 32 cm includes the 24 cm body radius and the frame lip.
export function crawlDepth(level,point){
  if(level===3)return opsAccessDepth(point);
  if(level===bypassLevel)return bypassDepth(point);
  const area=trunkFor(level);
  return area?trunkDepth(area,point):-Infinity;
}
export const crouchFraction=(level,point)=>MathUtils.smoothstep(crawlDepth(level,point),-1.70,-.32);
export const crawlEye=(level,point)=>MathUtils.lerp(1.64,.94,crouchFraction(level,point));
export const crawlHeight=(level,point)=>MathUtils.lerp(2.05,1.22,crouchFraction(level,point));
export function walkRate(level,point,fast){
  return MathUtils.lerp(fast?3.45:1.68,fast?1.20:.84,crouchFraction(level,point));
}
export function accessLabel(level,point){
  if(crawlDepth(level,point)<0)return;
  const area=trunkFor(level);
  if(area)return branchName(area,point)??'Access tunnel';
  return level===3?'Ops access tunnel':'Maintenance bypass';
}
