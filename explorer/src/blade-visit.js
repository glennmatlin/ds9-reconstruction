import {bladeLine,bladePoint,bladeStacks} from './blade-plan.js';
import {bladeCrewRoute} from './blade-crew.js';
import {bladeCargoRoute} from './blade-cargo.js';
import {locate} from './ring-layout.js';
import {stops} from './walk.js';

const go=(point,gaze,pitch=-.055,pace=false)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.065,hold=1.55)=>({gaze,pitch,hold});
const aisle=room=>room.kind==='crew'?2:-1.4;
const door=room=>locate(room.pose,room.jamb,aisle(room));

function equipment(room){
  const {path,views}=(room.kind==='crew'?bladeCrewRoute:bladeCargoRoute)(room.role);
  const point=p=>locate(room.pose,...p);
  const steps=[];
  for(const [i,p] of path.entries()){
    const next=path[i+1];
    steps.push(go(point(p),point(next??[room.jamb,room.z*room.direction]),-.09,i>0&&i<path.length-1));
    for(const v of views)if(Math.hypot(v.point[0]-p[0],v.point[1]-p[1])<.005){
      steps.push(look(point(v.target),v.pitch));
    }
  }
  return steps;
}

export function crossBlade(area,kind){
  const a=area[kind],b=kind==='crew'?area.cargo:area.crew;
  const gate=room=>bladePoint(area,area.bridge,room.center+aisle(room));
  return [go(gate(a),gate(b)),go(bladePoint(area,area.bridge,0),gate(b),-.036,true),
    go(gate(b),door(b),-.051,true),go(door(b),locate(b.pose,b.jamb,b.z*b.direction))];
}

export function board(line,i,n,call=true){
  const from=line.stops[i],to=line.stops[n];
  const landing=locate(from,0,1.56);
  return [
    go(landing,locate(from,0,-.14)),...(call?[{use:line.call,shaft:true}]:[]),
    go(locate(from,0,-1.42),locate(from,0,-2.63)),
    ...(i===0?[look(locate(from,0,-2.55),-.12,2.36)]:[]),
    {use:to.name,arrival:from.angle+Math.PI,slot:line.choices[i].indexOf(n),shaft:true},
    go(locate(to,0,1.56),locate(to,0,7.31))
  ];
}

// A continuous inspection. The second car waits where it last unloaded.
// Call it across the intervening levels before boarding on the return.
export function bladeVisit(stack=bladeStacks[0]){
  const {tip,decks}=stack;
  const crew=bladeLine(tip,'crew'),cargo=bladeLine(tip,'cargo');
  const at=n=>decks[n-1];
  const start=stops.findIndex(s=>s.name===tip.name);
  return {start,steps:[
    look([12.8,0],-.025,1.2),go([1.56,0],[1.56,4.10]),
    ...board(crew,0,41),...equipment(at(41).crew),
    ...crossBlade(at(41),'crew'),...equipment(at(41).cargo),
    ...board(cargo,41,18),...equipment(at(18).cargo),
    ...crossBlade(at(18),'cargo'),...equipment(at(18).crew),
    ...board(crew,18,4),...equipment(at(4).crew),
    ...crossBlade(at(4),'crew'),...equipment(at(4).cargo),
    ...board(cargo,4,2),...equipment(at(2).cargo),
    ...crossBlade(at(2),'cargo'),...equipment(at(2).crew),
    ...board(crew,2,0),go([1.56,0],[9.7,0]),go(stops[start].point,[21,0]),look([25,0],-.04,2.2)
  ]};
}
