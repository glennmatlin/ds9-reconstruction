import {ExtrudeGeometry,Path,Shape,Vector2} from 'three';
import {put,group,batch,box,rad} from './parts.js';
import {arc,atRing,half,locate,ringLevel} from './ring-layout.js';
import {lane,wards} from './midcore-plan.js';
import {annexLines} from './annex-lifts.js';
import {annexBay,annexMouth,inside16,outside13,outside16,annexHeights,centralStores} from './annex-plan.js';
import {place} from './express.js';
import {letters} from './fronts.js';

// Each straight return interrupts the curved wall at the exact intersection
// with a pair of parallel planes. Keep one footprint for slab, roof and walls.
function perimeter(radius,openings){
  const points=[],gaps=new Map();
  const cut=(p,label)=>{
    if(label)gaps.set(points.length-1,label);
    points.push(p);
  };
  const run=(a,b)=>{
    const n=Math.ceil((b-a)*radius*rad/2.16);
    for(let i=1;i<=n;i++)cut(arc(a+(b-a)*i/n,radius));
  };
  let start=-23;
  cut(arc(start,radius));
  for(const {theta,w,back,label} of openings){
    const delta=Math.asin(w/radius)/rad;
    run(start,theta-delta);
    const last=arc(theta+delta,radius);
    if(back){
      const pose=atRing(theta,back);
      cut(locate(pose,-w,0));
      cut(locate(pose,w,0),label);
      cut(last);
    }else cut(last,label);
    start=theta+delta;
  }
  run(start,337);
  points.pop();
  return {points,gaps};
}
export const tankOutlines=()=>{
  const gate={theta:annexBay,w:annexMouth,label:'Mid core'};
  const piercings=wards.map(({theta})=>({theta,w:9.61,back:29.692}));
  const carVoids=annexLines.map(({theta,stops})=>({
    theta,w:1.834,back:Math.hypot(stops[2].x,stops[2].z)-.36,label:'Annex lift'
  }));
  return {
    4:{outer:perimeter(outside13,[...piercings,gate])},
    25:{outer:perimeter(outside16,carVoids),inner:perimeter(inside16,[gate])}
  };
};

function plate(g,material,outer,holes,y,d){
  const curve=path=>path.map(([x,z])=>new Vector2(x,-z));
  const shape=new Shape(curve(outer));
  for(const hole of holes)shape.holes.push(new Path(curve(hole)));
  const geometry=new ExtrudeGeometry(shape,{bevelEnabled:false,depth:d,steps:1});
  put(g,geometry.rotateX(-Math.PI/2),material,0,y,0);
}
function edge(g,m,[x,z],[a,b],y,h,w){
  const l=Math.hypot(a-x,b-z);
  const part=box(g,m,(x+a)/2,y,(z+b)/2,l+.008,h,w);
  part.rotation.y=Math.atan2(z-b,a-x);
}
function casing(g,m,wall,{points,gaps},height){
  for(const [i,a] of points.entries()){
    const b=points[(i+1)%points.length];
    if(gaps.has(i)){
      const top=gaps.get(i)==='Annex lift'?3.24:3.04;
      edge(g,m.wall,a,b,(height+top)/2,height-top,.149);
      edge(g,m.bronze,a,b,top+.095,.185,.205);
      continue;
    }
    edge(g,m.wall,a,b,height/2,height,.126);
    for(const y of [.29,2.95,height-1.05])edge(g,m.bronze,a,b,y,.15,.176);
    wall(...a,...b,.162);
  }
}
function rail(g,m,radius,height,a=0,b=360){
  const span=Math.ceil(radius*(b-a)*rad/2.56);
  for(let i=0;i<span;i++){
    const p=arc(a+(b-a)*i/span,radius),q=arc(a+(b-a)*(i+1)/span,radius);
    edge(g,m.brass,p,q,.0025,.005,.081);
    edge(g,m.charcoal,p,q,height-.173,.342,.31);
    edge(g,m.luminous,p,q,height-.346,.036,.20);
  }
}
function ribs(g,m,level,h){
  const upper=level===ringLevel,r=upper?outside13:outside16;
  const start=upper?3:inside16;
  for(let i=0;i<(upper?24:32);i++){
    const theta=i*(upper?15:11.25);
    const support=group('Header');
    g.add(place(support,atRing(theta,start)));
    const limit=upper&&[0,15,105,120,135,345].includes(theta)?29.61:
      !upper&&annexLines.some(l=>l.theta===theta)?85.6:r;
    const span=limit-start;
    box(support,m.metal,0,h-.123,span/2,.243,.242,span);
    box(support,m.bronze,0,h-.274,span/2,.38,.092,span);
  }
  if(upper){
    for(const r of [3,19.63])rail(g,m,r,h);
    rail(g,m,31.16,h,19,101);rail(g,m,31.16,h,139,341);
    for(const gate of [60,annexBay]){
      const leg=place(group('Aisle markers'),atRing(gate,19.62));
      for(const s of [-1,1])box(leg,m.brass,s*.811,.002,11.84,.072,.004,23.68);
      g.add(leg);
    }
  }else for(const r of [78.40,80.57])rail(g,m,r,h);
}

export function reservoirShell(root,m,wall,level,plan){
  const g=group('Reservoir structure '+level),h=annexHeights[level];
  const {outer,inner}=plan;
  const holes=inner?[inner.points]:[];
  const omitted=level===ringLevel?centralStores.map(({pose})=>
    [[-7.587,.021],[7.587,.021],[7.587,17.587],[-7.587,17.587]].map(p=>locate(pose,...p))):[];
  plate(g,m.deck,outer.points,[...holes,...omitted],-.155,.149);
  plate(g,m.charcoal,outer.points,holes,h,.137);
  casing(g,m,wall,outer,h);
  if(inner)casing(g,m,wall,inner,h);
  ribs(g,m,level,h);
  root.add(batch(g));
}

export function tankConnection(root,m,wall,level){
  const out=level!==ringLevel;
  const lo=out?lane+half-.056:Math.sqrt(outside13**2-annexMouth**2)-.03;
  const hi=out?inside16+.04:lane-half+.05;
  const len=hi-lo,w=annexMouth;
  const g=group('Mid-Core reservoir passage');
  const p=atRing(annexBay,lo);
  box(g,m.deck,0,-.079,len/2,2*w,.152,len);
  box(g,m.charcoal,0,3.222,len/2,2*w,.146,len);
  for(const s of [-1,1]){
    const x=w*s;
    box(g,m.wall,x,1.59,len/2,.15,3.19,len);
    box(g,m.bronze,x,2.89,len/2,.32,.183,len);
    box(g,m.brass,.72*x,.002,len/2,.069,.004,len);
    wall(...locate(p,x,0),...locate(p,x,len),.191);
  }
  for(let i=.46;i<len;i+=3){
    box(g,m.metal,0,3.072,i,w*2,.175,.21);
    box(g,m.luminous,0,2.953,i,w*1.44,.071,.17);
    for(const s of [-1,1])box(g,m.metal,s*(w-.083),1.49,i,.148,2.98,.195);
  }
  const plate=group('Reservoir route signs');g.add(plate);
  plate.position.z=len/2;
  box(plate,m.bronze,0,2.889,0,2*w,.471,.177);
  for(const s of [-1,1]){
    const f=group('Access sign');f.rotation.y=s===1?0:Math.PI;plate.add(f);
    letters(f,s===(out?-1:1)?'WATER STORAGE':'MID CORE',m.trim,w*1.68,2.859,.171,.094);
  }
  root.add(place(batch(g),p));
}
