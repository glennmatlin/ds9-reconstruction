import {cargoStations,cargoRoute} from './cargo-transport-plan.js';
import {arc,locate} from './ring-layout.js';
import {dockingRadius} from './ring-plan.js';
import {padBranch} from './port-layout.js';

const go=(point,gaze,pitch=-.058,pace=false)=>({point,gaze,pitch,pace});
const inspect=(gaze,pitch,hold=1.6)=>({gaze,pitch,hold});
const ring=b=>arc(360-b,dockingRadius);
function sector(a,b){
  const n=Math.ceil(Math.abs(a-b)/1.8);
  return Array.from({length:n},(_,i)=>{
    const t=a+(b-a)*(i+1)/n;
    return go(ring(t),ring(t+1.8),-.052,true);
  });
}

function enter(site,first){
  const at=point=>locate(site.pose,...point);
  const path=cargoRoute.path.map(at);
  const views=first?[2,0,1]:[0];
  const steps=[];
  for(const [i,p] of path.entries()){
    if(!i&&first)continue;
    steps.push(go(p,path[i+1],i===7?-.207:-.066));
    if(i===7)steps.push(inspect(at([-1.13,10.75]),.538,1.34));
    if(views.length){
      const {target,pitch,point}=cargoRoute.views[views[0]];
      if(Math.hypot(...point.map((x,k)=>x-cargoRoute.path[i][k]))<1e-5){
        steps.push(inspect(at(target),pitch));views.shift();
      }
    }
  }
  return steps;
}

export function transferVisit(){
  const [inward,aux]=cargoStations,port=aux.port;
  const lane=locate(port,padBranch(port),0);
  const steps=[
    ...sector(0,inward.bearing),inspect(locate(inward.pose,0,0),.285,.93),
    ...enter(inward,true),...sector(inward.bearing,aux.bearing),
    go(lane,arc(port.theta,port.end),-.071,true),inspect(locate(aux.pose,0,-aux.setback),.31,1.31),
    ...enter(aux,false),go(lane,arc(port.theta,port.end)),
    go(arc(port.theta,port.end-32),arc(port.theta,port.end),-.034,true),
    go(arc(port.theta,port.end-18),arc(port.theta,port.end),-.037,true),
    go(arc(port.theta,port.end-6.5),arc(port.theta,port.end),-.055),inspect(arc(port.theta,port.end),-.063)
  ];
  return {start:215,steps};
}
