import {arc,locate} from './ring-layout.js';
import {lane,midFloors,wards,midLines,midAid} from './midcore-plan.js';
import {wardPath,suitePath} from './midcore-paths.js';

const go=(point,gaze,pitch=-.059,pace=false)=>({point,gaze,pitch,pace});
const watch=(gaze,pitch=-.074,hold=1.28)=>({gaze,pitch,hold});
const ring=a=>arc(a,lane);
const at=(room,x,z)=>locate(room.pose,x,z);

function wardVisit(site){
  const path=wardPath.map(p=>at(site,...p));
  const steps=[];
  for(const [i,p] of path.entries()){
    steps.push(go(p,path[i+1]));
    if(i===1)steps.push(watch(at(site,0,10)));
    if(i===3)steps.push(watch(at(site,-6.82,7.22),-.16));
    if(i===4)steps.push(watch(at(site,0,10.18),-.09));
    if(i===7)steps.push(watch(at(site,-8.8,19.57),-.167));
    if(i===10)steps.push(watch(at(site,0,3.25),-.011));
    if(i===16)steps.push(watch(at(site,7.08,13.03),-.176));
  }
  return steps;
}
function traverse(start,end){
  const n=Math.ceil(Math.abs(end-start)/5);
  return Array.from({length:n},(_,i)=>{
    const a=start+(end-start)*(i+1)/n;
    return go(ring(a),ring(a+Math.sign(end-start)*5),-.057,true);
  });
}
function suiteVisit(theta){
  const room=midFloors[2].rooms.findLast(r=>r.theta<theta&&r.side>0);
  const visit=traverse(theta,room.theta);
  const path=suitePath.map(p=>at(room,...p));
  for(const [i,p] of path.entries()){
    visit.push(go(p,path[i+1]));
    if(i===0)visit.push(watch(at(room,0,0),.34,.73));
    if(i===1)visit.push(watch(at(room,-2.31,2.15),-.246),watch(at(room,2.42,2.09),-.116));
    if(i===3)visit.push(watch(at(room,1.72,5.15),-.178));
    if(i===6)visit.push(watch(at(room,.37,8.16),-.25));
  }
  return [...visit,...traverse(room.theta,theta)];
}

export function midVisit(){
  const line=midLines[0],{theta,stops}=line;
  const gate=s=>locate(s,0,0);
  const steps=[go([80,0],ring(0),-.062,true),go(ring(0),at(wards[0],0,0)),
    ...wardVisit(wards[0]),go(ring(0)),...traverse(0,theta),
    go(locate(stops[0],0,1.75),gate(stops[0])),{use:line.call}];
  for(const [i,from] of stops.entries()){
    const to=stops[(i+1)%stops.length];
    steps.push(go(locate(from,0,-1.42),locate(from,0,-2.55)),
      {use:to.name,arrival:to.angle+Math.PI},go(ring(theta)));
    if(i===0)steps.push(...suiteVisit(theta));
    if(i===1){
      const site=midAid.find(s=>s.theta===theta&&s.level===to.level);
      steps.push(go(at(site,.47,1.81),at(site,0,0),-.25),watch(at(site,0,0),-.23));
    }
    if(i===2)steps.push(watch(ring(theta-7),-.035));
    if(i===3)steps.push(watch(ring(theta+7),-.035));
    if(i<4)steps.push(go(ring(theta),gate(to)));
  }
  steps.push(...traverse(theta,0),go([80,0],[104,0],-.079,true),go([104,0],[125,0],-.061,true));
  return {start:13,steps};
}
