import {arc,locate} from './ring-layout.js';
import {serviceLines,coolerRadius} from './service-plan.js';
import {serviceStarts} from './service-stops.js';
import {columnLines,north,south} from './column-plan.js';
import {instrumentRoute} from './shaft-instruments.js';
import {machineryRoute} from './shaft-machinery.js';
import {galleryPlan} from './lower-gallery.js';
import {stops} from './walk.js';

const go=(point,gaze,pitch=-.066,pace=false)=>({point,gaze,pitch,pace});
const see=(gaze,pitch=-.08,hold=1.31)=>({gaze,pitch,hold});
const along=(points,gaze)=>points.map((p,i)=>go(p,points[i+1]??gaze,-.061,true));
const arcWalk=(a,b,r)=>{
  const length=Math.ceil(Math.abs(a-b)/6);
  return along(Array.from({length},(_,i)=>arc(a+(b-a)*(i+1)/length,r)));
};
function ride(line,i,j,call=true){
  const from=line.stops[i],to=line.stops[j];
  return [
    go(locate(from,0,1.61),locate(from,0,-.1)),
    ...(call?[{use:line.call}]:[]),
    go(locate(from,0,-1.42),locate(from,0,-2.57)),
    {use:to.name,slot:line.choices[i].indexOf(j),arrival:from.angle+Math.PI},
    go(locate(to,0,1.82),locate(to,0,4.82))
  ];
}
function room(pose,{path,views}){
  const at=p=>locate(pose,...p);
  const steps=[];
  for(const [i,p] of path.entries()){
    const next=path[i+1]??[0,-1.4];
    steps.push(go(at(p),at(next),-.09,true));
    for(const v of views)if(Math.hypot(p[0]-v.point[0],p[1]-v.point[1])<.002){
      steps.push(see(at(v.target),v.pitch));
    }
  }
  return steps;
}
function support(n,side){
  const isNorth=side==='north';
  return [go([0,0],[0,isNorth?-9:9]),...room(isNorth?north:south,isNorth?instrumentRoute(n):machineryRoute(n)),
    go([0,0])];
}

function gallery(n,j){
  const plan=galleryPlan(n),r=plan.radius;
  const item=plan.rooms[j],a=item.theta;
  const start=a<90||a>270?0:180;
  const approach=locate(item.pose,0,-2.95);
  const side=start===0?1:-1;
  return [
    ...along([12,23,r].map(x=>[x*side,0])),...arcWalk(start,a,r),
    go(approach,locate(item.pose,0,2)),...room(item.pose,item),
    go(approach),...arcWalk(a,start,r),...along([23,12,0].map(x=>[x*side,0]))
  ];
}

// Enter through the original engineering lift. Leave through the older
// circulation room, then take the utility lift back to the Core ring.
export function columnVisit(){
  const [passenger,plant]=columnLines;
  const [engine,utility]=serviceLines;
  return {start:stops.indexOf(serviceStarts[0]),steps:[
    ...ride(engine,0,1),go(arc(90,18.96),arc(60,36),.22),
    ...arcWalk(90,0,18.96),...along([[12,0],[0,0]]),
    ...support(18,'south'),...ride(passenger,0,5),
    ...support(23,'north'),...gallery(23,0),...ride(passenger,5,8,false),
    ...support(26,'south'),...gallery(26,5),
    ...ride(plant,8,14),...support(32,'north'),
    go([12,0],[18,0]),go([18.10,0],[23.12,0],.175),
    see([23.12,0],.52),...along([[12,0],[5.19,0]]),
    ...ride(plant,14,18,false),...support(36,'south'),
    ...along([[-12,0],[-18.92,0]]),see(arc(180,coolerRadius),.194),
    ...arcWalk(180,270,18.92),...ride(utility,3,0),
    go(arc(270,80),arc(290,80)),see(arc(290,80),-.04,1.92)
  ]};
}
