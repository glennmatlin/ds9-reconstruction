import * as T from 'three';
import {batch,box,group,slab} from './parts.js';
import {panel,face,stripe} from './promenade-parts.js';
import {wardroomWindows} from './wardroom-windows.js';
import {wardroomTable} from './wardroom-table.js';
import {wardroomRear} from './wardroom-doors.js';
import {wardPassage} from './wardroom-passage.js';
import {rear,mid,rearHalf,tableCenter} from './wardroom-plan.js';
import {bayCenters,frontHalf,bayFront,bayEdges} from './five-bay.js';
import {wardDeckName} from './transport.js';

const deckFelt=new T.MeshStandardMaterial({name:'Wardroom deck',color:0x696d79,roughness:.9});
const inset=new T.MeshStandardMaterial({name:'Conference carpet',color:0x937066,roughness:.9});
function endWall(g,m,wall,sign){
  const a=[rearHalf*sign,rear(rearHalf)],b=[frontHalf*sign,bayFront(frontHalf)];
  const [side,span]=panel(g,'Wardroom end wall',sign===1?a:b,sign===1?b:a);
  wall(...a,...b,sign===-1?.361:.163);
  box(side,m.wall,0,1.89,0,span+.08,3.78,.16);
  for(const h of [.14,3.46])box(side,m.metal,0,h,.086,span,.18,.116);
  for(const q of [-1,1]){
    box(side,m.bronze,q*(span/2-.264),1.86,.09,.13,3.66,.114);
    box(side,m.luminous,q*(span/2-.268),2.23,.15,.056,1.69,.025);
  }
  if(sign>0){
    for(let i=-4;i<=4;i++){
      const t=1.16-.135*Math.abs(i);
      box(side,m.metal,.32*i,1.85,.11,.224,2*t,.058);
      box(side,m.brass,.32*i,1.85,.14,.036,2*t-.21,.019);
    }
    return;
  }
  const bezel=(x,y,h)=>[[-x+h,-y],[-x,-y+h],[-x,y-h],[-x+h,y],[x-h,y],[x,y-h],[x,-y+h],[x-h,-y]];
  for(const [mat,w,h,z] of [[m.trim,1.94,1.217,.084],[m.metal,1.80,1.094,.201],[m.glassDark,1.71,.982,.265]]){
    const f=face(side,mat,bezel(w,h,.178),z,.066);
    f.position.y=1.85;
  }
  // A simple section on the briefing display gives a scale reference at eye level.
  for(const q of [-1,1]){
    stripe(side,m.teal,q*.359,1.96,q*1.178,1.96,.343,.021);
    stripe(side,m.teal,q*1.178,1.96,q*1.342,2.045,.343,.021);
    stripe(side,m.teal,q*1.178,1.96,q*1.342,1.875,.343,.021);
    for(const v of [-1,1]){
      stripe(side,m.trim,q*1.189,1.960,q*1.031,1.96+v*.411,.343,.021);
      stripe(side,m.trim,q*1.031,1.96+v*.411,q*.758,1.96+v*.634,.343,.021);
    }
    box(side,m.metal,q*.578,1.96,.344,.216,.126,.024);
    box(side,m.metal,q*1.162,1.96,.344,.22,.096,.024);
  }
  for(const [y,w,h] of [[1.64,.13,.277],[1.85,.23,.116],[1.96,.346,.122],[2.07,.5,.109],[2.17,.286,.092],[2.28,.106,.136]]){
    box(side,m.amber,0,y,.351,w,h,.024);
  }
}
function shell(g,m,wall){
  const rearEdge=Array.from({length:33},(_,i)=>{const x=(i-16)*rearHalf/16;return [x,rear(x)-.025];});
  const outline=[...rearEdge,...bayEdges.toReversed().map(x=>[x,bayFront(x)+.054])];
  slab(g,deckFelt,outline,-.086,.172);
  slab(g,m.wall,outline,3.87,.18);
  for(let i=0;i<bayCenters.length;i++){
    const [a,b]=bayEdges.slice(i,i+2);
    wall(a,bayFront(a)-.22,b,bayFront(b)-.22,.022);
  }
  for(const q of [-1,1])endWall(g,m,wall,q);
  for(const x of bayCenters){
    const lower=u=>rear(u)+.29,upper=u=>bayFront(u)-.29;
    const span=Math.abs(x)>5?1.18:1.55;
    const carpet=[[-span+.19,-1],[span-.19,-1],[span,-.84],[span,.84],[span-.19,1],
      [.55,1],[.16,.81],[-.16,.81],[-.55,1],[-span+.19,1],[-span,.84],[-span,-.84]];
    const at=([u,t])=>{
      const taper=(rearHalf-.13+(frontHalf-rearHalf)*(t+1)/2-Math.abs(x))/span;
      const px=x+u*Math.min(1,taper);
      return [px,lower(px)+(upper(px)-lower(px))*(t+1)/2];
    };
    slab(g,inset,carpet.map(at),.001,.005);
    const part=(mat,w,h,y,t0,t1)=>slab(g,mat,[[-w,t0],[w,t0],[w,t1],[-w,t1]].map(at),y,h);
    part(m.bronze,span,.084,3.746,-1,1);
    part(m.metal,span-.066,.072,3.673,-.94,.94);
    for(const s of [-1,1]){
      part(m.charcoal,span-.093,.082,3.609,.53*s,.76*s);
      part(m.luminous,span-.174,.046,3.567,.578*s,.712*s);
    }
  }
}
export function buildWardroom(m,wall,doors){
  const level=group(wardDeckName),fixed=group('Wardroom and cross hall');
  wardPassage(fixed,m,wall);
  shell(fixed,m,wall);
  wardroomWindows(fixed,m);
  wardroomTable(fixed,m,wall);
  const leaves=wardroomRear(fixed,m,wall,doors);
  level.add(batch(fixed),leaves);
  return level;
}

export function wardLights(lamp){
  for(const x of bayCenters){
    lamp(x,3.236,tableCenter,0xfff2dd,35,7.4);
    lamp(x,2.767,mid(x),0xffe2bc,19,5.6);
  }
  for(const [x,z] of [[7.44,-2.38],[8.83,1.79],[6.86,5.41],[3.28,8.66],[.125,12.51],[0,16.54],[0,19.38]]){
    lamp(x,2.845,z,0xffe2c3,22,5.6);
  }
}
