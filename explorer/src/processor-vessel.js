import {BufferGeometry,CylinderGeometry,Float32BufferAttribute,TorusGeometry,Vector3} from 'three';
import {box,batch,group,put} from './parts.js';
import {face} from './promenade-parts.js';
import {processorFace,processorSection,processorSplice} from './processor-plan.js';

// The elevation key shows two swollen separators connected by a corrugated
// middle on a tilted ore line. Fits and component dimensions follow the hull.
const profile=[
  [-.43,0,'metal'],[-.43,1.39,'metal'],[.46,1.39,'metal'],[1.23,1.73,'bronze'],
  [2.14,2.54,'metal'],[3.27,3.24,'wall'],[4.50,3.49,'wall'],[5.63,3.36,'wall'],
  [6.65,2.90,'metal'],[7.53,2.25,'bronze'],[8.17,1.77,'metal'],
  [9.05,1.75,'charcoal'],[16.83,1.75,'metal'],[17.58,2.02,'bronze'],[18.34,2.71,'metal'],
  [19.30,3.31,'wall'],[20.58,3.56,'wall'],[21.73,3.49,'wall'],[22.79,3.03,'metal'],
  [23.62,2.25,'bronze'],[24.26,1.58,'metal'],[24.81,1.41,'metal'],[24.94,1.41,'metal'],
  [24.94,0,'metal'],
];
const left=processorFace.near,right=processorFace.far,tipT=1.35;
const outlet=processorFace.outer;

