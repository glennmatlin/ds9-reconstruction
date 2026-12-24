import {MathUtils} from 'three';
import {arc,axis,locate,radius,half,relative} from './ring-layout.js';
import {addresses} from './housing-plan.js';
import {dockRooms,spokeRooms} from './freight-plan.js';

// The manual fixes the section and rounded total length, not the routing.
// Keep the gallery axes on the structural centerlines. The low network
// follows the freight plan below its floor. The high circuit clears the
// paired transporter roofs with a 1:50 ramp over each main crossover.
export const trunkAxes=[0,120,240];
export const trunkHalf=.65,trunkHeight=1.40,throat=radius+half,trunkEnd=654;
export const edgeOffset=27;
export const branches=spokeRooms.filter(s=>s.spoke.theta===0&&s.sign===1).map(s=>s.x);
const ports=Array.from({length:12},(_,i)=>({
  theta:i*30,id:'Berth '+String((360-i*30)%360).padStart(3,'0')+'°',
}));
const outlets=[...ports,...dockRooms.filter(s=>s.kind==='freight').map(({id,theta})=>({id,theta}))]
  .sort((a,b)=>a.theta-b.theta);
function trunk(number,r,delta,feeds){
  const {level,y}=addresses.find(a=>a.number===number);
  return {level,number,r,y,loopY:y+delta,feeds};
}
export const trunks=[trunk(14,634.65,0,outlets),trunk(12,635,.60,[])];
export const trunkFor=level=>trunks.find(s=>s.level===level);
export const trunkDatum=(area,r)=>area.y+(area.loopY-area.y)*MathUtils.clamp((r-318)/30,0,1);
export const trunkPoint=(theta,u,t=0)=>locate(axis(theta),u,t);

const poses=trunkAxes.map(axis);
const outletAt=Array.from({length:360},(_,n)=>{
  const found=outlets.find(({theta})=>Math.abs((theta-n+540)%360-180)<.60);
  return found?axis(found.theta):null;
});
export function trunkDepth(area,point){
  const r=Math.hypot(...point);
  if(r<throat-1.71||r>trunkEnd+.01)return -Infinity;
  const reach=trunkHalf+.045;
  if(Math.abs(r-area.r)<=reach)return r-throat;
  if(r>area.r){
    // Only the underfloor passages continue beyond the outer junctions.
    if(!area.feeds.length)return -Infinity;
    const theta=Math.atan2(-point[1],point[0])*180/Math.PI;
    const feed=outletAt[(Math.round(theta)+360)%360];
    if(!feed)return -Infinity;
    const [u,t]=relative(feed,point);
    return u<=trunkEnd+.01&&Math.abs(t)<=reach?u-throat:-Infinity;
  }
  for(const pose of poses){
    const [u,t]=relative(pose,point);
    if(u<throat-1.71)continue;
    if(u>=throat){
      if(Math.abs(t)<=reach)return u-throat;
      if(area.number===14&&u>=branches[0]-reach&&u<=branches.at(-1)+reach&&
          Math.abs(t)<=edgeOffset+reach&&
          (Math.abs(t)>=edgeOffset-reach||branches.some(x=>Math.abs(u-x)<=reach)))return u-throat;
      continue;
    }
    const d=Math.hypot(u-throat,Math.max(0,Math.abs(t)-trunkHalf));
    if(d<1.70)return -d;
  }
  return -Infinity;
}

export function branchName(area,p){
  const r=Math.hypot(...p);
  if(r>=area.r-.85){
    if(r>area.r+.75){
      const feed=area.feeds.find(s=>{
        const [u,t]=relative(axis(s.theta),p);
        return u>0&&Math.abs(t)<.84;
      });
      if(feed)return feed.id+' · Underfloor';
    }
    return area.number===14?'Lower service ring':'Upper service ring';
  }
  for(const pose of poses){
    const [u,t]=relative(pose,p);
    if(u<throat-.05)continue;
    if(Math.abs(t)<.85)return 'Crossover access · '+area.number;
    if(Math.abs(t)>edgeOffset-.85)return 'Stores bypass';
    const store=spokeRooms.find(s=>s.spoke.theta===pose.theta&&s.sign===Math.sign(t)&&Math.abs(u-s.x)<.85);
    if(store)return store.id+' · Underfloor';
  }
}

export const trunkHatches=trunks.flatMap(area=>trunkAxes.map(theta=>({
  area,theta,level:area.level,point:arc(theta,throat),
})));
