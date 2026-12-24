import {arc,locate} from './ring-layout.js';
import {annexRadius,annexRooms,annexStarts} from './annex-plan.js';
import {annexLines} from './annex-lifts.js';
import {processorRoute} from './processor-support.js';
import {airRoute} from './air-store.js';
import {supplyRoute} from './supply-rooms.js';
import {supplyArc} from './supply-plan.js';
import {stops} from './walk.js';

const go=(point,gaze,pitch=-.060,pace=false)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.056,hold=1.29)=>({gaze,pitch,hold});
const along=(path,pace=true)=>path.map((p,i)=>go(p,path[i+1],-.062,pace));
const loop=(a,b,r=annexRadius)=>along(supplyArc(a,b,r));
function room(id){
  const {pose,kind}=annexRooms.find(s=>s.id===id);
  const {path,views}=kind==='warehouse'?supplyRoute(kind):kind==='air'?airRoute():processorRoute(kind);
  const at=p=>locate(pose,...p);
  const steps=[look(at([0,.5]),.238,.69)];
  for(const [i,p] of path.entries()){
    steps.push(go(at(p),at(path[i+1]??[0,-2.42])));
    for(const v of views)if(Math.hypot(v.point[0]-p[0],v.point[1]-p[1])<.002)steps.push(look(at(v.target),v.pitch));
  }
  steps.push(go(at([0,-3.05])));
  return steps;
}
function ride(i){
  const {stops}=annexLines[2],from=stops[i],to=stops[(i+1)%stops.length];
  const r=to.level===33?83:annexRadius;
  return [
    go(locate(from,0,1.76),locate(from,0,.06)),...(i===1?[{use:annexLines[2].call}]:[]),
    go(locate(from,0,-1.39),locate(from,0,-2.47)),
    {use:to.name,arrival:from.angle+Math.PI},
    go(arc(270,r),locate(to,0,9.44))
  ];
}

// Follow the three different layouts without respawning. A radial aisle
// between tangential vessels leads through the centre of the warehouse pair.
export function annexVisit(){
  return {start:stops.indexOf(annexStarts[3]),steps:[
    look(arc(232,31.4),.265),go(arc(240,31),arc(240,17),.155),look(arc(225,37),.325),
    go(arc(240,19.68)),...loop(240,270,19.68),go([0,10.8],[0,-6.13]),
    go([0,-11.85],[0,-14.7],-.066,true),go([8.85,-11.85],[8.85,-9]),
    ...room('Food warehouse 6'),go([0,-11.85]),
    ...along([[0,6.66],[0,19.68]]),...loop(270,240,19.68),
    ...along([31,42,55,65.84,80].map(r=>arc(240,r))),...loop(240,270,80),
    ...ride(1),...loop(270,254),look(arc(251.3,85.82),.592),...loop(254,240),
    ...along([74,65.84].map(r=>arc(240,r)),false),look(arc(237,65.84),-.05),
    go(arc(240,annexRadius)),...loop(240,270),
    ...ride(2),...loop(270,276),...room('Optical library 3'),...loop(276,300),
    ...room('Processor control 3'),...loop(300,270),
    ...ride(3),...loop(270,282),...room('Air reserve 5'),...loop(282,270),
    ...ride(4),...loop(270,225,83),go(arc(225,76.48)),look(arc(226.7,65.7),.374,2.28)
  ]};
}
