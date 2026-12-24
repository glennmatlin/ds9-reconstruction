import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {galleryHeight} from './transport.js';
import {wallAt} from './rings.js';
import {locate} from './ring-layout.js';
import {halls,stepCount,stepStart,topStep} from './promenade-plan.js';
import {placard} from './promenade-parts.js';
import {hallFeatures} from './hall-features.js';
import {cutHallBridgeDoor,hallDoorD,hallDoorHalf} from './upper-bridges.js';

const height=galleryHeight;
const lamp=0xffdbaf;
const greens=[0x355947,0x699654,0x86a559].map((color,i)=>new T.MeshStandardMaterial({
  name:'Planter foliage '+(i+1),color,roughness:.85,side:T.DoubleSide
}));
const blue=new T.MeshStandardMaterial({name:'Indigo seating',color:0x27405c,roughness:.79});
const axial=(g,m,x,z1,y1,z2,y2,w,h)=>{
  const bar=box(g,m,x,(y1+y2)/2,(z1+z2)/2,w,h,Math.hypot(z2-z1,y2-y1));
  bar.rotation.x=-Math.atan2(y2-y1,z2-z1);
};
function stairs(g,m,wall,hall){
  const {half,stairs:s}=hall;
  const rise=height/stepCount,tread=(topStep-stepStart)/stepCount;
  for(let j=0;j<stepCount;j++){
    const z=stepStart+(j+.5)*tread,y=(j+1)*rise;
    box(g,m.metal,0,(y-.064)/2,z,2*s,y-.064,tread+.001);
    box(g,m.ink,0,y-.032,z-.007,2*s,.064,tread+.014);
    box(g,m.cream,0,y-.008,z-tread*.402,2*s,.021,tread*.185);
    for(const side of [-1,1])box(g,m.amber,side*(s-.267),y-.07,z-tread*.51,.166,.033,.019);
  }
  for(const q of [-1,1]){
    const x=q*s;
    wall(x,stepStart,x,topStep,.152);
    wall(x,topStep,q*half,topStep,.142);
    const w=half-s;
    for(const h of [.215,.56,1.015]){
      axial(g,h===1.015?m.brass:m.metal,x,stepStart,h,topStep,height+h,.094,.093);
      box(g,h===1.015?m.brass:m.metal,q*(s+w/2),height+h,topStep,w,.082,.087);
    }
    const n=Math.ceil(w/.97);
    for(let j=1;j<n;j++)box(g,m.bronze,q*(s+w*j/n),height+.50,topStep,.077,1.07,.076);
    for(let j=0;j<=stepCount;j+=4){
      const y=j*rise;
      box(g,m.bronze,x,.5+y*.5,stepStart+j*tread,.145,1.05+y,.141);
    }
    axial(g,m.bronze,x,stepStart,.048,topStep,height+.048,.146,.24);
    for(let j=0;j<stepCount;j++){
      const y=(j+.65)*rise;
      box(g,m.rust,x,y/2,stepStart+(j+.5)*tread,.138,y,tread+.001);
    }
    box(g,m.rust,q*(s+w/2),height/2,topStep,w,height,.16);
    box(g,m.brass,q*(s+w/2),height-.083,topStep-.079,w,.137,.085);
    const end=group('Balcony sign');end.rotation.y=Math.PI;
    end.position.set(q*(s+w/2),0,topStep-.142);g.add(end);
    const destination=hall.bearing===288?'BAY A VIEW':'RING VIEW';
    placard(end,m,q<0?hall.name.toUpperCase():destination,Math.min(w-.62,3.31),hall.bearing===288?3.082:2.613,.004,q<0?m.luminous:m.teal);
    for(let j=0;j<n;j++){
      const x=q*(s+w*(j+.5)/n);
      box(g,m.bronze,x,1.25,topStep-.086,w/n-.052,2.14,.092);
      box(g,m.charcoal,x,1.25,topStep-.139,w/n-.167,1.945,.032);
    }
  }
}
function planter(g,m,wall,x,z,k,base=0){
  const pot=group('Planted urn');g.add(pot);pot.position.set(x,base,z);
  wall(x,z,x,z,.655);
  put(pot,new T.CylinderGeometry(.527,.345,.632,12),m.bronze,0,.316,0);
  put(pot,new T.CylinderGeometry(.558,.533,.094,12),m.brass,0,.593,0);
  put(pot,new T.CylinderGeometry(.491,.484,.032,12),m.ink,0,.645,0);
  for(let i=0;i<26;i++){
    const blade=group('Leaf');blade.rotation.y=2.39996*i+k;pot.add(blade);
    const h=.44+(i%7)*.156+.08*Math.sin(i*17+k),reach=.67-h*.216;
    const path=[];
    for(let j=0;j<=5;j++){
      const t=j/5,w=.004+.07*Math.sin(Math.PI*t);
      const y=.62+h*t+.28*Math.sin(Math.PI*t),z=.04+t*t*reach;
      path.push(-w,y,z,0,y+.03,z+.015,w,y,z);
    }
    const strip=new T.BufferGeometry();
    strip.setAttribute('position',new T.Float32BufferAttribute(path,3));
    const faces=[];
    for(let j=0;j<5;j++)for(let u=0;u<2;u++){
      const i=j*3+u;faces.push(i,i+3,i+1,i+3,i+4,i+1);
    }
    strip.setIndex(faces);strip.computeVertexNormals();
    put(blade,strip,greens[i%3]);
  }
}
function bench(g,m,wall,x,z,base,width){
  const seat=group('Public seating');
  seat.position.set(x,base,z);g.add(seat);
  wall(x-width/2+.18,z,x+width/2-.18,z,.40);
  box(seat,m.ink,0,.19,0,width-.24,.37,.52);
  box(seat,m.brass,0,.357,0,width,.063,.627);
  const count=Math.round(width/.72);
  for(let j=0;j<count;j++){
    const u=width*((j+.5)/count-.5);
    box(seat,blue,u,.424,0,width/count-.023,.112,.596);
    box(seat,blue,u,.608,.268,width/count-.023,.399,.088).rotation.x=.137;
  }
  for(const q of [-1,1])box(seat,m.metal,q*(width/2-.027),.344,.012,.067,.655,.615);
}
function counter(g,m,wall,x,z,q){
  wall(x-1.69,z,x+1.69,z,.51);
  box(g,m.charcoal,x,.47,z,3.54,.94,.71);
  box(g,m.cream,x,.99,z,3.65,.133,.923);
  for(let i=-2;i<=2;i++){
    box(g,m.bronze,x+i*.676,.48,z-.358,.631,.684,.038);
    box(g,m.teal,x+i*.676,.699,z-.382,.55,.053,.022);
    const h=.161+.093*((i+2+q)%3);
    put(g,new T.CylinderGeometry(.116,.195,h,8),i%2?m.brass:m.rust,x+i*.61,1.07+h/2,z);
    put(g,new T.CylinderGeometry(.127,.127,.072,8),m.metal,x+i*.61,1.106+h,z);
  }
}
function interior(g,m,hall,wall){
  const {half:w,entry}=hall;
  box(g,m.tile,0,-.087,(entry+5.57)/2,w*2,.174,5.57-entry);
  box(g,m.deck,0,height-.118,(topStep+5.58)/2,w*2,.236,5.58-topStep);
  box(g,m.charcoal,0,6.995,(entry+5.55)/2,w*2,.15,5.55-entry);
  box(g,m.ink,0,1.68,5.42,w*2,3.36,.252);
  wall(-w,5.04,w,5.04,.186);
  for(const s of [-1,1]){
    const x=w*s;
    const side=group('Viewing hall side lining');
    if(s===1){
      wall(x,entry,x,hallDoorD-hallDoorHalf,.206);
      wall(x,hallDoorD+hallDoorHalf,x,5.58,.206);
    }else wall(x,entry,x,5.58,.206);
    box(side,m.wall,x,3.456,(entry+5.54)/2,.125,6.933,5.54-entry);
    for(const y of [1.87,5.08]){
      box(side,m.rust,x-.046*s,y,.06,.097,2.74,9.14);
      for(let j=-4;j<=4;j++){
        box(side,m.bronze,x-.108*s,y,.062+1.012*j,.096,2.54,.93);
        box(side,m.metal,x-.157*s,y,.062+1.012*j,.068,2.28,.827);
      }
    }
    for(const y of [3.44,6.62])box(side,m.brass,x-.075*s,y,.14,.177,.089,9.51);
    box(side,m.bronze,x,3.425,entry,.35,6.85,.432);
    for(let j=0;j<4;j++)box(side,m.luminous,x-.123*s,1.85+j*1.168,entry-.224,.091,.851,.046);
    const tone=hall.bearing===72?m.teal:m.amber;
    box(side,tone,x-.187*s,3.45,entry,.046,6.15,.121);
    if(s===1)cutHallBridgeDoor(side,hall);
    g.add(side);
  }
  for(const z of [-3.35,-.19,2.97]){
    box(g,m.bronze,0,6.724,z,2*w,.38,.96);
    const n=Math.floor(w*.787);
    for(let i=0;i<n;i++){
      const x=w*((2*i+1)/n-1);
      box(g,m.luminous,x,6.506,z,w*1.63/n,.055,.702);
      for(let j=-3;j<=3;j++)box(g,m.metal,x+.209*j,6.453,z,.059,.055,.86);
    }
  }
  for(let j=-Math.floor(w);j<=Math.floor(w);j++)box(g,m.ink,j,height+.005,3.46,.021,.01,3.94);
  stairs(g,m,wall,hall);
  hallFeatures(g,m,hall);
  for(const q of [-1,1]){
    if(hall.bearing===72){
      for(const [x,z] of [[3.22,.41],[5.81,.185],[5.76,-3.26]])planter(g,m,wall,q*x,z,q*x);
      bench(g,m,wall,q*4.495,-1.418,0,2.44);
      planter(g,m,wall,q*4.46,4.06,q,height);
    }else if(hall.bearing===180){
      for(const x of [4.87,9.41]){
        bench(g,m,wall,q*x,.594,0,3.18);
        bench(g,m,wall,q*x,-2.14,0,3.18);
      }
      planter(g,m,wall,q*7.24,.147,q);
      bench(g,m,wall,q*5.69,4.25,height,2.94);
    }else{
      counter(g,m,wall,q*4.842,-.021,q+1);
      bench(g,m,wall,q*4.17,4.25,height,2.41);
    }
  }
}
export function buildHalls(root,m,wall,viewWall){
  for(const hall of halls){
    const g=group(hall.name);
    interior(g,m,hall,wallAt(hall,wall));
    viewWall(g,m,hall.panes,hall.half);
    const combined=batch(g);
    combined.position.set(hall.x,0,hall.z);combined.rotation.y=hall.angle;
    root.add(combined);
  }
}
export function hallLights(){
  const lamps=[];
  for(const hall of halls){
    const hue=hall.bearing===72?0xbeffea:hall.bearing===180?0xdbe8ff:lamp;
    const count=Math.floor(hall.half/3.24);
    for(let i=-count;i<=count;i++){
      for(const z of [-2.44,3.03]){
        const [u,v]=locate(hall,i*3.39,z);
        lamps.push([u,z<0?4.35:6.13,v,hue,z<0?45:24,z<0?7.62:5.37]);
      }
    }
  }
  return lamps;
}
