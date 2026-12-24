import {midpoint,templeFace} from './stage.js';
import {replimatBank,replimatRoutes,replimatTables} from './replimat-plan.js';
import {servingFace,staffPath} from './bar-plan.js';

const [a,b]=templeFace;
export const templeCenter=midpoint(a,b);
const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
export function templeAxis(t){
  return [templeCenter[0]+Math.sin(angle)*t,templeCenter[1]+Math.cos(angle)*t];
}

function look(name,point,target,pitch){
  return {name,point,pitch,level:0,yaw:Math.atan2(point[0]-target[0],point[1]-target[1])};
}

export const templeStreet=look('Temple entrance',templeAxis(-3.54),templeCenter,-.102);
export const diningEntrance=look('Replimat',[9.78,-6.48],[13.68,-8.22],-.141);
export const publicViews=[
  look('Five-sided counter',[.084,-3.13],servingFace,-.096),
  look('Bar service aisle',staffPath[3],[-1.57,-3.89],-.188),
  look('Drinks dispenser',staffPath[7],servingFace,-.065),
  look('Temple threshold',templeAxis(.62),templeAxis(-3.35),-.176),
  look('Replimat tables',[10.35,-6.90],[13.68,-8.22],-.15),
  look('Replimat alcove',replimatRoutes.replicators[4],replimatBank.point,-.152),
  look('Dining circle',replimatRoutes.dining.at(-3),replimatTables[0].point,-.322)
];
