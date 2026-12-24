import {bypassStops,bypassRoute as lower,bypassLevel} from './column-bypass-plan.js';
import {opsAccessRoute as ops,opsAccessNiche} from './ops-access-plan.js';

function view(name,level,section,point,gaze,pitch){
  return {name,level,section,point,yaw:Math.atan2(point[0]-gaze[0],point[1]-gaze[1]),pitch};
}
export const accessStarts=[
  ...bypassStops,
  view('Bypass elbow',bypassLevel,'Lower Core',lower[3],lower[7],-.13),
  view('Ops maintenance hatch',3,'Command',ops[0],ops[2],-.28),
  view('Ops access tunnel',3,'Command',ops[5],opsAccessNiche[2],-.11),
  view('Ops return hatch',3,'Command',ops[7],ops[8],-.06),
  {name:'Promenade vault',section:'Promenade',point:[-5.02,1.62],level:0,yaw:-1.65,pitch:.60},
  {name:'Gallery ceiling',section:'Gallery',point:[-6,3.32],level:1,yaw:-1.63,pitch:.33},
];
const walk=(point,gaze,pitch=-.09)=>({point,gaze,pitch});
const look=(gaze,pitch=-.08,hold=1.1)=>({gaze,pitch,hold});

export function accessVisit(stops,fromOps){
  const start=stops.indexOf(accessStarts[fromOps?3:0]);
  const p=fromOps?ops:lower;
  const steps=fromOps?[
    look(p[2],-.29),walk(p[1],p[3],-.23),walk(p[2],p[3]),walk(p[3],p[4]),
    look(p[5],-.11,.51),walk(p[4],p[5]),walk(p[5],p[6]),
    look(opsAccessNiche[2],.08,1.4),walk(p[6],p[7]),walk(p[7],p[8]),
    look(p[8]),walk(p[8],p[9]),walk(p[9],p[10],.048),
    walk(p[10],p[11]),walk(p[11],p[12]),walk(p[12],[0,2.5]),look([0,1],-.095,1.7),
  ]:[
    look(p[2],-.26),walk(p[1],p[3],-.23),walk(p[2],p[3]),walk(p[3],p[4]),
    look(p[4]),walk(p[4],p[6]),walk(p[5],p[7],.06),walk(p[6],p[7]),
    walk(p[7],[0,4.83]),look([0,6.2],-.024,1.4),look(p[4],-.18,1.63),
  ];
  return {start,steps};
}
