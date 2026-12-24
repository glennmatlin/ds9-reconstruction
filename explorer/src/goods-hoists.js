import {batch,box,group,slab} from './parts.js';
import {letters} from './fronts.js';
import {deck,half,locate,ringLevel,spokes} from './ring-layout.js';
import {frame} from './transport.js';
import {liftRecess,shaft,verticalLine} from './stack-lift.js';
import {place,transitCar} from './express.js';

const mounts=spokes.filter(s=>s.primary);
const u=94,d=-7.18,width=1.8,bend=-2,edge=85.4,skin=.155;
const l=u-width,r=u+width,lo=bend-width,hi=bend+width;
const sill=d+liftRecess-.022,lowerMouth=-half+.054;
const datum=frame.deck-deck;
const circle=z=>Math.sqrt(edge*edge-z*z);
const floors=[
  {level:0,number:7,y:frame.deck},
  {level:ringLevel,number:13,y:deck}
];
const stage=axis=>({x:0,y:0,z:-frame.radius,angle:axis.angle-frame.angle});
const moved=(pose,[u,z])=>locate(pose,u,z);

export const goodsSpokeGap=[l,r];
export const goodsUpperJoins=mounts.map(axis=>({
  axis,pose:stage(axis),
  center:[circle(bend),bend],edges:[[circle(lo),lo],[circle(hi),hi]]
}));

export const goodsLines=mounts.map((axis,i)=>{
  const [x,z]=locate(axis,u,d);
  const title='Goods lift '+(i+1);
  const line=verticalLine(axis.theta,20+i,title,title.toUpperCase(),{x,z,angle:axis.angle},
    [...floors].reverse());
  const [lower,upper]=line.stops;
  lower.name='Spoke';
  const pose=stage(axis);
  const [a,b]=locate(pose,u,d);
  Object.assign(upper,{name:'Receiving',x:a,z:b,angle:pose.angle});
  return line;
});

// The cuts cover the passenger volume. The adjacent casing and hull remain
// in place and overlap the enclosure at every external join.
const carBottom=-.177,carTop=datum+2.697;
export const goodsHullCuts=mounts.flatMap(axis=>[
  {axis,bounds:[u-1.453,u+1.453,carBottom,carTop,d-2.875,d+.019]},
  {axis,bounds:[l-.035,r+.035,-.144,3.318,d-.023,lowerMouth+.014]},
  {axis,bounds:[l-.035,r+.035,datum-.144,datum+3.318,d-.023,hi+.026]},
  {axis,bounds:[circle(lo)-.145,r+.035,datum-.144,datum+3.318,lo-.034,hi+.034]}
]);

function beam(g,m,a,b,y,h,t){
  const [x,z]=a,[v,q]=b;
  const part=box(g,m,(x+v)/2,y,(z+q)/2,Math.hypot(v-x,q-z),h,t);
  part.rotation.y=-Math.atan2(q-z,v-x);
}

function vertical(g,m,a,b,normal){
  const [x,z]=a,[v,q]=b,[dx,dz]=normal;
  const c=[x+dx*skin,z+dz*skin],e=[v+dx*skin,q+dz*skin];
  slab(g,m.wall,[a,b,e,c],1.651,3.302);
  const pad=.04;
  const offset=(p,t)=>[p[0]+dx*t,p[1]+dz*t];
  beam(g,m.charcoal,offset(a,.007),offset(b,.007),.168,.288,.046);
  beam(g,m.bronze,offset(a,.014),offset(b,.014),2.739,.124,.061);
  beam(g,m.brass,offset(a,-pad),offset(b,-pad),.004,.008,.067);
}

function radialEnd(g,m,z,sign){
  const outside=z+sign*skin;
  const a=[circle(z),z],b=[l,z],c=[l,outside],d=[circle(outside),outside];
  slab(g,m.wall,[a,b,c,d],1.651,3.302);
  const x=circle(z)+.093;
  beam(g,m.charcoal,[x,z],[l,z],.168,.288,.046);
  beam(g,m.bronze,[x,z],[l,z],2.739,.124,.061);
  beam(g,m.brass,[x,z-sign*.045],[l,z-sign*.045],.004,.008,.067);
}

