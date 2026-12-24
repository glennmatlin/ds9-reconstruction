import {annexBay,annexMouth} from './annex-plan.js';
import {rad} from './parts.js';
import {half,deck,ringLevel,relative} from './ring-layout.js';
import {facing,floors} from './housing-plan.js';
import {verticalLine,liftRecess} from './stack-lift.js';
import {aidSites,beltAid,beltClinic,clinicCuts,supportSite} from './health-plan.js';

// Between the R54.28 pressure shell and the R77.48 inner wall of
// the transfer passage, allow for the corners of each outer suite.
export const lane=65.84,links=[0,120,240];
const inner=lane-half,outer=lane+half;
export const wardSill=51.32;

// 343 overflow residences, separate from the 683 original Habitat units
// on pp. 106-107. The horizontal transfer, engineering track, workshop
// ceiling and processor envelope determine the fitted deck elevations.
function wing(number,level,y){
  const rooms=[];
  for(let k=0;k<6;k++){
    for(const side of [1,-1]){
      const count=number===13?(side<0||k===5?5:4):6;
      for(let j=0;j<count;j++){
        const theta=60*k+8+44*(j+.5)/count;
        const pose=facing(theta,lane+side*half,side);
        rooms.push({number,level,y,theta,side,pose});
      }
    }
  }
  rooms.sort((a,b)=>a.theta-b.theta||a.side-b.side);
  for(const [i,room] of rooms.entries())room.id='Lodging '+number+'-'+(201+i);
  return {number,level,y,rooms};
}
export const midFloors=[
  wing(12,22,deck+4.5),wing(13,ringLevel,deck),wing(14,23,-10.42),
  wing(15,24,-21.10),wing(16,25,-25.60)
];
export const midFloor=level=>midFloors.find(a=>a.level===level);
export const lodgings=midFloors.flatMap(floor=>floor.rooms);
const order=[1,2,3,4,0].map(i=>midFloors[i]);
export const midLines=links.map((t,i)=>{
  const theta=t+60;
  return verticalLine(theta,16+i,'Mid-Core lift '+(i+1),'MID CORE '+(i+1),
    facing(theta,outer+liftRecess,-1),order);
});
export const wards=links.slice(0,2).map((theta,i)=>({
  id:'Recovery ward '+(i+1),theta,pose:facing(theta,wardSill,-1),number:13,level:ringLevel,y:deck
}));
export const midAid=midFloors.flatMap(area=>aidSites(area,lane,60,'Mid-Core'));
export const aidPosts=[...midAid,...floors.flatMap(beltAid)];
export const clinics=[
  ...[0,2,3].map((n,i)=>supportSite(midFloors[n],links[i],lane,i)),
  ...floors.flatMap(beltClinic)
];
export function midLinks(area){
  const same=s=>s.level===area.level;
  return [
    ...(area.level===ringLevel||area.level===25?[{theta:annexBay,side:area.level===25?1:-1,half:annexMouth}]:[]),
    ...area.rooms.map(({theta,side})=>({theta,side,half:1.28})),
    ...midLines.map(({theta})=>({theta,side:1,half:1.72})),
    ...clinicCuts(clinics.filter(s=>same(s)&&s.index<3),midAid.filter(same)),
    ...(area.level===ringLevel?[
      ...links.map(theta=>({theta,side:1,half})),
      ...wards.map(({theta})=>({theta,side:-1,half:1.94}))]:[])
  ];
}
const contains=(site,point,w,lo,hi)=>{
  const [x,z]=relative(site.pose,point);
  return Math.abs(x)<=w&&z>=lo&&z<=hi;
};
export function midLocation(level,point){
  const area=midFloor(level);
  const r=Math.hypot(...point);
  if(!area&&r<230||r>291)return;
  for(const post of aidPosts)if(post.level===level&&contains(post,point,1.68,.3,1.91))return post.id;
  for(const site of clinics)if(site.level===level&&contains(site,point,4.75,0,9.25))return site.id;
  if(!area||r>78)return;
  if(level===ringLevel){
    for(const w of wards){
      if(contains(w,point,9.4,0,21.5))return w.id;
      if(contains(w,point,1.97,wardSill-inner,0))return 'Recovery corridor '+w.id.slice(-1);
    }
    if(r>75.68)return links.some(t=>Math.abs(relative(facing(t,lane,1),point)[0])<half&&relative(facing(t,lane,1),point)[1]>0)?'Mid-Core passage':undefined;
  }
  const theta=(Math.atan2(-point[1],point[0])/rad+360)%360;
  const unit=area.rooms.find(p=>Math.abs(p.theta-theta)<4&&contains(p,point,3.10,0,8.98));
  return unit?.id??'Mid-Core Level '+area.number;
}
