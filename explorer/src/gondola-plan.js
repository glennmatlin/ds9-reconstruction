import {bladePoint} from './blade-plan.js';
import {gondolaPortPlane} from './gondola-ports.js';

export const gondolaFront=gondolaPortPlane;
export const gondolaRear=344;
export const gondolaDoor=Object.freeze({t:-10.05,half:1.20,height:2.80});
export const gondolaFootprint=Object.freeze([
  [0,-7.85],[.76,-8.62],[5.28,-10.55],[9.20,-11.80],[19.50,-11.80],
  [19.50,10.55],[14.10,11.80],[8.50,10.95],[3.90,9.75],[.78,8.65],[0,7.85],
]);

const route=Object.freeze([
  [344,-10.05],[342.50,-10.05],[340,-8.20],[337.80,-5.20],[336.60,-2.65],
  [334.28,-1.18],[332.05,-.95],[330.65,.82],[329.18,.55],[327,0],[325.95,0],
]);

export function gondolaPlan(area){
  if(area.n!==41)return;
  const p=(u,t)=>bladePoint(area,u,t);
  const name='Docking control gondola';
  const path=route.map(([u,t])=>p(u,t));
  return {name,center:path[6],path,views:[
    {name:'Gondola entry',point:path[1],target:p(337.86,-4.70),pitch:.03},
    {name:'Control arch',point:path[4],target:p(334.20,0),pitch:.075},
    {name:'Docking controls',point:path[6],target:p(329.59,3.75),pitch:-.115},
    {name:'Docking sight slot',point:path.at(-1),target:p(gondolaFront,0),pitch:0},
  ]};
}
