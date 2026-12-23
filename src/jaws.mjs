import {primary} from './primary-plan.mjs';

const axis=17.05,half=1.20,height=2.4,shoulder=695.80;
const front=primary.jawRadius;
const point=(r,y,u)=>[Math.sqrt(r*r-u*u),y,u];
const mix=(p,q,t)=>p.map((v,i)=>v+t*(q[i]-v));
export function jawParts(pair){
  const {sign,flank,tip}=pair;
  const root=flank.vertices.slice(0,8),end=flank.vertices.slice(8);
  const seat=root.map((p,i)=>mix(p,end[i],.41));
  const inside=sign===-1?2:6;
  const [x,,u]=seat[inside],r0=Math.hypot(x,u);
  const bore=r=>Math.abs(u)+(axis-half-Math.abs(u))*(r-r0)/(front-r0);
  const bevel=end.map(([,y,z])=>{
    const side=Math.abs(z)<13.5||Math.abs(z)>21;
    const offset=side?0:.68;
    const w=Math.abs(z)<17?bore(shoulder)+offset:20.50-offset;
    return point(shoulder,height+(y-height)*(side?1.02:1),sign*w);
  });
  const contact=end.map(([,y,z])=>{
    const side=Math.abs(z)<13.5||Math.abs(z)>21;
    const w=axis+(Math.abs(z)<17?-1:1)*(half-(side?0:.48));
    return point(front,height+Math.sign(y-height)*(side?4.84:5.32),sign*w);
  });
  const band=(a,b,t)=>a.map((p,i)=>mix(p,b[i],t));
  const loops=[root,seat,band(seat,bevel,.87),bevel,band(bevel,contact,.76),contact];
  const vertices=loops.flat(),triangles=[];
  for(const k of [0,1,7,2,6,3,5,4]){
    const j=(inside+k)%8;
    for(let row=0;row<5;row++){
      const a=row*8+j,b=row*8+(j+1)%8;
      triangles.push([a,a+8,b+8],[a,b+8,b]);
    }
  }
  vertices.push([root.reduce((s,p)=>s+p[0],0)/8,1.79,sign*15.8]);
  const nose=[...contact,point(front,height,sign*axis)];
  const fan=[];
  for(let i=0;i<8;i++){
    triangles.push([48,i,(i+1)%8]);
    fan.push([8,(i+1)%8,i]);
  }
  const ribs=tip.vertices.map(([x,y,z])=>{
    const t=(x-693.51)/3.75,r=694.75+4.10*t;
    return point(r,y,sign*(bore(r)+Math.abs(z)-(12.4+t*.43)));
  });
  return {flank:{vertices,triangles},nose:{vertices:nose,triangles:fan},tip:{vertices:ribs,triangles:tip.triangles}};
}
