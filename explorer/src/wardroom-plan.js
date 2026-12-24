import {landing,liftPoint,wardLevel,wardDeckName} from './transport.js';

// The scan locates the five-sided curve at the end of the set. The
// approach to Lift B and the room's bearing on Level 13 remain fitted.
export const rearHalf=7.27,doorAxis=3.26,tableCenter=27.23;
export const rear=x=>25.21+Math.sqrt(49.76**2-x*x)-49.76;
export const inner=x=>23.11+Math.sqrt(47.66**2-x*x)-47.66;
export const mid=x=>(rear(x)+inner(x))*.5;
export const sill=d=>liftPoint(0,d,wardLevel,1);
export const approach=[sill(0),sill(4.92),[9.07,1.49],[9.10,2.64],[8.70,3.90],
  [7.84,4.93],[1.37,10.30],[.51,11.32],[0,12.82],[0,inner(1.42)]];
export const circuit=[
  [0,mid(0)],[doorAxis,mid(doorAxis)],[doorAxis,25.70],[5.58,25.70],
  [5.80,27.04],[5.42,28.64],[0,28.72],[-5.42,28.64],[-5.80,27.06],
  [-5.58,25.70],[-doorAxis,25.70],[-doorAxis,mid(-doorAxis)],[0,mid(0)]
];
export const wardViews=[
  {name:'Lift B',point:liftPoint(0,2.34,0,1),yaw:landing(0,1).angle,pitch:.012},
  {name:wardDeckName,point:[.26,15.8],yaw:Math.PI,pitch:.012,level:wardLevel},
  {name:'Wardroom',point:[6.28,25.70],yaw:1.938,pitch:-.092,level:wardLevel},
  {name:'Wardroom windows',point:[-.06,28.72],yaw:Math.PI,pitch:-.116,level:wardLevel}
];
export function wardPlace([x,z]){
  if(z>rear(x))return 'Wardroom';
  return wardDeckName+(z>inner(x)?' · Cross hall':' · Lift B');
}
