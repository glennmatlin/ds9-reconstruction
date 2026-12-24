import {housingLines,pads,innerLane,floors} from './housing-plan.js';
import {outsideHomes} from './housing-stops.js';
import {arc,locate,radius} from './ring-layout.js';
import {flatPath} from './flat-fit.js';
import {padPath} from './personnel-pad.js';

const go=(point,gaze,pitch=-.064,pace=false)=>({point,gaze,pitch,pace});
const pause=(gaze,pitch=-.048,hold=1.25)=>({gaze,pitch,hold});
const at=(p,x,y)=>locate(p.pose,x,y);

function flatVisit(p){
  const path=flatPath(p.large).map(([x,z])=>at(p,x,z));
  const gate=at(p,0,-2.4),window=at(p,1.4,depthOfView);
  const beats=[go(gate,path[0]),pause(path[0],.319,.41)];
  for(const [j,point] of path.entries()){
    beats.push(go(point,path[j+1]??window));
    if(j===1){
      beats.push(pause(at(p,p.large?-4.49:-2.13,2.24),p.large?-.208:-.404));
      beats.push(pause(at(p,p.large?4.96:2.18,1.85),-.05,.84));
    }
    if(j===3&&p.large)beats.push(pause(at(p,4.37,5.95),-.37));
    if(j===6)beats.push(pause(at(p,p.large?-4.6:-1.8,8.28),-.264,.84));
  }
  beats.push(go(at(p,1.4,10.69),window,-.015),pause(window,.027,2.0));
  if(p.large)beats.push(go(path.at(-1),at(p,0,0)),go(at(p,0,2.1)));
  else beats.push(...path.slice(0,-1).toReversed().map(point=>go(point)));
  return [...beats,go(gate)];
}
const depthOfView=17;
function innerVisit(angle){
  const area=floors[4],court=area.inner[0];
  const room=area.plots.find(p=>p.court===court&&!p.large&&Math.abs(p.theta-court.theta)<1);
  const junction=arc(court.theta,radius),inside=arc(court.theta,innerLane);
  const mid=arc((angle+court.theta)*.5,radius);
  return [
    go(mid,junction,-.06,true),go(junction,inside,-.064,true),go(inside,undefined,-.064,true),
    ...flatVisit(room),go(inside,junction),go(junction,mid,-.071,true),go(mid,arc(angle),-.071,true)
  ];
}
function padVisit(){
  const site=pads[0],points=padPath.map(([x,z])=>at(site,x,z));
  return points.flatMap((p,i)=>{
    const steps=[go(p,points[i+1])];
    if(i===2)steps.push(pause(at(site,0,12.2),.072));
    if(i===6)steps.push(pause(at(site,0,6.02),.27));
    if(i===10)steps.push(pause(at(site,4.03,5.05),-.177,1.1));
    return steps;
  });
}

export function neighborhoodVisit(){
  const line=housingLines[0],{theta,stops}=line;
  const steps=[{use:line.call}];
  const visits=[
    flatVisit(outsideHomes[3]),
    innerVisit(theta),
    [pause(arc(theta+1.6),-.064,.9),pause(arc(theta-1.6),-.064,.8)],
    padVisit()
  ];
  stops.forEach((from,i)=>{
    const to=stops[(i+1)%stops.length];
    steps.push(go(locate(from,0,-1.42),locate(from,0,-2.55)),
      {use:to.name,arrival:to.angle+Math.PI},go(arc(theta)));
    if(visits[i])steps.push(...visits[i],go(arc(theta),locate(to,0,0),-.06,true));
  });
  return {start:119,steps};
}
