import {arc,radius} from './ring-layout.js';
import {branches,edgeOffset,throat,trunkEnd,trunkPoint,trunks} from './trunk-plan.js';
import {trunkReturn} from './trunk-map.js';

const [lower,upper]=trunks;
const [first,second]=branches;
const straight=(r,t=0)=>trunkPoint(0,r,t);
const feeder=lower.feeds.find(f=>f.id==='Freight D01');
const ringTurn=(area,theta,d)=>arc(theta+180*d/(Math.PI*area.r),area.r);
function view(name,area,point,gaze,pitch=-.12){
  return {name,level:area.level,section:'Service circuits',point,
    yaw:Math.atan2(point[0]-gaze[0],point[1]-gaze[1]),pitch};
}

export const trunkStarts=[
  view('Habitat hatch 14',lower,straight(radius),straight(throat),-.264),
  view('Lower crossover access',lower,straight(281.2),straight(first)),
  view('First hold junction',lower,straight(first,-1.45),straight(first,-12)),
  view('Stores bypass',lower,straight(first,-edgeOffset),straight(first+7,-edgeOffset)),
  view('Lower service ring',lower,straight(lower.r),ringTurn(lower,0,10)),
  view('Freight D01 underfloor',lower,arc(feeder.theta,trunkEnd-2.32),arc(feeder.theta,trunkEnd)),
  view('Port Four underfloor',lower,arc(90,lower.r+1.62),arc(90,trunkEnd)),
  view('Habitat hatch 12',upper,arc(120,radius),arc(120,throat),-.26),
  view('Upper crossover ramp',upper,arc(120,333),arc(120,355),-.056),
  view('Upper service ring',upper,arc(8.5,upper.r),ringTurn(upper,8.5,-9)),
  view('Crossover return',upper,arc(240,284.2),arc(240,throat)),
];

const move=(point,gaze,pitch=-.11,pace=true)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.12,hold=.63)=>({gaze,pitch,hold});
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// Keep the 17 s per-step obstruction alarm effective even at crawl speed.
// Short chords also limit the deviation from a circular passage to 2 cm.
function path(from,legs,after){
  const points=[];
  for(const leg of legs){
    const count=Math.max(1,Math.ceil(leg.meters/9.5));
    for(let k=1;k<=count;k++){
      const a=leg.arc;
      points.push(a?arc(a.from+(a.to-a.from)*k/count,a.radius):mix(leg.from,leg.to,k/count));
    }
  }
  let last=from;
  return points.flatMap((p,i)=>{
    const next=points[i+1]??after;
    if(distance(last,p)<.008)return [];
    const start=last;last=p;
    // Look into the run before moving out of a junction. A user can
    // interrupt at any point, including while the camera turns.
    const direction=(q,r)=>Math.atan2(q[0]-r[0],q[1]-r[1]);
    const turn=Math.cos(direction(start,p)-direction(p,next))<.71;
    const step=move(p,turn?mix(p,next,.055):next);
    return turn&&distance(p,next)>1?[step,look(next,-.094,.20)]:[step];
  });
}

export function returnVisit(visitor){
  const route=trunkReturn(visitor.floor,visitor.point);
  if(!route)return {start:null,steps:[]};
  const {theta}=route.hatch,exit=arc(theta,radius),wall=arc(theta,radius-2.39);
  const ahead=route.legs.find(leg=>leg.kind!=='approach');
  const target=ahead?.arc?ringTurn(route.hatch.area,ahead.arc.from,Math.sign(ahead.arc.to-ahead.arc.from)*6):ahead?.to;
  const steps=[
    look(target??exit,-.10,.27),...path(visitor.point,route.legs,exit),
    move(exit,wall,-.09,false),look(arc(theta-2,radius),-.03,1.1),
  ];
  return {start:null,steps};
}

export function trunkVisit(stops){
  const start=stops.indexOf(trunkStarts[0]);
  const a=straight(first,-edgeOffset),b=straight(second,-edgeOffset);
  const route=[straight(279),straight(first),a,b,straight(second),straight(first),straight(279)];
  const legs=route.slice(1).map((to,i)=>({from:route[i],to,meters:distance(route[i],to)}));
  return {start,steps:[
    look(straight(throat),-.29,1.20),move(straight(throat),straight(278),-.18,false),
    move(route[0],route[1]),...path(route[0],legs,straight(throat)),
    move(straight(throat),straight(radius)),move(straight(radius),straight(270),-.10,false),
    look(straight(radius,7),-.024,1.42),
  ]};
}
