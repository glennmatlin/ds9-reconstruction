import {batch,box,group} from './parts.js';
import {letters} from './fronts.js';
import {place} from './express.js';
import {locate} from './ring-layout.js';
import {north,south,hallHalf,clearHeight,columnCenters,columnSill,portal} from './column-plan.js';
import {bypassHatches,bypassPocket} from './column-bypass-plan.js';

const half=6.10,opening=1.30;
const soffit=3.07;
const rings=(n,step,origin=0)=>Array.from({length:n},(_,i)=>(i-(n-1)/2)*step+origin);

function display(g,m,x,z,angle,text,width,tone){
  const sign=place(group(text),{x,y:3.179,z,angle});
  g.add(sign);
  box(sign,m.charcoal,0,0,0,width+.13,.332,.090);
  for(const s of [-1,1])box(sign,tone,s*width/2,0,.049,.032,.252,.018);
  letters(sign,text.toUpperCase(),m.trim,width-.16,0,.162,.053);
}

function room(parent,m,wall,pose,len,title,tone,bypass=false){
  const g=place(group(title),pose);
  parent.add(g);
  const bank=(x,z,u,d)=>wall(...locate(pose,x,z),...locate(pose,u,d),.168);
  const full=clearHeight;
  const cut=bypassHatches[1].z-pose.z;
  const openingLimits=[cut-bypassPocket,cut+bypassPocket];
  box(g,m.deck,0,-.075,len/2,2*half,.15,len);
  box(g,m.charcoal,0,full+.071,len/2,2*half,.142,len);
  bank(-half,len,half,len);
  box(g,m.wall,0,full*.5,len,2*half,full,.141);
  for(const s of [-1,1]){
    bank(s*opening,0,s*half,0);
    const opens=bypass&&s>0;
    const runs=opens?[[0,openingLimits[0]],[openingLimits[1],len]]:[[0,len]];
    box(g,m.wall,s*(opening+half)/2,full/2,0,half-opening,full,.148);
    for(const [a,b] of runs){
      bank(s*half,a,s*half,b);
      box(g,m.wall,s*half,full/2,(a+b)/2,.151,full,b-a+(opens?.005:.14));
    }
    for(const [y,h,mat] of [[.217,.21,m.metal],[2.86,.102,m.bronze],[3.27,.118,m.metal]]){
      box(g,mat,s*(opening+half)/2,y,0,half-opening,h,.20);
      for(const [a,b] of runs)box(g,mat,s*half,y,(a+b)/2,.211,h,b-a);
      if(s<0)box(g,mat,0,y,len,2*half,h,.204);
    }
    box(g,m.bronze,s*opening,1.55,0,.126,3.1,.204);
    box(g,tone,s*(opening-.069),2.14,0,.022,.28,.247);
    for(const x of [1.28,4.31]){
      box(g,m.metal,s*x,3.48,len/2,.484,.144,len-.05);
      for(const z of len<6?[len/2]:[len*.26,len*.74]){
        box(g,m.luminous,s*x,3.398,z,.188,.031,len<6?2.98:2.86);
      }
    }
    for(const z of rings(len<6?2:4,1.91,len/2)){
      if(opens&&Math.abs(z-cut)<bypassPocket+.062)continue;
      box(g,m.metal,s*(half-.064),1.78,z,.111,3.48,.121);
    }
  }
  box(g,m.bronze,0,(soffit+full)/2,0,2*opening+.13,full-soffit,.167);
  const inner=pose===south;
  if(inner)display(g,m,0,-.118,Math.PI,title,3.48,tone);
  display(g,m,0,.122,0,'LIFT ACCESS',2.138,m.trim);
}

