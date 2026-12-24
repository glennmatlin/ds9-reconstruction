import {suites,midpoint,inRoom} from './stage.js';

// Keep the office on the Stage 17 trace and pass behind the Ring lift,
// on the side opposite the transporter pad.
const office=suites[1].outline;
export const officeStart=office[2],officeEnd=office[4],officeReturn=office[5];
export const innerDoor=midpoint(officeStart,officeEnd);
export const holdingCenter=[28,-3.2];
export const chamberX=holdingCenter[0]-3.8;
export const holdingMouth=[-1.03,1.03].map(d=>[chamberX,holdingCenter[1]+d]);
export const passage=[
  officeStart,[15.15,.02],[16.80,1.46],[17.19,1.86],[18.945,3.463],[21.58,3.30],
  [21.58,.78],[21.83,-.86],[22.04,-2.15],[23.22,-4.78],[chamberX,-4.78],
  ...holdingMouth,[chamberX,-1.59],[24.02,.55],[24.00,3.81],[22.67,5.23],
  [19.05,5.44],[17.41,4.96],officeReturn,officeEnd,office[3]
];
export const deskGaze=[23.06,.48];
export const deskStop=9;
export const postRoute=[
  [13.50,2.70],[14.52,2.52],innerDoor,[16.24,1.65],[17.35,2.65],
  [18.68,3.90],[19.86,4.46],[22.18,4.46],[22.55,2.85],[22.35,1.84],
  [22.30,.40],[22.58,-1.35],[23.36,-2.88],[23.65,-3.2],[24.92,-3.2],[26.78,-3.2]
];
export function securityLocation(point){
  const [x,z]=point;
  if(x>=chamberX&&x<=holdingCenter[0]+3.8&&Math.abs(z-holdingCenter[1])<=3.86)return 'Holding area';
  if(inRoom(point,passage))return x>=21.6&&z<2.8?'Control desk':'Security corridor';
  return '';
}
