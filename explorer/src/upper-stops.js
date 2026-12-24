import {locate} from './ring-layout.js';
import {saucerPlans} from './saucer.js';
import {bridgeSites} from './upper-bridges.js';
import {lookoutViews} from './lookout-plan.js';
import {fanGalleries} from './gallery-layout.js';
import {commercialRooms,crownLine,arcadeGate,arcadeLane,axisPoint,stairWells} from './upper-plan.js';

function view(name,level,point,target,pitch=-.069){
  return {name,level,point,yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),pitch,section:'Upper Core'};
}
const from=(site,name,u,v,pitch)=>view(name,site.level,locate(site.pose,...u),locate(site.pose,...v),pitch);
const landing=crownLine.stops[0];
const type=kind=>commercialRooms.filter(p=>p.kind===kind);
const holo=type('holo')[2],office=type('office')[0],stock=type('retailStore')[0];
export const lookoutStarts=lookoutViews.map(([name,p,t,pitch])=>view(name,29,p,t,pitch));
export const galleryStarts=[
  ...fanGalleries.map(({name,bays})=>view(name,30,bays[2].point(-1.01,1.37),bays[2].point(1.17,5.93),.014)),
  view('Street overlook',30,fanGalleries[0].doors[0].path[3],fanGalleries[0].doors[0].point(5.7,-8.05),-.61),
  view('Gallery arcade',30,fanGalleries[1].bays[4].point(0,2.27),fanGalleries[1].bays[3].point(0,3.65),-.039),
];
export const crownStarts=[
  view(crownLine.name,26,locate(landing,0,1.75),locate(landing,0,0),-.105),
  view('Ops stairway',3,[-6.2,2.435],[-11.3,2.435],-.279),
  ...[2,3].flatMap(n=>saucerPlans[n].views.map(v=>view(v.name,n+24,v.point,v.target,v.pitch))),
  view('Transfer landing',28,[0,8.8],[0,15],.058),
  view('Structural inspection',28,[17.13,0],[21.74,0],-.10),
  ...[29,30].map(level=>view('Level '+(level-24)+' lobby',level,axisPoint([0,8.8],level),axisPoint([0,19.8],level))),
  ...type('holo').map(site=>from(site,site.id,[0,5.42],[0,12.7],.12)),
  from(holo,'Holosuite control bay',[-2.02,1.57],[-4.15,1.72],-.12),
  from(holo,'Emitter walls',[-3.48,10.17],[3.90,11.83],.21),
  from(office,'Office reception',[0,1.57],[-3.3,1.78],-.12),
  from(office,'Administrative desk',[-1.56,7.32],[-3.74,7.19],-.16),
  from(stock,'Inventory aisle',[-2.17,7.29],[0,8.32],-.11),
  ...type('lounge').map(s=>from(s,s.id,[0,5.61],[0,12.27],-.038)),
  ...bridgeSites.map(({hall,path})=>view(hall.name+' bridge',30,path[4],path[7])),
  view('Arcade entrance',30,[arcadeGate[0],arcadeGate[1]-3.92],arcadeGate,.018),
  view('Arcade passage',30,arcadeLane,arcadeGate),
  ...stairWells.map(site=>from({...site,level:29},site.id,[-.9,-2.15],[-.9,4.78],-.334))
];
