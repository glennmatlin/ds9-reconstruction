import {homeDirectory} from './housing-stops.js';
import {locate} from './ring-layout.js';
import {midLines,wards,clinics,lodgings,aidPosts} from './midcore-plan.js';

function view(site,name,point,target,pitch=-.065,section='Mid-Core'){
  const [x,z]=locate(site.pose,...point),[u,v]=locate(site.pose,...target);
  return {name,level:site.level,section,point:[x,z],yaw:Math.atan2(x-u,z-v),pitch};
}
const clinicViews=[
  [[-2.75,3.76],[-2.75,7.62],-.062],[[-.94,3.8],[0,6.96],.024],
  [[-2.66,4.78],[-2.66,6.76],-.16],[[0,3.48],[0,6.34],-.09],
  [[-1.95,4.31],[1.92,4.81],-.12],[[-2.43,7.52],[-2.31,8.62],.07]
];
const midAid=aidPosts[0],beltAid=aidPosts.at(-1);
export const midStarts=[
  ...midLines.map(line=>view({pose:line.stops[0],level:line.stops[0].level},line.name,[0,1.75],[0,0],-.09)),
  view(lodgings[0],'Transient suite',[.016,.91],[1.94,1.97],-.09),
  view(lodgings.at(-1),'Transient bedroom',[-.83,5.37],[1.60,5.14],-.14),
  ...wards.map(w=>view(w,w.id,[0,4.43],[0,9.16],-.1,'Medical')),
  view(wards[0],'Recovery beds',[3.72,12.17],[6.83,13.13],-.14,'Medical'),
  view(wards[1],'Ward support',[3.28,18.03],[6.25,20.37],-.065,'Medical'),
  ...clinics.map((s,i)=>view(s,s.id,...clinicViews[i],'Medical')),
  ...[midAid,beltAid].map(site=>view(site,site.id,[.56,1.87],[0,.27],-.265,'Medical'))
];
export const roomDirectory=[...homeDirectory,...lodgings.map(p=>({
  ...view(p,p.id,[0,-2.4],[0,.18],.146),kind:'transient suite'
}))];
