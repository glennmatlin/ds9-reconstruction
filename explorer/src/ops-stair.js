import * as T from 'three';
import {group,box,put} from './parts.js';
import {ops} from './ops-layout.js';

const west=-14.38,turn=-12.50,east=-7.50;
const north=1.55,split=3.335,south=5.15;
const levels=[3,26,27],floors=[106.20,101.70,97.20];
const count=12,rise=.1875,span=east-turn;
const shaftBottom=-8.64,ceiling=3.62,headroom=2.54;
const radius=.17,mapRadius=.09;
const local=y=>y-ops.base;
const lanes=[[north,split],[split,south]];

export const stairRoute=[
  [-6.20,2.435],[-7.50,2.435],[-13.48,2.435],[-13.48,4.235],[-6.40,4.235],
  [-6.40,2.435],[-13.48,2.435],[-13.48,4.235],[-6.40,4.235]
];

function inside(x,z){
  return x>=west&&x<=east&&z>=north&&z<=south;
}

export function stairHeight(level,[x,z]){
  const i=levels.indexOf(level);
  if(i<0||!inside(x,z))return undefined;
  const side=Number(z>=split);
  const deck=i-side;
  if(deck<0||deck>=floors.length-1)return undefined;
  const t=Math.max(0,(x-turn)/span);
  return floors[i]+(side?1:-1)*count*rise*(1-t);
}

// The two L2 half-landings are stacked in the same plan position. The old
// point supplies the side the visitor actually stood on before turning.
export function stairLevel(level,[x,z],previous){
  if(!inside(x,z)||x>turn)return level;
  const after=z>=split;
  if(previous&&(previous[0]>turn||(previous[1]>=split)===after))return level;
  if(level===26&&previous)return after?27:3;
  if(level===3&&after)return 26;
  if(level===27&&!after)return 26;
  return level;
}

// The maps end each floor at the transfer plane. The walker omits this
// segment while leaving the actual handrails and partitions in its solver.
export function stairMapWall({x1,z1,x2,z2,r}){
  return x1===west&&z1===split&&x2===turn&&z2===split&&r===mapRadius;
}

function tube(g,m,a,b,w,d=w){
  const direction=new T.Vector3(...b).sub(new T.Vector3(...a));
  const mid=a.map((v,i)=>(v+b[i])/2);
  const part=box(g,m,...mid,w,direction.length(),d);
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
}

function wallBox(g,m,x,z,bottom,top,width,depth){
  box(g,m,x,(top+bottom)/2,z,width,top-bottom,depth);
}

function flight(g,m,side,westY,eastY){
  const [lo,hi]=lanes[side];
  const z0=lo+.056,z1=hi-.056,sign=Math.sign(eastY-westY);
  const points=[[turn,westY]];
  for(let i=1;i<=count;i++){
    const x=turn+(i-.5)*span/count;
    const y=westY+sign*rise*i;
    points.push([x,y-sign*rise],[x,y]);
    const tread=Math.max(y,y-sign*rise);
    box(g,m.bronze,x+sign*.023,tread+.0015,(z0+z1)/2,.042,.003,z1-z0-.16);
  }
  points.push([east,eastY],[east,eastY-.205],[turn,westY-.205]);
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  put(g,new T.ExtrudeGeometry(shape,{depth:z1-z0,bevelEnabled:false}),m.deck,0,0,z0);
  for(const z of [lo+.162,hi-.162]){
    tube(g,m.bronze,[turn+.035,westY+.934,z],[east-.035,eastY+.934,z],.052);
    tube(g,m.charcoal,[turn+.035,westY-.11,z],[east-.035,eastY-.11,z],.076);
    for(const t of [.028,.25,.50,.75,.972]){
      const x=turn+span*t,y=westY+(eastY-westY)*t;
      wallBox(g,m.bronze,x,z,y-.108,y+.944,.052,.052);
    }
  }
}

function halfLanding(g,m,y){
  const w=turn-west;
  box(g,m.deck,(west+turn)/2,y-.093,(north+south)/2,w,.186,south-north-.11);
  box(g,m.bronze,west+.158,y+.95,(north+south)/2,.052,.050,south-north-.33);
  for(const z of [north+.162,south-.162]){
    box(g,m.bronze,(west+turn)/2+.080,y+.95,z,w-.16,.050,.052);
    for(const x of [west+.158,turn-.16])wallBox(g,m.bronze,x,z,y,y+.95,.052,.052);
  }
  box(g,m.cream,(west+turn)/2,y+.008,split,w-.32,.016,.047);
}

function eastBulkhead(g,m,side){
  const [a,b]=lanes[side],z=(a+b)/2;
  const openings=(side?[floors[2],floors[1]]:[floors[1],floors[0]]).map(local);
  let base=shaftBottom;
  for(const y of openings){
    wallBox(g,m.wall,east-.054,z,base,y,.108,b-a);
    wallBox(g,m.charcoal,east-.076,z,y+headroom,y+headroom+.18,.152,b-a-.11);
    box(g,m.amber,east-.088,y+headroom+.067,z,.027,.027,.63);
    base=y+headroom;
  }
  wallBox(g,m.wall,east-.054,z,base,ceiling,.108,b-a);
}

function shell(g,m){
  const width=east-west,depth=south-north,x=(west+east)/2,z=(north+south)/2;
  box(g,m.charcoal,x,ceiling-.085,z,width,.17,depth);
  box(g,m.charcoal,x,shaftBottom+.07,z,width,.14,depth);
  for(const edge of [north+.064,south-.064]){
    wallBox(g,m.wall,x,edge,shaftBottom,ceiling,width,.128);
  }
  wallBox(g,m.wall,west+.064,z,shaftBottom,ceiling,.128,depth-.256);
  wallBox(g,m.charcoal,(turn+east)/2,split,shaftBottom,ceiling,east-turn,.121);
  eastBulkhead(g,m,0);
  eastBulkhead(g,m,1);
  for(const y0 of [104.88,100.38]){
    const y=local(y0);
    box(g,m.charcoal,west+.138,y,z,.067,.242,2.18);
    box(g,m.luminous,west+.178,y,z,.024,.057,1.81);
    box(g,m.bronze,west+.211,y-.089,z,.090,.044,2.21);
  }
}

function collision(walls){
  for(const level of levels){
    const wall=walls[level];
    wall(west+.064,north,west+.064,south,radius);
    wall(west,north+.064,east,north+.064,radius);
    wall(west,south-.064,east,south-.064,radius);
    wall(turn,split,east,split,radius);
    wall(west,split,turn,split,mapRadius);
    if(level===3)wall(east,split,east,south,.135);
    if(level===27)wall(east,north,east,split,.135);
  }
}

// Manual p. 30 provides the connection to Levels 2 and 3. The two
// switchbacks are fitted to the available bay beside the raised Ops wing.
export function opsStair(m,walls){
  const g=group('Ops stairs to Levels 2 and 3');
  shell(g,m);
  for(let i=0;i<floors.length-1;i++){
    const upper=local(floors[i]),lower=local(floors[i+1]),mid=(upper+lower)/2;
    flight(g,m,0,mid,upper);
    flight(g,m,1,mid,lower);
    halfLanding(g,m,mid);
  }
  collision(walls);
  return g;
}
