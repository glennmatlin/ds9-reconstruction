import {arrivalPath,arrivalLine,entry,towardCore,arrivalRun} from './arrival-plan.js';
import {spawn} from './stage.js';
import {ringLevel} from './ring-layout.js';
import {mallPoint,portals} from './promenade-plan.js';

function stop(name,point,gaze,pitch=-.059,level=0){
  return {name,point,yaw:Math.atan2(point[0]-gaze[0],point[1]-gaze[1]),pitch,level,
    section:level===3?'Command':level===0?'Promenade':undefined};
}
export const arrivalStarts=[
  stop('West airlock return',spawn,arrivalPath[0],-.044),
  stop('Arrival concourse',entry(1.83),entry(-.8),-.022),
  stop('Arrival passage',towardCore(1.81),towardCore(17),-.055,ringLevel),
  stop('Core access',towardCore(26.2),towardCore(33),-.07,ringLevel),
  ...portals.map((theta,i)=>stop('Sector gate '+(i+1),mallPoint(theta-2.25),mallPoint(theta),-.086)),
  stop('Office window',[0,9.70],[0,22],.114,3),
];
const move=(point,gaze,pitch=-.061,pace=false)=>({point,gaze,pitch,pace});
const view=(gaze,pitch=-.08,hold=.86)=>({gaze,pitch,hold});

export function arrivalVisit(){
  const [top,bottom]=arrivalLine.stops;
  const upper=entry(-1.42),lower=towardCore(-1.42);
  const toLoop=arrivalRun+2.4;
  const away=arrivalPath.slice(0,-1).toReversed();
  const steps=[
    view(arrivalPath[1],-.05,1),
    ...arrivalPath.map((point,i)=>move(point,arrivalPath[i+1]??upper)),
    view(entry(-.26),-.068),{use:arrivalLine.call},
    move(upper,entry(-2.47)),view(entry(-2.47),-.156,1.24),
    {use:bottom.name,arrival:bottom.angle+Math.PI},
    move(towardCore(2.44),towardCore(19)),
    move(towardCore(15),towardCore(toLoop),.042,true),
    move(towardCore(26),towardCore(toLoop),-.054,true),
    move(towardCore(toLoop),towardCore(toLoop,6)),
    view(towardCore(toLoop,9),-.075,1.44),view(towardCore(toLoop,-9),-.07,1.39),
    move(towardCore(22),towardCore(11),.025,true),
    move(towardCore(10),lower,-.034,true),
    move(towardCore(1.81),lower),
    move(lower,towardCore(-2.47)),view(towardCore(-2.47),-.15),
    {use:top.name,arrival:top.angle+Math.PI},
    move(entry(1.57),away[0]),...away.map((point,i)=>move(point,away[i+1]??spawn)),
    move(spawn,[-13.62,-1.87]),view([-12.72,-1.13],.036,1.57),
  ];
  return {start:0,steps};
}

export const officeWalk=[
  [0,6.92],[.45,7.31],[1.42,7.65],[2.45,8.04],[2.58,8.56],[2.38,9.12],
  [1.69,9.64],[.98,9.70],[0,9.70],[-1.55,9.70],[-1.97,9.34],[-2.02,8.82],
  [-2.08,8.38],[-1.72,7.67],[-1.22,7.06],[-.68,6.96],[0,6.92],
];

export function officeVisit(){
  const out=officeWalk.slice(1,9),back=officeWalk.slice(9);
  return [
    ...out.map((point,i)=>move(point,i<4?[.65,8.68]:[0,15],i<4?-.13:.109)),
    view([0,24],.114,2.71),
    ...back.map((point,i)=>move(point,i<3?[-1.4,8.75]:[0,6.36],-.16)),
  ];
}
