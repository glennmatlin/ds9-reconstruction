import {goodsBends,deliveryPoint,deliveryStarts,receivingSites,dispatchRoom} from './delivery-plan.js';
import {deliveryLinks} from './delivery-links.js';
import {locate} from './ring-layout.js';
import {receivingRoutes} from './commercial-receiving.js';
import {tradingFloor} from './market-rooms.js';
import {mallPoint,streetPath} from './promenade-plan.js';
import {stops} from './walk.js';

const go=(point,gaze,pitch=-.06,pace=false)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.072,hold=1.73)=>({gaze,pitch,hold});
const along=(points,pace=false)=>points.map((point,i)=>go(point,points[i+1],-.06,pace));

export function deliveryArc(a,b){
  const count=Math.ceil(Math.abs(b-a)/2.25);
  return Array.from({length:count},(_,i)=>deliveryPoint(a+(b-a)*(i+1)/count));
}

export function visitRoom(site){
  const {path,views}=receivingRoutes[site.kind];
  const here=p=>locate(site.pose,...p);
  const steps=[look(here([0,.04]),.265,1.03)];
  for(const [i,p] of path.entries()){
    const next=path[i+1]??[0,-2.4];
    steps.push(go(here(p),here(next)));
    for(const {point,target,pitch} of views){
      if(p[0]===point[0]&&p[1]===point[1])steps.push(look(here(target),pitch,1.44));
    }
  }
  steps.push(go(deliveryPoint(site.bearing),deliveryPoint(site.bearing-2)));
  return steps;
}

// Trace a retail delivery. Follow the actual crossover to its first
// receiving lift, traverse the storage aisle, then enter the public shop.
export function deliveryVisit(){
  const {line,axis,corner,point,bearing}=goodsBends[2];
  const [lower,upper]=line.stops;
  const start=stops.indexOf(deliveryStarts.at(-1));
  const at=(x,d=0)=>locate(axis,x,d);
  const steps=[
    look(locate(dispatchRoom.pose,-.82,8.21),.082),
    ...along([locate(dispatchRoom.pose,0,0),at(dispatchRoom.x)]),
    ...along([284,264,244,224,204,184,164,144,124,104,94].map(x=>at(x)),true),
    look(locate(lower,0,1.67),.146),
    go(locate(lower,0,1.67),locate(lower,0,0)),{use:line.call},
    go(locate(lower,0,-1.42),locate(lower,0,-2.48)),
    {use:upper.name,arrival:lower.angle+Math.PI},
    ...along([locate(upper,0,1.79),corner,point,deliveryPoint(bearing)]),
  ];
  let previous=bearing;
  for(const room of receivingSites.filter(s=>s.number===3).toReversed()){
    steps.push(...along(deliveryArc(previous,room.bearing),true),...visitRoom(room));
    previous=room.bearing;
  }
  const link=deliveryLinks[0],gift=tradingFloor.find(f=>f.site.id==='gift');
  const exit=mallPoint(link.bearing);
  const last=gift.path.findIndex(p=>Math.hypot(p[0]-gift.stop.point[0],p[1]-gift.stop.point[1])<.001);
  steps.push(...along(deliveryArc(previous,link.bearing),true),look(locate(link.pose,0,.18),.25,.83),
    ...along([locate(link.pose,0,.42),locate(link.pose,0,link.mouth-.48),exit]),
    ...along(streetPath(link.bearing,gift.site.bearing)),look(locate(gift.site,0,-1),.21,1.04),
    ...along([locate(gift.site,0,-2.84),locate(gift.site,0,-1.06),...gift.path.slice(0,last+1)]),
    look(gift.aim,gift.stop.pitch,2.73));
  return {start,steps};
}
