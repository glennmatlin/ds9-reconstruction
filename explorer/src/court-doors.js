import {arc,half} from './ring-layout.js';
import {rad} from './parts.js';

// Cut only the bank containing the threshold. A doorway may fall halfway
// across a structural bay or straddle its end. Both adjacent segments
// terminate on the same pair of radial planes.
export function jambCuts(entries,radius){
  return entries.map(({theta,side,half:width,solid})=>{
    const r=radius+side*half;
    const [x,z]=arc(theta,r),a=theta*rad;
    return {x,z,side,width,solid,c:-Math.sin(a),s:-Math.cos(a)};
  });
}
export function clearSpan(a,b,side,cuts){
  if(!cuts)return [[a,b]];
  let spans=[[0,1]];
  for(const g of cuts){
    if(g.solid||g.side!==side||g.x<Math.min(a[0],b[0])-g.width-.5||g.x>Math.max(a[0],b[0])+g.width+.5||
      g.z<Math.min(a[1],b[1])-g.width-.5||g.z>Math.max(a[1],b[1])+g.width+.5)continue;
    const along=p=>(p[0]-g.x)*g.c+(p[1]-g.z)*g.s;
    const k=along(a),d=along(b)-k;
    if(Math.abs(d)<1e-10)continue;
    const t1=(-g.width-k)/d,t2=(g.width-k)/d;
    const left=Math.min(t1,t2),right=Math.max(t1,t2);
    if(left>=1||right<=0)continue;
    spans=spans.flatMap(([l,r])=>[[l,Math.min(left,r)],[Math.max(right,l),r]])
      .filter(([l,r])=>r-l>1e-6);
  }
  const at=t=>a.map((x,i)=>x+(b[i]-x)*t);
  return spans.map(([l,r])=>[at(l),at(r)]);
}
export function underGate(a,b,cuts){
  if(!cuts)return false;
  const u=(a[0]+b[0])/2,v=(a[1]+b[1])/2;
  return cuts.some(g=>Math.abs(u-g.x)<5&&Math.abs(v-g.z)<5&&
    Math.abs((u-g.x)*g.c+(v-g.z)*g.s)<g.width+.31);
}
