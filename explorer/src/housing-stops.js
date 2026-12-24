import {locate} from './ring-layout.js';
import {windowViews} from './window-flat.js';
import {housingLines,pads,floors,plots,windowBedrooms} from './housing-plan.js';

function start(name,level,pose,point,target,pitch=-.058){
  const [x,z]=locate(pose,...point),[u,v]=locate(pose,...target);
  return {name,level,section:'Habitat',point:[x,z],yaw:Math.atan2(x-u,z-v),pitch};
}
const padViews=pads.map(p=>start(p.id,p.level,p.pose,[0,5.61],[0,11.26],.04));
export const outsideHomes=floors.map(a=>a.plots.find(p=>p.side===1&&p.large));
export const insideHomes=floors.map(a=>a.plots.find(p=>p.side===-1&&!p.large));
function innerView(p){
  const name='Inner quarters '+p.number;
  if(!windowBedrooms(p))return start(name,p.level,p.pose,[1.57,9.32],[-1.4,14.46],-.049);
  const v=windowViews(p.large).find(v=>v.name==='Work alcove');
  return start(name,p.level,p.pose,v.point,v.target,v.pitch);
}
export const housingStarts=[
  ...housingLines.map(({name,stops})=>start(name,stops[0].level,stops[0],[0,1.75],[0,0],-.085)),
  ...padViews,
  ...outsideHomes.map(p=>start('Outer quarters '+p.number,p.level,p.pose,[.44,2.04],[-3.74,2.75],-.176)),
  ...insideHomes.map(innerView),
  start('Inner gallery',floors[0].level,floors[0].inner[0].pose,[0,14.68],[0,20.08]),
  start('Habitat operator',pads[0].level,pads[0].pose,[2.42,4.57],[4.03,5.05],-.236),
  start('Bedroom',outsideHomes[1].level,outsideHomes[1].pose,[2.56,5.5],[4.32,6.9],-.237),
  start('Washroom',outsideHomes[1].level,outsideHomes[1].pose,[-2.68,8.7],[-4.69,8.93],-.236),
  start('Residential windows',outsideHomes[4].level,outsideHomes[4].pose,[.8,8.51],[.99,14],-.07)
];
export const homeDirectory=plots.map(room=>({
  ...start(room.id,room.level,room.pose,[0,-2.4],[0,.18],.146),
  role:windowBedrooms(room)?'window bedroom':'',
  kind:(room.side===1?'outer':'inner')+(room.large?' four-bay':' two-bay')
}));
