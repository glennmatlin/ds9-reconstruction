import {landingHigh,stairApproach,stairPoint} from './spiral-plan.js';
import {stairRoute} from './ops-stair.js';
import {saucerPlans} from './saucer.js';
import {bridgeSites} from './upper-bridges.js';
import {commercialSteps,holoPath,officePath} from './upper-paths.js';
import {locate} from './ring-layout.js';
import {mallPoint} from './promenade-plan.js';
import {crownLine,crownGate,ringPoint,arcadeLane,arcadeGate,arcadeAngle,commercialRooms,stairWells} from './upper-plan.js';
import {loungePath,loungeViews} from './passenger-lounge.js';

const go=(point,gaze,pitch=-.063,pace=false)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.107,hold=1.24)=>({gaze,pitch,hold});
const at=(s,u,d)=>locate(s.pose,u,d);
function along(points,pace=false,pitch=-.061){
  return points.map((p,i)=>go(p,points[i+1],pitch,pace));
}
function lane(a,b){
  const n=Math.ceil(Math.abs(b-a)/4);
  return along(Array.from({length:n},(_,i)=>ringPoint(a+(b-a)*(i+1)/n)),true);
}
function room(site,path,views){
  const world=path.map(p=>at(site,...p));
  const steps=[];
  for(const [i,p] of world.entries()){
    steps.push(go(p,world[i+1]));
    if(views[i]){
      const [x,z,pitch]=views[i];steps.push(look(at(site,x,z),pitch));
    }
  }
  return steps;
}

function flight(index,down){
  const poses=down?commercialSteps:commercialSteps.toReversed();
  const path=poses.map(p=>at(stairWells[index],...p));
  return path.map((point,i)=>go(point,path[i+1],down?-.35:.145));
}
function projection(){
  const chamber=commercialRooms.find(p=>p.id==='Holosuite 5');
  return room(chamber,holoPath,{2:[-4.15,1.72,-.19],5:[0,12.7,.081],7:[3.9,11.83,.205],9:[-3.75,8.1,-.15]});
}
function serviceRide(i){
  const from=crownLine.stops[i],to=crownLine.stops[i+1];
  return [
    go(locate(from,0,1.75),locate(from,0,0)),
    ...(i===1?[{use:crownLine.call}]:[]),
    go(locate(from,0,-1.42),locate(from,0,-2.5)),
    {use:to.name,arrival:Math.PI},
    go(crownGate(to.level),crownGate(to.level,6.2))
  ];
}

export function commandVisit(){
  const second=saucerPlans[2],third=saucerPlans[3];
  const transfer=[[0,12.04],[0,15.65],[0,19.42],[0,15.65],[0,12.04],[0,8.80]];
  const axis=ringPoint(0);
  const steps=[
    ...along(stairRoute.slice(1,5),false,-.32),
    ...along(second.path.slice(1,3)),look(second.views[0].target,-.14),
    ...along(second.path.slice(0,2).toReversed()),
    ...along(stairRoute.slice(5),false,-.33),
    ...along(third.path.slice(1,3)),look(third.views[0].target,.051),
    ...along(third.path.slice(3),true),
    ...serviceRide(1),
    ...along(transfer.slice(0,3)),look([0,21.81],-.046),look([14.76,14.1],-.042),
    ...along(transfer.slice(3)),...serviceRide(2),
    ...along([[0,-96],[0,-70],[0,-49],axis],true),...lane(0,10),
    ...projection(),...flight(0,true),
    ...lane(10,arcadeAngle),go(arcadeLane,arcadeGate),go(arcadeGate,[-6,-12.26]),
    go([-6,-12.26],[-3.665,-12.26]),go([-3.665,-12.26],[-3.665,-9.9]),
    go([-3.665,-9.9],landingHigh(-1)),go(landingHigh(-1),stairPoint(-1,.94),-.41),
    {spiral:-1,down:true},...stairApproach(-1).toReversed().slice(1,-1).map(p=>go(p)),
    go([-2.68,-3.06],[0,-1.1])
  ];
  return {start:164,steps};
}

export function marketVisit(){
  const office=commercialRooms.find(p=>p.id==='Promenade office 1');
  const lounge=commercialRooms.find(p=>p.id==='Passenger lounge 1');
  const loungeGazes=Object.fromEntries(loungeViews.map(({point,target,pitch})=>[loungePath.indexOf(point),[...target,pitch]]));
  const bridge=bridgeSites[0],hall=bridge.hall;
  const toward=(x,z)=>locate(hall,x,z);
  const steps=[
    ...along([[.60,-16.13],[.60,-13.86],[.60,-12.26],[-6,-12.26],arcadeGate,arcadeLane]),
    ...lane(arcadeAngle,10),...flight(0,false),...projection(),...flight(0,true),
    ...lane(10,office.bearing),...room(office,officePath,{1:[-3.3,1.78,-.1],5:[-3.74,7.19,-.16],9:[3.22,7.5,-.12]}),
    ...lane(office.bearing,lounge.bearing),...room(lounge,loungePath,loungeGazes),
    ...lane(lounge.bearing,bridge.bearing),...along(bridge.path,true),
    go(toward(0,2.8),toward(0,8)),go(toward(0,3.86),toward(0,12),-.2),look(toward(0,10),-.237,1.83),
    go(toward(0,1.81),toward(0,-4.76),-.38),go(toward(0,-4.76),mallPoint(hall.bearing),-.37),
    go(mallPoint(hall.bearing),mallPoint(hall.bearing+6),-.066)
  ];
  return {start:25,steps};
}