export function columnShell(m,wall,area,titles){
  const {end,plant,gallery,bulk,number}=area;
  const g=group(area.title+' · service enclosure'),h=clearHeight;
  const tone=number<22?m.teal:number<29?m.trim:m.amber;
  const bypass=number===24,cut=bypassHatches[0].x;
  room(g,m,wall,south,8.15,titles[0],tone,bypass);
  room(g,m,wall,north,4.20,titles[1],tone);
  // A three-way corridor fits between the pre-existing risers. The
  // cut in the machinery-deck hub lining is exactly 3.60 m wide.
  box(g,m.deck,0,-.075,0,2*end,.15,2*hallHalf);
  box(g,m.charcoal,0,h+.07,0,2*end,.14,2*hallHalf);
  const gap=-north.z-hallHalf;
  box(g,m.deck,0,-.075,north.z+gap/2,2*opening,.15,gap);
  box(g,m.charcoal,0,h+.07,north.z+gap/2,2*opening,.14,gap);
  const face=(a,b,z)=>{
    if(b-a<.001)return;
    const mid=(a+b)/2;
    box(g,m.wall,mid,h/2,z,b-a,h,.15);
    for(const [y,depth] of [[.19,.22],[.89,.065],[2.87,.154],[3.20,.074]]){
      box(g,y===.89?tone:m.metal,mid,y,z,b-a,depth,.195);
    }
    wall(a,z,b,z,.156);
  };
  for(const s of [-1,1]){
    const x=s*opening;
    box(g,m.wall,x,h/2,north.z+gap/2,.148,h,gap);
    wall(x,-hallHalf,x,north.z,.15);
    box(g,m.metal,x,.26,north.z+gap/2,.204,.212,gap);
    box(g,m.brass,x,2.53,north.z+gap/2,.18,.077,gap);
    box(g,m.bronze,x,1.553,-hallHalf,.136,3.102,.223);
    box(g,tone,x,2.48,-hallHalf,.142,.24,.246);
    const shaft=Math.abs(columnCenters[0]),outer=shaft+1.80;
    if(number<=34||s>0){
      face(...[s*opening,s*(shaft-1.80)].sort((a,b)=>a-b),-hallHalf);
      face(...[s*outer,s*end].sort((a,b)=>a-b),-hallHalf);
      for(const edge of [-1.8,1.8]){
        const side=s*shaft+edge;
        wall(side,-hallHalf,side,-columnSill,.144);
      }
    }else{
      face(-end,-opening,-hallHalf);
      display(g,m,-shaft,-hallHalf+.134,0,'PLANT ACCESS',2.88,m.amber);
    }
    if(bypass&&s>0){
      face(half,cut-bypassPocket,hallHalf);
      face(cut+bypassPocket,end,hallHalf);
    }else{
      face(...[s*half,s*end].sort((a,b)=>a-b),hallHalf);
    }
    if(plant||gallery||bulk){
      const gate=s*(end-.18);
      box(g,m.bronze,gate,(h+soffit)/2,0,.16,h-soffit,2*hallHalf);
      for(const a of [-1,1]){
        box(g,m.bronze,gate,1.56,a*portal,.308,3.12,.156);
        box(g,m.teal,gate,1.597,a*(portal-.085),.261,.203,.023);
      }
      const label=plant?.title??(bulk?'Bulk tanks':number===23?'Air reserves':'Water treatment');
      display(g,m,gate-s*.126,0,-s*Math.PI/2,label,2.825,m.trim);
      display(g,m,gate+s*.126,0,s*Math.PI/2,'LOWER CORE '+number,2.846,tone);
    }else{
      wall(s*end,-hallHalf,s*end,hallHalf,.18);
      box(g,m.wall,s*end,h/2,0,.16,h,2*hallHalf+.148);
      const frame=place(group('Deck register'),{x:s*(end-.115),y:1.75,z:0,angle:-s*Math.PI/2});
      g.add(frame);
      box(frame,m.metal,0,0,0,2.43,2.43,.101);
      box(frame,m.charcoal,0,0,.069,2.21,2.23,.066);
      letters(frame,String(number),tone,1.52,.119,.975,.114);
      letters(frame,'LOWER CORE',m.trim,1.678,-.659,.176,.114);
      for(const a of [-1,1])box(frame,m.bronze,a*1.22,0,0,.134,3.45,.131);
    }
    for(const z of [-1.28,1.28])box(g,m.brass,s*(end+half)/2,.003,z,end-half,.005,.067);
    for(const x of rings(3,1.70,(end+half)/2)){
      for(const z of [-1,1]){
        if(bypass&&s>0&&z>0&&Math.abs(x-cut)<bypassPocket+.069)continue;
        box(g,m.metal,s*x,1.73,z*hallHalf,.132,3.46,.237);
        box(g,m.trim,s*x,2.19,z*(hallHalf-.119),.111,.273,.018);
      }
    }
    box(g,m.charcoal,s*9.18,h-.135,0,.706,.27,2*hallHalf);
    box(g,m.bronze,s*9.18,.002,0,.384,.003,2*hallHalf);
    box(g,m.teal,s*9.18,.006,0,.074,.005,2.50);
    if(plant||gallery||bulk)display(g,m,s*8.94,hallHalf-.12,Math.PI,'LEVEL '+number,2.429,tone);
  }
  box(g,m.metal,0,(h+soffit)/2,-hallHalf,2*opening,h-soffit,.15);
  display(g,m,0,-hallHalf+.127,0,titles[1],2.233,tone);
  for(const x of rings(9,2.34)){
    box(g,m.bronze,x,h-.067,0,.512,.139,3.132);
    box(g,m.luminous,x,h-.148,0,.186,.022,2.68);
  }
  box(g,m.luminous,0,h-.066,-3.845,.217,.074,2.815);
  return batch(g);
}
