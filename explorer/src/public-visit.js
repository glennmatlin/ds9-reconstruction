import {locate} from './ring-layout.js';
import {east,eastPath,mallPoint,publicPads,streetPath,west,westPath} from './promenade-plan.js';
import {padPath,padView} from './cafe-transporter.js';

const [cafe,second,third]=publicPads;
export const padStarts=publicPads.map(p=>({
  name:p.name,point:locate(p,...padView.point),yaw:p.angle+Math.PI,
  pitch:padView.pitch,section:'Promenade',role:'Public transporter · Level 7'
}));

const walk=(point,gaze,pace=false)=>({point,gaze,pitch:-.051,pace});
const look=(gaze,pitch=-.08,hold=1.42)=>({gaze,pitch,hold});
const through=(path,pace=false)=>path.map((p,i)=>walk(p,path[i+1],pace));

function enter(p){
  const at=(x,d)=>locate(p,x,d);
  const path=padPath.map(q=>at(...q));
  const exit=path.at(-1);
  const steps=[];
  for(const [i,point] of path.entries()){
    steps.push(walk(point,path[i+1]||exit));
    if(i===0)steps.push(look(at(0,.31),.32,.64));
    if(i===1)steps.push(look(at(...padView.target),padView.pitch,1.77));
    if(i===3)steps.push(look(at(-.9,1.92),-.78,1.12));
    if(i===4)steps.push(look(at(0,4.15),.315,.86),look(at(0,1.89),.48,1.18));
  }
  return steps;
}

export function publicVisit(){
  const steps=through([[9.61,-5.69],[9,-2.9],[11,-2.25],[14.1,-2.65],...eastPath.slice(0,3)]);
  steps.push(...enter(cafe),...through(eastPath.slice(4)));
  let bearing=east;
  for(const p of [third,second]){
    steps.push(...through(streetPath(bearing,p.bearing),true),
      look(locate(p,0,0),.133,.94),...enter(p),walk(mallPoint(p.bearing),mallPoint(p.bearing-3)));
    bearing=p.bearing;
  }
  steps.push(...through(streetPath(bearing,west),true),...through(westPath.slice(0,-1).toReversed()),
    ...through([[-14,-2.60],[-11,-2.25],[-7,0],[-4,1.8],[0,2],[4,1.8],[7,0],[9,-2.9],[9.61,-5.69],[9.78,-6.48]]),
    look([12.9,-10.43],-.11,1.48));
  return {start:11,steps};
}
