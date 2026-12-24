import {bladeLocal,bladePoint,bladeStacks} from './blade-plan.js';
import {gondolaDoor,gondolaPlan,gondolaRear} from './gondola-plan.js';

function passage(area){
  const plan=gondolaPlan(area);
  const seam=area.crew.station-area.crew.x;
  const path=[bladePoint(area,seam,gondolaDoor.t),...plan.path];
  return {...plan,path,seam};
}
const plans=new Map(bladeStacks.map(({decks})=>[decks[40],passage(decks[40])]));
export const controlPlan=area=>plans.get(area);
export function atControl(area,point){
  const plan=controlPlan(area);
  if(!plan)return;
  const [u]=bladeLocal(area,point);
  if(u<gondolaRear)return plan.name;
  if(u<plan.seam)return 'Gondola passage';
}

function camera(area,index){
  const {name:role,views}=controlPlan(area);
  const {point,target,pitch,name}=views[index];
  return {name:area.id+' · '+name,point,pitch,level:area.level,blade:area.tip.name,station:area.n,
    role,section:'Pylon decks',yaw:Math.atan2(point[0]-target[0],point[1]-target[1])};
}

export const controlStarts=[
  ...[...plans.keys()].map(area=>camera(area,2)),
  ...[...plans.keys()].map(area=>camera(area,3)),
  ...[...plans.keys()].map(area=>camera(area,1)),
  ...[...plans.keys()].map(area=>camera(area,0))
];
