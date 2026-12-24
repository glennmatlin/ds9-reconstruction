import { midpoint,suites } from './stage.js';

const ward=suites.find(suite=>suite.id==='infirmary');
export const clinicGate=[ward.outline[15],ward.outline[16]];
const door=midpoint(...clinicGate);
const plan=[
  {name:'Infirmary surgery',point:[-18.30,3.41],target:[-20.87,4.60],pitch:-.267},
  {name:'Infirmary intensive care',point:[-22.06,4.21],target:[-23.60,2.76],pitch:-.349},
  {name:'Infirmary research',point:[-25.11,3.79],target:[-26.68,2.56],pitch:-.174},
];
export const clinicStarts=plan.map(({name,point,target,pitch})=>({
  name,point,pitch,level:0,section:'Medical',
  yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),
}));
const fromExam=[[-10.78,4.30],[-14.90,4.30],[-15.31,3.53],door,[-17.58,3.41]];
const labApproach=[[-23.18,3.80],[-24.30,3.79]];
export const clinicRoute=[...fromExam,plan[0].point,[-20.66,3.39],[-21.47,3.36],[-21.76,3.56],plan[1].point,...labApproach,plan[2].point,[-26.06,3.79]];
export function clinicVisit(stops){
  const start=stops.findIndex(stop=>stop.name==='Infirmary');
  const initial=stops[start]?.point??[-10.72,3.72];
  const path=[initial,...clinicRoute,...clinicRoute.slice(0,-1).reverse(),initial];
  const steps=path.flatMap((point,i)=>{
    const view=plan.find(item=>item.point===point);
    const move={point,gaze:view?.target??path[i+1]??plan[0].target,pitch:view?.pitch??-.067};
    return view && i<clinicRoute.length+1?[move,{gaze:view.target,pitch:view.pitch,hold:1.15}]:[move];
  });
  return {start,steps};
}
