import {floorOf,hallHalf} from './column-plan.js';

const [hallX,roomX,elbowZ]=[8.25,6.10,3.53];
const half=.65;
const approach=1.70;
export const bypassLevel=floorOf(24).level;
export const bypassLength=3.83;
export const bypassWidth=1.30;
export const bypassClear=1.40;
export const bypassPocket=1.43;
export const bypassHatches=[
  {name:'Cross hall maintenance hatch',x:hallX,y:0,z:hallHalf,angle:0},
  {name:'Air chemistry maintenance hatch',x:roomX,y:0,z:elbowZ,angle:Math.PI/2},
];

// Clockwise plan viewed from above. The two missing extruded faces are
// the two hatch thresholds, shared with the existing standing decks.
export const bypassOutline=[
  [hallX-half,hallHalf],[hallX+half,hallHalf],[hallX+half,elbowZ+half],
  [roomX,elbowZ+half],[roomX,elbowZ-half],[hallX-half,elbowZ-half],
];

export const bypassRoute=[
  [hallX,-.65],[hallX,hallHalf-approach],[hallX,hallHalf],[hallX,elbowZ],
  [roomX,elbowZ],[roomX-approach,elbowZ],[3.54,elbowZ],[1.10,elbowZ],
];

function stop(name,point,target,pitch){
  return {name,point,level:bypassLevel,section:'Lower Core',
    yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),pitch};
}
export const bypassStops=[
  stop('Maintenance bypass',bypassRoute[0],bypassRoute[2],-.245),
  stop('Air chemistry bypass',bypassRoute.at(-1),bypassRoute[4],-.195),
];

export function bypassDepth([x,z]){
  const hallLeg=Math.abs(x-hallX)<=half&&z>=hallHalf&&z<=elbowZ+half;
  const roomLeg=x>=roomX&&x<=hallX&&Math.abs(z-elbowZ)<=half;
  if(hallLeg||roomLeg)return Math.min(z-hallHalf,x-roomX);
  const fromHall=z<hallHalf?Math.hypot(Math.max(0,Math.abs(x-hallX)-half),hallHalf-z):Infinity;
  const fromRoom=x<roomX?Math.hypot(Math.max(0,Math.abs(z-elbowZ)-half),roomX-x):Infinity;
  const near=Math.min(fromHall,fromRoom);
  return near<=approach?-near:-Infinity;
}
