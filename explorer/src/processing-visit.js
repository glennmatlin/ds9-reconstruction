import {bladeLine,bladeStacks} from './blade-plan.js';
import {board} from './blade-visit.js';
import {controlPlan} from './control-plan.js';
import {processPlan} from './processing-plan.js';
import {locate} from './ring-layout.js';
import {stops} from './walk.js';

const go=(point,gaze,pitch=-.054,pace=false)=>({point,gaze,pitch,pace});

export function inspection(area){
  const {path,views}=controlPlan(area)??processPlan(area);
  const door=locate(area.crew.pose,area.crew.jamb,2);
  const near=locate(area.crew.pose,-3.7,1.20);
  const throat=locate(area.crew.pose,-10.6,1.20);
  const steps=[go(door,near),go(near,throat),go(throat,path[0],-.039,true)];
  const back=area.n>4?path.slice(0,-1).reverse():[];
  const trip=[...path,...back,throat,near,door];
  for(const [i,p] of trip.entries()){
    steps.push(go(p,trip[i+1]??locate(area.crew.pose,area.crew.jamb,area.crew.z),-.041,i>0));
    if(i>=path.length)continue;
    for(const {point,target,pitch} of views){
      if(Math.hypot(point[0]-p[0],point[1]-p[1])<.001)steps.push({gaze:target,pitch,hold:2.34});
    }
  }
  return steps;
}

export function controlVisit(stack=bladeStacks[0]){
  const {tip,decks}=stack;
  const crew=bladeLine(tip,'crew');
  const start=stops.findIndex(s=>s.name===tip.name);
  function ride(a,b){
    const steps=board(crew,a,b,a===0);
    const action=steps.find(step=>step.arrival!==undefined);
    action.arrival=crew.stops[a].angle+Math.PI/2;
    return steps;
  }
  const stop=crew.stops[39];
  return {start,steps:[
    go([1.56,0],[1.56,4.10]),
    ...ride(0,41),...inspection(decks[40]),...ride(41,39),
    {gaze:locate(stop,0,-2.83),pitch:.012,hold:2.25},
    ...ride(39,0),go([1.56,0],[9.7,0]),go(stops[start].point,[21,0]),
    {gaze:[25,0],pitch:-.052,hold:1.8}
  ]};
}

export function processingVisit(stack=bladeStacks[0]){
  const {tip,decks}=stack;
  const crew=bladeLine(tip,'crew');
  const start=stops.findIndex(s=>s.name===tip.name);
  return {start,steps:[
    go([1.56,0],[1.56,4.10]),
    ...board(crew,0,27),...inspection(decks[26]),
    ...board(crew,27,2,false),...inspection(decks[1]),
    ...board(crew,2,0,false),go([1.56,0],[9.7,0]),
    go(stops[start].point,[21,0]),{gaze:[25,0],pitch:-.052,hold:1.8}
  ]};
}
