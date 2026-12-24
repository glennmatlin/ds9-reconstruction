const half=.65;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const unit=(a,b)=>{
  const x=b[0]-a[0],z=b[1]-a[1],length=Math.hypot(x,z);
  return [x/length,z/length];
};
const point=(p,u,d)=>[p[0]+u[0]*d,p[1]+u[1]*d];
const normal=([x,z])=>[-z,x];

function hatch(a,b,id){
  const tangent=unit(a,b),out=[tangent[1],-tangent[0]],center=mix(a,b,.5);
  return {id,a,b,tangent,out,center,opening:[point(center,tangent,-half),point(center,tangent,half)]};
}

// The openings share two unused starboard bulkheads beside the transporter.
// The west Ops switchback, both lifts and the office keep their own envelopes.
export const opsAccessHatches=[
  hatch([7.4,1.55],[7.5,3.32],'A'),
  hatch([7.5,3.32],[6.22,5.45],'B'),
];
const [first,last]=opsAccessHatches;
export const opsAccessCenterline=[first.center,point(first.center,first.out,1.85),
  [9.82,2.85],[10.11,3.82],[9.79,4.80],point(last.center,last.out,1.85),last.center];
export const opsAccessLength=opsAccessCenterline.slice(1).reduce((n,[x,z],i)=>
  n+Math.hypot(x-opsAccessCenterline[i][0],z-opsAccessCenterline[i][1]),0);

export const opsAccessRoute=[[4.9,1.61],[5.46,1.75],...opsAccessCenterline,
  [6.43,2.55],[6.28,2.10],[5.46,1.75],[4.9,1.61]];

function offset(side){
  const line=opsAccessCenterline;
  return line.map((p,i)=>{
    const prev=normal(unit(line[Math.max(i-1,0)],line[Math.max(i,1)]));
    const next=normal(unit(line[Math.min(i,line.length-2)],line[Math.min(i+1,line.length-1)]));
    const scale=side*half/(1+prev[0]*next[0]+prev[1]*next[1]);
    return point(p,[prev[0]+next[0],prev[1]+next[1]],scale);
  });
}
const inner=offset(1),outer=offset(-1);
const a=mix(outer[4],outer[5],.19),b=mix(outer[4],outer[5],.81);
const out=normal(unit(b,a));
export const opsAccessNiche=[a,point(a,out,.36),point(b,out,.36),b];
outer.splice(5,0,...opsAccessNiche);
export const opsAccessSides=[inner,outer];
export const opsAccessFootprint=[...inner,...outer.toReversed()];

function inside([x,z]){
  let result=false;
  const path=opsAccessFootprint;
  for(let i=0,j=path.length-1;i<path.length;j=i++){
    const [u,v]=path[i],[a,b]=path[j];
    if((v>z)!==(b>z)&&x<u+(a-u)*(z-v)/(b-v))result=!result;
  }
  return result;
}

export function opsAccessDepth(p){
  if(p[0]<4.9||p[0]>11.5||p[1]<-.5||p[1]>7.6)return -Infinity;
  let near=Infinity;
  for(const {center,tangent,out} of opsAccessHatches){
    const x=p[0]-center[0],z=p[1]-center[1];
    const u=x*tangent[0]+z*tangent[1],d=x*out[0]+z*out[1];
    near=Math.min(near,Math.hypot(d,Math.max(0,Math.abs(u)-half)));
  }
  if(inside(p))return near;
  return near<=1.70?-near:-Infinity;
}
