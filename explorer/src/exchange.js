import * as T from 'three';
import {box,group,put,slab} from './parts.js';
import {panel,placard,stripe} from './promenade-parts.js';
import {locate,relative} from './ring-layout.js';
import {lowerEdge,midpoint} from './stage.js';

const [a,b]=lowerEdge.slice(4,6);
const [x,z]=midpoint(a,b),angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
const pose={x,z,angle};
const half=Math.hypot(b[0]-a[0],b[1]-a[1])/2;
const ceiling=3.19,left=-1.70,right=1.78,desk=.92;
const rear=u=>(5.344-z+u*Math.sin(angle))/Math.cos(angle);
const point=(u,d)=>locate(pose,u,d);

const view=point(.21,.404),look=point(.46,1.09);
export const exchangeView={
  name:'Ferengi Credit Exchange',point:view,
  yaw:Math.atan2(view[0]-look[0],view[1]-look[1]),pitch:-.075,level:0,section:'Promenade',
};

export const exchangePath=[
  [3,1.8],point(.215,-.62),view,point(-.86,.393),point(.96,.393),view,point(.215,-.62),[3,1.8]
];

export function atExchange(p){
  const [u,d]=relative(pose,p);
  return u>left+.10&&u<right-.10&&d>.07&&d<desk;
}

function wallStrip(g,m,a,b,y,h,depth){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const mesh=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,depth);
  mesh.rotation.y=-Math.atan2(dz,dx);
}

function terminal(g,m,u){
  const d=rear(u)-.119;
  box(g,m.bronze,u,1.66,d,.838,.714,.153);
  box(g,m.charcoal,u,1.658,d-.091,.741,.606,.049);
  box(g,m.glassDark,u,1.673,d-.121,.676,.49,.033);
  for(const [i,w] of [.440,.571,.338,.504].entries()){
    box(g,i===0?m.amber:m.teal,u-.292+w/2,1.833-i*.10,d-.146,w,.025,.018);
  }
  box(g,m.metal,u,1.127,desk+.10,.483,.087,.197);
  box(g,m.charcoal,u,1.175,desk+.083,.343,.017,.098);
  for(const s of [-1,1]){
    box(g,m.brass,u+s*.139,1.189,desk+.068,.045,.012,.079);
  }
}

function enclosure(g,m,wall){
  for(const [edge,inner,side] of [[-half,left,-1],[half,right,1]]){
    const p=(edge+inner)/2,w=Math.abs(edge-inner);
    box(g,m.wall,p,ceiling/2,.056,w,ceiling,.112);
    box(g,m.charcoal,p,1.52,-.015,w-.163,2.418,.062);
    box(g,m.bronze,p,1.51,-.055,w-.244,2.301,.039);
    for(const k of [0,1,2])stripe(g,m.brass,p-side*.237,.49+k*.59,p+side*.207,.69+k*.60,-.079,.048);
    box(g,m.charcoal,inner+side*.053,1.263,.057,.113,2.526,.218);
    box(g,m.bronze,inner+side*.075,1.258,-.049,.124,2.49,.048);
    box(g,m.amber,inner+side*.038,1.303,-.077,.025,.942,.018);
    wall(...point(edge,0),...point(inner,0),.123);

    const back=rear(inner);
    box(g,m.wall,inner,ceiling/2,(back+.034)/2,.144,ceiling,back-.034);
    box(g,m.charcoal,inner-side*.081,1.286,(back+.129)/2,.042,2.22,back-.235);
    wall(...point(inner,.019),...point(inner,back),.103);
  }
  const a=[-half,rear(-half)],b=[half,rear(half)];
  wallStrip(g,m.wall,a,b,ceiling/2,ceiling,.112);
  wallStrip(g,m.charcoal,[left,rear(left)-.058],[right,rear(right)-.058],2.567,.669,.075);
  wall(...point(left,rear(left)),...point(right,rear(right)),.095);

  box(g,m.charcoal,(right+left)/2,2.958,.066,right-left,ceiling-2.726,.132);
  box(g,m.bronze,(right+left)/2,2.749,.018,right-left,.103,.18);
  box(g,m.amber,(right+left)/2,2.713,.104,right-left-.23,.028,.033);
  for(const [u,s] of [[left,-1],[right,1]]){
    stripe(g,m.bronze,u+s*.05,2.31,u-s*.28,2.714,-.061,.121);
  }
  const sign=group('Credit exchange sign');sign.rotation.y=Math.PI;g.add(sign);
  placard(sign,m,'CREDIT EXCHANGE',2.87,2.944,.036,m.amber);

  slab(g,m.deck,[[left-.078,-.073],[right+.078,-.073],[right+.078,rear(right+.078)],
    [left-.078,rear(left-.078)]],-.077,.158);
  box(g,m.bronze,(right+left)/2,.006,.018,right-left,.012,.205);
  box(g,m.brass,(right+left)/2,.014,.094,right-left-.058,.004,.026);
}

function counter(g,m,wall){
  const line=[[left-.028,desk+.092],[left+.164,desk],[right-.164,desk],
    [right+.028,desk+.093],[right+.028,rear(right+.028)-.037],[left-.028,rear(left-.028)-.037]];
  for(const [y,h,mat] of [[.10,.20,m.charcoal],[.580,.76,m.bronze],[1.033,.146,m.metal]]){
    slab(g,mat,line,y,h);
  }
  wall(...point(left,desk+.01),...point(right,desk+.01),.040);
  for(const u of [-1.19,-.59,0,.59,1.19]){
    box(g,m.charcoal,u,.577,desk-.021,.486,.461,.054);
    stripe(g,m.bronze,u-.209,.413,u-.166,.741,desk-.054,.028);
    box(g,m.amber,u,.736,desk-.052,.282,.024,.017);
  }
  for(const u of [-.88,.88])terminal(g,m,u);
  const scale=put(g,new T.CylinderGeometry(.108,.150,.071,8),m.bronze,.08,1.145,desk+.111);
  scale.rotation.y=Math.PI/8;
  put(g,new T.CylinderGeometry(.048,.038,.045,8),m.brass,.08,1.195,desk+.110);
  box(g,m.charcoal,0,1.973,rear(0)-.121,.388,1.09,.17);
  box(g,m.metal,0,1.857,rear(0)-.219,.306,.57,.03);
  for(const y of [1.73,1.83,1.93]){
    box(g,m.charcoal,.022,y,rear(0)-.235,.187,.042,.018);
  }
}

// Directory bay 5 and the Stage 17 frontage fix the frontage. The shallow
// counter and opening dimensions fit below the existing gallery.
export function exchange(g,m,wall){
  const [shop]=panel(g,'Ferengi Credit Exchange',a,b);
  enclosure(shop,m,wall);
  counter(shop,m,wall);
  return shop;
}
