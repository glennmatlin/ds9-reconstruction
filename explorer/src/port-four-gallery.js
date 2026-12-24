import {batch,box,group,slab} from './parts.js';
import {secondaryLockSetback} from './port-layout.js';
import {letters} from './fronts.js';
import {place} from './express.js';
import {buildCargoLock} from './cargo-lock.js';
import {
  atBridge,crossoverTheta,passageEdges,passageHalf,passageHeight,passageOutline,portFour,atPort
} from './port-four-plan.js';

const head=passageHeight;

function run(g,m,wall,i,side){
  const a=passageEdges[i],b=passageEdges[i+1],w=side*passageHalf;
  const [x,z]=a(w),[u,v]=b(w);
  const len=Math.hypot(u-x,v-z);
  const node=group('Port gallery lining');
  node.position.set(x,0,z);
  node.rotation.y=-Math.atan2(v-z,u-x);
  g.add(node);
  wall(...atPort(x,z),...atPort(u,v),.113);
  slab(g,m.wall,[a(w),b(w),b(w+side*.136),a(w+side*.136)],head/2,head);
  const offset=-side;
  const count=Math.max(1,Math.round(len/3.18));
  const pitch=len/count;
  for(let j=0;j<count;j++){
    const t=pitch*(j+.5);
    const panel=(mat,y,w,h,d,r)=>box(node,mat,t,y,offset*r,w,h,d);
    panel(m.metal,1.26,pitch-.105,1.834,.028,.004);
    panel(m.charcoal,1.254,pitch-.209,1.59,.035,.024);
    panel(m.wall,1.254,pitch-.30,1.538,.03,.042);
    const lip=panel(m.bronze,1.215,.037,1.512,.03,.060);
    lip.rotation.z=side*.251;
    for(const y of [.121,.306,2.232,2.509])panel(m.charcoal,y,pitch-.03,.123,.134,.016);
    panel(m.brass,.394,pitch-.096,.033,.04,.069);
    panel(m.trim,2.23,pitch-.096,.041,.035,.088);
    for(const s of [-1,1]){
      const x=t+s*(pitch-.11)/2;
      box(node,m.bronze,x,1.34,.046*offset,.097,2.68,.126);
      const corbel=box(node,m.metal,x,2.487,.191*offset,.126,.778,.162);
      corbel.rotation.x=offset*.84;
      if(s<0&&j%2===0)box(node,m.teal,x,1.331,.115*offset,.057,.673,.026);
    }
  }
}

function ribs(g,m){
  for(let i=0;i<3;i++){
    const a=passageEdges[i],b=passageEdges[i+1];
    for(const s of [-1,1])for(const [u,w,material] of [[.714,.046,m.brass],[.796,.056,m.ink]]){
      slab(g,material,[a(s*u),b(s*u),b(s*(u+w)),a(s*(u+w))],.003,.006);
    }
    const [x,z]=a(0),[u,v]=b(0);
    const length=Math.hypot(u-x,v-z);
    const node=group('Port gallery overhead');
    node.position.set(x,0,z);node.rotation.y=-Math.atan2(v-z,u-x);
    g.add(node);
    const count=Math.max(1,Math.round((length-2.6)/3.31));
    for(let j=0;j<count;j++){
      const t=1.30+(length-2.60)*(j+.5)/count;
      box(node,m.charcoal,t,2.701,0,.97,.143,2.40);
      box(node,m.metal,t,2.647,0,.84,.114,1.79);
      box(node,m.luminous,t,2.586,0,.72,.035,1.47);
      for(let k=-3;k<=3;k++)box(node,m.bronze,t,2.551,.193*k,.744,.048,.041);
    }
  }
}

function wayfinding(root,m){
  const frame=group('Approach to Docking Port Four');
  function blade(x,z,angle,top,bottom,drop=.336){
    const g=group(top);g.position.set(x,2.864,z);g.rotation.y=angle;
    frame.add(g);
    for(const s of [-1,1])box(g,m.metal,1.22*s,.094+drop/2,0,.095,drop,.142);
    box(g,m.bronze,0,0,0,3.36,.570,.121);
    for(const side of [-1,1]){
      const face=group('Suspended direction board');
      face.rotation.y=side>0?0:Math.PI;
      g.add(face);
      box(face,m.charcoal,0,0,.055,3.282,.484,.064);
      letters(face,top,m.trim,2.79,.104,.162,.101);
      letters(face,bottom,m.amber,2.64,-.121,.123,.101);
    }
  }
  blade(...atBridge(629.19),crossoverTheta*Math.PI/180-Math.PI/2,'CROSSOVER BRIDGE 1','DOCKING RING');
  blade(...atPort(portFour.end-secondaryLockSetback-1.38),0,'DOCKING PORT 4','PASSENGER TRANSFER',.362);
  root.add(batch(frame));
}

export function buildPortGallery(root,m,wall,doors){
  const g=group('Port Four transfer gallery');
  slab(g,m.deck,passageOutline,-.075,.15);
  slab(g,m.charcoal,passageOutline,head+.072,.144);
  for(let i=0;i<3;i++)for(const s of [-1,1])run(g,m,wall,i,s);
  ribs(g,m);
  root.add(place(batch(g),portFour));
  buildCargoLock(root,m,wall,doors);
  wayfinding(root,m);
}
