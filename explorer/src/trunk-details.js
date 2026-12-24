import {BufferGeometry,Float32BufferAttribute} from 'three';
import {put} from './parts.js';

const halfWidth=.65,height=1.40;
const seamEnd=.052;
const wall=(side)=>(x,y,depth)=>[x,y,side*(halfWidth-depth)];
const underside=(x,z,depth)=>[x,height-depth,z];
const topside=(x,z,depth)=>[x,depth,z];

function face(buffers,material,vertices,flip){
  if(!buffers.has(material))buffers.set(material,[]);
  const xyz=buffers.get(material);
  for(let i=1;i<vertices.length-1;i++){
    xyz.push(...vertices[0],...vertices[flip?i+1:i],...vertices[flip?i:i+1]);
  }
}

function outline(x,y,w,h,clip){
  const left=x-w/2,right=x+w/2,base=y-h/2,top=y+h/2;
  if(!clip)return [[left,base],[right,base],[right,top],[left,top]];
  return [[left+clip,base],[right-clip,base],[right,base+clip],[right,top-clip],
    [right-clip,top],[left+clip,top],[left,top-clip],[left,base+clip]];
}

function mounted(buffers,material,project,flip,x,y,w,h,{depth,inset=.003,clip=0}){
  const base=outline(x,y,w,h,clip).map(p=>project(...p,-.002));
  const top=outline(x,y,w-2*inset,h-2*inset,clip&&clip-inset/2).map(p=>project(...p,depth));
  face(buffers,material,top,flip);
  // Join the raised face to the existing liner, omitting buried back faces.
  for(let i=0;i<base.length;i++){
    const j=(i+1)%base.length;
    face(buffers,material,[base[i],base[j],top[j],top[i]],flip);
  }
}

function mark(buffers,material,project,flip,x,y,w,h,depth){
  face(buffers,material,outline(x,y,w,h,0).map(p=>project(...p,depth)),flip);
}

function monitor(buffers,m,x,side,ring){
  const plane=wall(side),flip=side>0;
  mounted(buffers,m.metal,plane,flip,x,.907,.478,.239,{depth:.010,inset:.009,clip:.034});
  mark(buffers,m.glassDark,plane,flip,x,.916,.362,.143,.011);
  mark(buffers,m.bronze,plane,flip,x-.041,.925,.196,.006,.012);
  mark(buffers,ring?m.teal:m.amber,plane,flip,x-.056,.894,.155,.010,.012);
  mark(buffers,m.metal,plane,flip,x+.107,.920,.018,.055,.012);
  mark(buffers,ring?m.amber:m.teal,plane,flip,x+.149,.920,.014,.029,.012);
  mark(buffers,m.charcoal,plane,flip,x,.808,.184,.009,.011);
}

export function fitRun(g,m,length,kind,serial){
  const span=length-2*seamEnd;
  if(span<.030)return;
  const buffers=new Map(),ring=kind==='ring',primary=serial%2===0?1:-1;
  for(const side of [-1,1]){
    const plane=wall(side),flip=side>0;
    mounted(buffers,m.bronze,plane,flip,length/2,1.263,span,.036,{depth:.009});
    if(ring||side===primary){
      mounted(buffers,m.charcoal,plane,flip,length/2,.178,span,.050,{depth:.009});
      mark(buffers,m.bronze,plane,flip,length/2,.183,span-.020,.011,.010);
    }
  }

  const ribs=Math.floor(length/3.8),pitch=length/(ribs+1);
  for(let i=1;i<=ribs;i++){
    const x=i*pitch;
    for(const side of [-1,1]){
      mounted(buffers,m.metal,wall(side),side>0,x,.730,.060,.960,{depth:.007});
    }
    mounted(buffers,m.metal,underside,false,x,0,.068,1.224,{depth:.004});
    mounted(buffers,m.ink,topside,true,x,0,.035,1.180,{depth:.0024});
  }

  const monitors=Math.floor((ribs+1)/3);
  for(let i=0;i<monitors;i++){
    const bay=1+i*3+(primary===1?0:1);
    monitor(buffers,m,(bay+.50)*pitch,i%2===0?primary:-primary,ring);
  }

  for(const [material,xyz] of buffers){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geometry.computeVertexNormals();
    put(g,geometry,material);
  }
}
