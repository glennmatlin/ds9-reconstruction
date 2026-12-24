import {plots,innerLane} from './housing-plan.js';
import {familyViews,family} from './family-plan.js';
import {privacyPoint,privacyTarget} from './residential-windows.js';
import {windowPath,windowViews} from './window-flat.js';
import {arc,locate,ringLevel,radius} from './ring-layout.js';

const at=(pose,p)=>locate(pose,...p);
function view(pose,level,{name,point,target,pitch}){
  const [x,z]=at(pose,point),[u,v]=at(pose,target);
  return {name,level,point:[x,z],yaw:Math.atan2(x-u,z-v),pitch,section:'Habitat'};
}

export const windowHomes=['12-006','12-007'].map(n=>plots.find(p=>p.id==='Quarters '+n));
const [outer,inner]=windowHomes;
const theta=inner.court.theta;
const junction=arc(theta,innerLane+4.6);
const panelPitch=Math.atan2(privacyTarget[1]-1.64,Math.hypot(privacyTarget[0]-privacyPoint[0],privacyTarget[2]-privacyPoint[1]));
const panelView={name:'Window control',point:privacyPoint,target:[privacyTarget[0],privacyTarget[2]],pitch:panelPitch};
const hallView={name:'Habitat crossway',point:junction,level:inner.level,
  yaw:-Math.PI/2+theta*Math.PI/180,pitch:.035,section:'Habitat'};
export const homeViews=[
  ...familyViews.slice(2).map(p=>view(family,ringLevel,p)),
  view(family,ringLevel,panelView),hallView,
  ...windowHomes.flatMap(site=>windowViews(site.large).map(p=>
    view(site.pose,site.level,{...p,name:site.id.slice(-6)+' · '+p.name})))
];

const step=(point,gaze,pitch=-.061)=>({point,gaze,pitch});
function visit(site){
  const door=locate(site.pose,0,-2.4),path=windowPath(site.large);
  const aim=p=>at(site.pose,p);
  const local=path.map(aim);
  const stops=windowViews(site.large),seen=new Set();
  const route=[step(door,local[0]),{gaze:locate(site.pose,0,.1),pitch:.38,hold:.48}];
  for(const [i,point] of local.entries()){
    const focus=stops.find(s=>s.point.every((v,j)=>v===path[i][j]));
    const forward=locate(site.pose,path[i][0],15.54);
    route.push(step(point,local[i+1]??forward));
    if(focus&&!seen.has(focus)){
      route.push({gaze:aim(focus.target),pitch:focus.pitch,hold:1.12});
      seen.add(focus);
    }
    if(path[i][1]>10.5)route.push({gaze:forward,pitch:.045,hold:1.05});
  }
  const back=site.large?[aim([0,6.16]),aim([0,2.89]),local[0]]:
    [aim([.77,9.57]),aim([.77,5.24]),aim([.77,4.62]),aim([0,2.79]),local[0]];
  return [...route,...back.map((p,i)=>step(p,back[i+1]??door)),step(door)];
}
export function pairedVisit(stops){
  const a=arc(theta,radius),b=arc(theta,innerLane);
  return {start:stops.indexOf(hallView),steps:[
    step(a,arc(outer.theta,radius)),...visit(outer),step(a,b),step(b,arc(inner.theta,innerLane)),
    ...visit(inner),step(b,a),step(junction,a),{gaze:a,pitch:.035,hold:1.68}
  ]};
}
