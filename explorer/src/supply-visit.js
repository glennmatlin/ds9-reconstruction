import {locate,arc} from './ring-layout.js';
import {supplyArc,supplyStarts,supplyRooms,distributionRadius} from './supply-plan.js';
import {supplyLines} from './supply-lifts.js';
import {supplyRoute} from './supply-rooms.js';
import {stops} from './walk.js';

const go=(point,gaze,pitch=-.055,pace=false)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.04,hold=1.23)=>({gaze,pitch,hold});
const along=(points,pace=true)=>points.map((point,i)=>go(point,points[i+1],-.042,pace));
const loop=(a,b)=>along(supplyArc(a,b));

function passing(id){
  const site=supplyRooms.find(s=>s.id===id);
  const {path,views}=supplyRoute(site.kind);
  const at=point=>locate(site.pose,...point);
  const steps=[look(at([0,1]),.292,.74)];
  for(const [i,point] of path.entries()){
    steps.push(go(at(point),at(path[i+1]??[0,-2.4])));
    for(const view of views)if(point===view.point)steps.push(look(at(view.target),view.pitch));
  }
  steps.push(go(arc(site.theta,distributionRadius)));
  return steps;
}

function water(){
  const at=(b,r)=>arc(b,r);
  return [
    ...loop(330,315),go(at(315,76.32)),look(at(316.7,69.56),.406),
    ...along(supplyArc(315,310,76.32),false),
    go(at(310,68.33),at(310,57.8),.17),look(at(315,68.53),.415),
    go(at(310,59.17),at(312,58.94)),look(at(314,65.5),.328),
    ...along(supplyArc(310,320,59.17)),
    go(at(320,76.32),at(320,79.54),.105),
    ...along(supplyArc(320,315,76.32),false),go(at(315,distributionRadius)),...loop(315,330)
  ];
}
function provisions(){
  const point=(b,r)=>arc(b,r),med=360*32/37,feed=360*20/23;
  return [
    ...loop(330,315),go(point(315,76.03)),look(point(316,70),.284),
    ...along(supplyArc(315,med,76.03),false),
    go(point(med,63.71),point(med,54.31),.134),look(point(316,69.9),.199),
    go(point(feed,63.71),point(320,54.2),.246),
    go(point(feed,54.8),point(feed,43.15),.155),look(point(320,54),.315),
    go(point(feed,45.4)),look(point(302,50),.271),
    go(point(feed,63.71),point(feed,68.51),.089,true),
    go(point(med,63.71),point(med,79.88)),
    go(point(med,76.03)),...along(supplyArc(med,315,76.03),false),
    go(point(315,distributionRadius)),...loop(315,300),...passing('Air handlers 3'),...loop(300,330)
  ];
}

export function supplyVisit(){
  const line=supplyLines[2],landing=line.stops;
  const steps=[look(locate(landing[0],0,.017),.051),{use:line.call}];
  const visits=[
    [...loop(330,300),...passing('Mixing plant 6'),...loop(300,330)],
    [...loop(330,360),...passing('Food warehouse 1'),...loop(360,330)],
    water(),provisions()
  ];
  for(const [i,from] of landing.entries()){
    const to=landing[(i+1)%landing.length];
    steps.push(go(locate(from,0,-1.37),locate(from,0,-2.61)),
      {use:to.name,arrival:from.angle+Math.PI},
      go(locate(to,0,2.76),locate(to,0,4.88)));
    if(visits[i])steps.push(...visits[i],look(locate(to,0,0),-.022,.36));
  }
  return {start:stops.indexOf(supplyStarts[2]),steps};
}
