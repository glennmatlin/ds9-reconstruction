import {CylinderGeometry,DoubleSide,MeshStandardMaterial} from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {face,strut} from './promenade-parts.js';

const darkBlue=new MeshStandardMaterial({name:'Crew cage blue-black alloy',color:0x283b45,
  metalness:.42,roughness:.58,side:DoubleSide});
const templates=new WeakMap();

// Curved shoulders are clipped to the existing 1.420 m forward sill.
// The side chord remains wide enough for the installed rider limits.
const plan=[
  [1.112,1.420],[1.112,1.129],[1.257,.919],[1.338,.660],[1.365,.349],
  [1.365,-.445],[1.326,-.748],[1.210,-1.013],[1.038,-1.231],[.806,-1.382],[.647,-1.418],
];
const footprint=[...plan,...plan.toReversed().map(([x,z])=>[-x,z])];
const circle=new CylinderGeometry(1,1,1,36);

function deck(g,m){
  slab(g,darkBlue,footprint,-.118,.064);
  slab(g,m.bronze,footprint,-.052,.104);
  const grate=footprint.map(([x,z])=>[x*.956,z*.976]);
  slab(g,m.deck,grate,.003,.006);
  for(const side of [-1,1]){
    strut(g,m.metal,[side*.971,-.789],[side*.971,.852],.006,.006,.033);
  }
  slab(g,m.charcoal,footprint,2.563,.174);
  const rim=footprint.map(([x,z])=>[x*.988,z*.986]);
  slab(g,m.bronze,rim,2.604,.091);
  put(g,circle,m.bronze,0,2.474,-.052).scale.set(.737,.029,.737);
  put(g,circle,m.luminous,0,2.452,-.052).scale.set(.639,.020,.639);
  for(const side of [-1,1]){
    for(let i=1;i<plan.length-1;i++){
      const [x,z]=plan[i],[u,v]=plan[i+1];
      const dx=side*(u-x),dz=v-z,t=.015/Math.hypot(dx,dz);
      const center=[side*(x+u)/2,(z+v)/2];
      strut(g,m.metal,[center[0]-dx*t,center[1]-dz*t],
        [center[0]+dx*t,center[1]+dz*t],2.585,.116,.012);
    }
  }
  // Keep the measured moving lintel and open shutter pocket intact.
  box(g,m.charcoal,0,2.456,1.273,2.70,.092,.183);
  box(g,m.bronze,0,2.391,1.208,1.75,.10,.084);
}

function column(g,m,x,z,angle){
  const post=group('Slotted bronze stanchion');
  post.rotation.y=angle;
  post.position.set(x,0,z);
  g.add(post);
  const frame=[[-.067,.006],[.067,.006],[.055,1.052],[.080,2.37],
    [.097,2.481],[-.097,2.481],[-.080,2.37],[-.055,1.052]];
  face(post,m.bronze,frame,-.048,.096);
  const inset=[[-.023,.14],[.023,.14],[.014,1.061],[.043,2.329],
    [-.043,2.329],[-.014,1.061]];
  for(const side of [-1,1]){
    const faceGroup=group('Dark stanchion web',side===1?0:180);
    post.add(faceGroup);
    face(faceGroup,m.charcoal,inset,.049);
  }
  box(post,m.metal,0,.076,0,.138,.139,.108);
  box(post,darkBlue,0,2.408,0,.182,.143,.123);
}

function guards(g,m,side){
  const sideRun=[[side*1.044,-1.067],[side*1.211,-.778],[side*1.247,-.424],
    [side*1.247,.455],[side*1.169,.818],[side*.914,1.107]];
  for(let i=1;i<sideRun.length;i++){
    const a=sideRun[i-1],b=sideRun[i];
    strut(g,m.charcoal,a,b,.213,.104,.104);
    strut(g,m.metal,a,b,1.022,.073,.086);
    strut(g,m.bronze,a,b,1.067,.030,.076);
  }
  for(const [x,z] of sideRun.slice(1,-1)){
    box(g,m.metal,x,.572,z,.042,.932,.065);
  }
  const outline=[[side*.790,.012],[side*1.157,.012],[side*1.285,1.024],
    [side*1.032,1.024],[side*.790,.494]];
  face(g,m.charcoal,outline,1.135,.108);
  const recess=[[side*.816,.042],[side*1.134,.042],[side*1.253,.994],
    [side*1.050,.994],[side*.816,.482]];
  face(g,m.metal,recess,1.246,.010);
  box(g,m.amber,side*1.116,.922,1.256,.152,.028,.007);
  // Two guide shoes flank the tall opening near the original corners.
  for(const y of [.154,.242,2.288,2.376]){
    box(g,darkBlue,side*1.310,y,.381,.075,.066,.318);
    box(g,m.charcoal,side*1.342,y,.380,.031,.046,.208);
  }
}

function back(g,m){
  // The only opaque upper back panel is the real numbered selector.
  box(g,darkBlue,0,1.451,-1.273,1.586,1.61,.075);
  box(g,m.metal,0,2.272,-1.236,1.637,.059,.067);
  for(const side of [-1,1]){
    box(g,m.charcoal,side*.740,1.223,-1.278,.093,2.446,.084);
    box(g,m.bronze,side*.902,.578,-1.226,.069,1.10,.091);
  }
  for(const y of [.244,1.024])box(g,m.metal,0,y,-1.240,2.004,.075,.083);
}

// Manual pp. 110–111 identifies the six-person open platform. The rail,
// collar and mount dimensions are fitted to the existing shaft envelope.
export function buildCrewCage(root,m){
  if(!templates.has(m)){
    const g=group('Personnel open-cage turbolift');
    deck(g,m);
    back(g,m);
    for(const sign of [-1,1]){
      column(g,m,sign*1.027,-.974,sign*Math.PI*.25);
      column(g,m,sign*1.109,.979,-sign*Math.PI*.23);
      guards(g,m,sign);
    }
    templates.set(m,batch(g));
  }
  const cage=templates.get(m).clone();
  root.add(cage);
  return cage;
}