function lintel(g,m,x,z,title){
  box(g,m.charcoal,x,3.197,z,3.54,.206,.324);
  box(g,m.luminous,x,3.074,z,2.14,.046,.203);
  if(!title)return;
  const sign=group(title);
  sign.position.set(x,2.860,z+.172);g.add(sign);
  box(sign,m.bronze,0,0,0,2.63,.29,.092);
  box(sign,m.glassDark,0,0,.051,2.58,.215,.031);
  letters(sign,title,m.trim,2.26,.004,.152,.073);
}

function decks(g,m,plan){
  slab(g,m.deck,plan,-.073,.152);
  slab(g,m.charcoal,plan,3.374,.144);
}

function lower(m,wall,axis){
  const g=group('Goods hoist spoke entrance');
  const outline=[[l,sill],[r,sill],[r,lowerMouth],[l,lowerMouth]];
  decks(g,m,outline);
  for(const [x,sign] of [[l,-1],[r,1]]){
    const a=[x,sill],b=[x,-half];
    vertical(g,m,a,b,[sign,0]);
    wall(...moved(axis,a),...moved(axis,b),.112);
    for(const z of [-6.32,-4.27,-2.75]){
      box(g,m.bronze,x-sign*.051,1.65,z,.108,3.3,.148);
      box(g,m.teal,x-sign*.115,1.62,z,.035,.234,.117);
    }
  }
  lintel(g,m,u,-5.47,'GOODS TRANSFER');
  return place(batch(g),axis);
}

function upper(m,wall,axis){
  const pose=stage(axis),g=group('Goods hoist receiving elbow');
  const plan=[[l,sill],[r,sill],[r,hi],[circle(hi)-.12,hi],
    [circle(bend)-.12,bend],[circle(lo)-.12,lo],[l,lo]];
  decks(g,m,plan);
  for(const [x,end,sign] of [[l,lo,-1],[r,hi,1]]){
    const a=[x,sill],b=[x,end];
    vertical(g,m,a,b,[sign,0]);
    wall(...moved(pose,a),...moved(pose,b),.112);
  }
  radialEnd(g,m,lo,-1);
  // The long outer return meets the far side of the bend.
  slab(g,m.wall,[[circle(hi),hi],[r,hi],[r,hi+skin],[circle(hi+skin),hi+skin]],1.651,3.302);
  box(g,m.wall,r+skin/2,1.651,hi+skin/2,skin,3.302,skin);
  for(const z of [lo,hi]){
    wall(...moved(pose,[circle(z),z]),...moved(pose,[z===lo?l:r,z]),.112);
    for(const x of [86.54,89.37,92.01]){
      box(g,m.bronze,x,1.58,z+(z===lo?.058:-.058),.135,3.16,.124);
      box(g,m.teal,x,1.720,z+(z===lo?.128:-.128),.091,.30,.021);
    }
  }
  lintel(g,m,u,-5.27,'RECEIVING');
  for(const x of [86.83,89.62,94.10]){
    box(g,m.charcoal,x,3.198,bend,.321,.208,3.53);
    box(g,m.luminous,x,3.071,bend,.212,.051,2.26);
  }
  return place(batch(g),pose);
}

// The manual's Promenade freight corridor is the basis for the receiving
// link. Each two-stop shaft and elbow is fitted to the live crossovers.
export function goodsHoists(interiorRoot,networkRoot,m,lists){
  const receiving=group('Promenade goods receiving');
  const transfers=group('Spoke goods transfer');
  interiorRoot.add(receiving);
  networkRoot.add(transfers);
  const cars=goodsLines.map((line,i)=>{
    const axis=mounts[i];
    receiving.add(upper(m,lists[0],axis));
    transfers.add(lower(m,lists[ringLevel],axis),shaft(m,line,floors));
    return transitCar(transfers,m,line,stop=>lists[stop.level]);
  });
  return {cars};
}