function surface(g,m,a,b,u,origin,n=32){
  const positions=[],index=[];
  for(const [y,r] of [a,b]){
    for(let j=0;j<n;j++){
      const theta=j*Math.PI*2/n;
      positions.push(u(y)+r*Math.cos(theta),y-origin,tipT+r*Math.sin(theta));
    }
  }
  for(let j=0;j<n;j++){
    const next=(j+1)%n;
    if(a[1]>0)index.push(j,n+next,next);
    if(b[1]>0)index.push(j,n+j,n+next);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return put(g,geo,m);
}

function band(g,m,y,r,half,relief,u,origin,n){
  const low=[y-half,r],mid=[y,r+relief],high=[y+half,r];
  surface(g,m,low,mid,u,origin,n);
  surface(g,m,mid,high,u,origin,n);
}

function conduit(g,m,a,b,r,n=10){
  const start=new Vector3(...a),end=new Vector3(...b);
  const dir=end.clone().sub(start),mid=start.clone().lerp(end,.5);
  const pipe=put(g,new CylinderGeometry(r,r,dir.length(),n),m,...mid);
  pipe.quaternion.setFromUnitVectors(new Vector3(0,1,0),dir.normalize());
  return pipe;
}

function casing(g,m,section,splice,base,origin){
  const {low,high,floors,inner:inlet,casingAtY:atY}=section;
  const levels=[low,high,splice.y-.34,splice.y+.34,...floors.flatMap(f=>[f.y,f.y+3.94])]
    .sort((a,b)=>a-b);
  function side(a,b,z,lo,hi,port){
    const u=y=>atY(y)-base;
    const poly=(x,x1)=>[[u(a)+x,a-origin],[u(a)+x1,a-origin],
      [u(b)+x1,b-origin],[u(b)+x,b-origin]];
    if(port){
      const x=splice.u-base;
      face(g,m.wall,[[u(a)+lo,a-origin],[x-.34,a-origin],[x-.34,b-origin],[u(b)+lo,b-origin]],z,.12);
      face(g,m.wall,[[x+.34,a-origin],[u(a)+hi,a-origin],[u(b)+hi,b-origin],[x+.34,b-origin]],z,.12);
    }else face(g,m.wall,poly(lo,hi),z,.12);
  }
  for(let i=1;i<levels.length;i++){
    const a=levels[i-1],b=levels[i],mid=(a+b)/2;
    const isPort=Math.abs(mid-splice.y)<.34;
    const isGallery=floors.some(f=>mid>f.y&&mid<f.y+3.94);
    side(a,b,right,inlet,outlet,isPort);
    if(isGallery){
      side(a,b,left,inlet,-13.02,false);
      side(a,b,left,-3.16,outlet,false);
    }else side(a,b,left,inlet,outlet,isPort);
    // The ends follow the hull slopes without presenting stepped voids.
    for(const x of [inlet,outlet]){
      const points=[[atY(a)-base+x,left],[atY(a)-base+x,right],
        [atY(b)-base+x,right],[atY(b)-base+x,left]];
      const geo=new BufferGeometry();
      geo.setAttribute('position',new Float32BufferAttribute(
        points.flatMap(([u,z],j)=>[u,(j<2?a:b)-origin,z]),3));
      geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
      put(g,geo,m.charcoal);
    }
  }
  for(const y of [low,high]){
    box(g,m.charcoal,atY(y)-base+(inlet+outlet)/2,y-origin,(left+right)/2,
      outlet-inlet,.11,right-left+.24);
  }
}

export function processorVessel(m,area){
  const g=group('Continuous ore separator chamber');
  const {y:origin}=area;
  const section=processorSection(area),splice=processorSplice(area);
  const {low,high,atY}=section,base=area.crew.station-area.crew.x;
  const foot=low+.50;
  const u=y=>atY(y)-base-9;
  casing(g,m,section,splice,base,origin);
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    surface(g,m[a[2]],[foot+a[0],a[1]],[foot+b[0],b[1]],u,origin);
  }
  for(let i=0;i<11;i++){
    const y=foot+9.35+i*.655;
    band(g,i===0||i===10?m.bronze:m.metal,y,1.748,.237,.362,u,origin,28);
  }
  for(const [dy,r] of [[4.51,3.473],[20.58,3.554]]){
    const y=foot+dy;
    band(g,m.charcoal,y,r,.140,.112,u,origin,32);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;
      const lug=box(g,m.bronze,u(y)+(r+.074)*Math.cos(a),y-origin,tipT+(r+.074)*Math.sin(a),.29,.43,.69);
      lug.rotation.y=-a;
    }
    for(const s of [-1,1]){
      const port=put(g,new TorusGeometry(.37,.067,6,16),m.metal,u(y),y-origin,tipT+s*r);
      port.rotation.y=s===1?0:Math.PI;
      const screen=put(g,new CylinderGeometry(.331,.331,.073,16),m.glassDark,u(y),y-origin,tipT+s*(r+.011));
      screen.rotation.x=Math.PI/2;
      box(g,m.teal,u(y),y-origin,tipT+s*(r+.058),.268,.065,.031);
    }
  }
  for(const s of [-1,1]){
    const y=splice.y-origin,x=splice.u-base,t=tipT+s*2.30;
    conduit(g,m.metal,[x,y,tipT],[x,y,t],.42,14);
    put(g,new TorusGeometry(.319,.064,6,16),m.bronze,x,y,t);
    const z=s<0?left:right;
    for(const dx of [-.40,.40])box(g,m.bronze,x+dx,y,z-.030,.116,.885,.113);
    for(const h of [-.40,.40])box(g,m.bronze,x,y+h,z-.030,.684,.115,.113);
  }
  for(const offset of [-4.82,4.34]){
    const points=[low+.02,...section.floors.map(f=>f.y+2.48),high-.05];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],t=4.88;
      conduit(g,m.metal,[u(a)+offset,a-origin,t],[u(b)+offset,b-origin,t],.255);
      const mid=(a+b)/2;
      box(g,m.bronze,u(mid)+offset,mid-origin,t,.605,.209,.623);
    }
    for(const deck of section.floors){
      const y=deck.y+2.73;
      box(g,m.charcoal,u(y)+offset,y-origin,right-.22,1.65,1.82,.43);
      box(g,m.rust,u(y)+offset,y-origin,right-.445,1.43,1.56,.075);
      for(let i=0;i<5;i++)box(g,m.metal,u(y)+offset,y-origin-.48+i*.239,right-.498,1.14,.059,.106);
      box(g,m.luminous,u(y)+offset,y-origin+.812,right-.47,1.28,.051,.124);
    }
  }
  return batch(g);
}
