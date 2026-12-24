import {pierShoulder} from './stage.js';
import {eastInner,landingB,liftPoint} from './transport.js';

// The offset stair hubs keep the lower treads clear of the lift backs.
const axes=[[-5.891535269709544,-8.22666358381503],[6.637796403872753,-8.266598843930637]];
export const spiralHub=side=>axes[side>0?1:0];
export const spiralAngle=(side,t)=>Math.PI/2+side*Math.PI*(.5+2.5*t);
export const treadRadius=.90,walkRadius=.601,steps=20;
export const balconyZ=-9.25,balconyBack=-10.70;
export const barSide=side=>side<0?-7.62:8.19;
export const barCorner=side=>[barSide(side),balconyBack];
function returnWall(side){
  const shoulder=side<0?[-7.59,-6.56]:[7.82,-6.39];
  return [liftPoint(1.5*side,-2.3,0,Number(side>0)),shoulder,[barSide(side),-6.88],barCorner(side)];
}

export const backPerimeter=[...returnWall(-1),...returnWall(1).reverse()];
export const barPerimeter=[
  landingB,liftPoint(1.5,-2.3),...backPerimeter,
  liftPoint(-1.5,-2.3,0,1),eastInner,pierShoulder(1),pierShoulder(-1),
];

export function stairPoint(side,t){
  const [x,z]=spiralHub(side),a=spiralAngle(side,t);
  return [x+walkRadius*Math.cos(a),z+walkRadius*Math.sin(a)];
}
export function landingHigh(side){
  return [spiralHub(side)[0],-9.90];
}
export function landingLow(side){
  const [x,z]=spiralHub(side);
  return [x-side*1.31,z];
}

export function stairApproach(side){
  const [x,z]=landingLow(side);
  const begin=[[2.68,-3.06],[2.74,-4.52],[2.90,-5.40],[3.61,-6.20],[3.98,-6.81]];
  return [...begin.map(([x,z])=>[side*x,z]),[x,z+.592],[x,z]];
}
