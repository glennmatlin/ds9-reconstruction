import {bladeLocal,bladeStacks} from './blade-plan.js';
import {processorPlan} from './processor-plan.js';
import {sortingPlan} from './sorting-plan.js';

export const processPlan=area=>sortingPlan(area)??processorPlan(area);
const plans=new Map();
for(const {decks} of bladeStacks)for(const area of decks){
  const plan=processPlan(area);
  if(plan)plans.set(area,plan);
}

export function atProcessing(area,point){
  if(!plans.has(area))return;
  const [u]=bladeLocal(area,point);
  return u<area.crew.station-area.crew.x?plans.get(area).name:undefined;
}

function camera(area,sample,name){
  const {point,target,pitch}=sample;
  return {name,point,pitch,level:area.level,blade:area.tip.name,station:area.n,
    role:plans.get(area).name,section:'Pylon decks',
    yaw:Math.atan2(point[0]-target[0],point[1]-target[1])};
}

const details=['Sorting deck discharge','Grade sample benches','Separator inspection gangway',
  'Feeder flange and instruments','Discharge housings','Chute controls',
  'Ore feed vessel','Separator vessel','Discharge vessel'];
const secondary=[...plans].flatMap(([area,plan])=>area.tip===bladeStacks[0].tip?
  plan.views.slice(1).map(view=>({area,view})):[]);
export const processingStarts=[
  ...[...plans].map(([area,plan])=>camera(area,plan.views[0],area.id+' · '+plan.name)),
  ...secondary.map(({area,view},i)=>camera(area,view,details[i])),
];
