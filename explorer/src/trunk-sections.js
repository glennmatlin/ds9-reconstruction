import {axis,locate} from './ring-layout.js';
import {rad} from './parts.js';
import {
  branches,edgeOffset,trunkAxes,trunkHalf as h,trunkDatum,trunkEnd,throat,
} from './trunk-plan.js';

// Each cross section carries one center and a right vector. Neighboring
// chords use the same end planes so the two liners meet on the bend.
export function crossSection(a,b,offset){
  return [a[0]+b[0]*offset,a[1]+b[1]*offset];
}
export const sideAt=(p,d)=>crossSection(p.center,p.right,d);
const section=(pose,u,t,y,cross=false)=>{
  const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  return {center:locate(pose,u,t),right:cross?[-c,s]:[s,c],y};
};
export const runLength=({a,b})=>Math.hypot(b.center[0]-a.center[0],b.center[1]-a.center[1]);
const closed=[-1,1];
function spans(area){
  const runs=[];
  const add=(kind,a,b,sides=closed,start=false,end=false)=>{
    runs.push({kind,a,b,sides,start,end});
  };
  // The radial arms share a square junction with each transverse run.
  // The two longitudinal returns stop at the end walls of the last squares.
  for(const theta of trunkAxes){
    const pose=axis(theta);
    const row=(r,t=0)=>section(pose,r,t,trunkDatum(area,r));
    if(area.number===14){
      let prev=throat;
      for(const [i,r] of branches.entries()){
        add('arm',row(prev),row(r-h));
        add('junction',row(r-h),row(r+h),[]);
        const at=t=>section(pose,r,t,area.y,true);
        add('cross',at(-edgeOffset+h),at(-h));
        add('cross',at(h),at(edgeOffset-h));
        for(const s of closed){
          const t=s*edgeOffset;
          if(i)add('edge',row(branches[i-1]+h,t),row(r-h,t));
          add('junction',row(r-h,t),row(r+h,t),[s],i===0,i===branches.length-1);
        }
        prev=r+h;
      }
      add('arm',row(prev),row(area.r-h));
    }else{
      // Rise 0.60 m over 30 m to clear the transporter roofs.
      const chain=[throat,318,348,area.r-h];
      for(let j=1;j<chain.length;j++)add('arm',row(chain[j-1]),row(chain[j]));
    }
  }
  const bearings=area.feeds.length?area.feeds.map(f=>f.theta):trunkAxes;
  for(let i=0;i<bearings.length;i++){
    const theta=bearings[i],to=bearings[i+1]??360;
    const pose=axis(theta),loop=t=>section(pose,area.r,t,area.loopY,true);
    const inward=trunkAxes.includes(theta),outward=area.feeds.length>0;
    // Going clockwise in XZ, right points to the station axis.
    add('junction',loop(-h),loop(h),closed.filter(s=>s>0?!inward:!outward));
    if(outward){
      const low=section(pose,area.r+h,0,area.loopY);
      const high=section(pose,trunkEnd,0,area.loopY);
      add('feed',low,high,closed,false,true);
    }
    const n=Math.ceil(((to-theta)*rad*area.r-2*h)/9.5);
    const spare=Math.atan(h/area.r)/rad;
    // Decreasing angular coordinate follows +t. Build backwards from
    // the higher bearing, matching the radial junction at each end.
    const ring=k=>k===0?section(axis(to%360),area.r,h,area.loopY,true):
      k===n?loop(-h):section(axis(to-spare-(to-theta-2*spare)*k/n),area.r,0,area.loopY,true);
    let prev=ring(0);
    for(let j=1;j<=n;j++){
      const next=ring(j);
      add('ring',prev,next);prev=next;
    }
  }
  return runs;
}

const cache=new WeakMap();
export function trunkSections(area){
  if(!cache.has(area))cache.set(area,spans(area));
  return cache.get(area);
}
