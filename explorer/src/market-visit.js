import {exchangePath,exchangeView} from './exchange.js';
import {jumjaPath,jumjaView} from './jumja.js';
import {tradingFloor} from './market-rooms.js';
import {mallPoint,westPath,eastPath,streetPath,west,east} from './promenade-plan.js';
import {spawn} from './stage.js';
import {locate} from './ring-layout.js';

const walk=(point,gaze,pitch=-.065,pace=false)=>({point,gaze,pitch,pace});
const watch=(gaze,pitch=-.108,hold=1.46)=>({gaze,pitch,hold});
const through=(path,pace=false)=>path.map((point,i)=>walk(point,path[i+1],-.058,pace));

function detour(path,view){
  const {point:[x,z],yaw,pitch}=view;
  const route=through(path);
  const i=path.indexOf(view.point);
  route.splice(i+1,0,watch([x-Math.sin(yaw),z-Math.cos(yaw)],pitch,2.16));
  return route;
}

export function shopVisit(){
  const steps=through(westPath);
  let bearing=west;
  for(const {site,path,stop,aim} of tradingFloor){
    if(bearing<200&&site.bearing>200){
      steps.push(...through(streetPath(bearing,200),true),...detour(jumjaPath,jumjaView));
      bearing=200;
    }
    const approach=streetPath(bearing,site.bearing);
    const entry=locate(site,0,-2.84),sill=locate(site,0,-site.neck-.02);
    steps.push(...through(approach,true),watch(locate(site,0,-site.neck),.224,.93),
      walk(entry,sill),walk(sill,path[0]));
    for(const [i,point] of path.entries()){
      const focus=Math.hypot(point[0]-stop.point[0],point[1]-stop.point[1])<.001;
      steps.push(walk(point,path[i+1]||sill));
      if(focus)steps.push(watch(aim,stop.pitch,1.92));
    }
    steps.push(walk(sill,entry),walk(entry,mallPoint(site.bearing)),walk(mallPoint(site.bearing),mallPoint(site.bearing+3.2)));
    bearing=site.bearing;
  }
  steps.push(...through(streetPath(bearing,east),true),...through(eastPath.slice(0,-1).toReversed()),
    ...through([[14.1,-2.65],[11,-2.25],[7,0],[4,1.8]]),...detour(exchangePath,exchangeView),...through([[0,2],[-4,1.8],[-7,0],[-11,-2.25],[-14,-2.6],spawn]));
  return {start:0,steps};
}
