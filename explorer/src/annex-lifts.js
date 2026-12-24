import {batch,box,group,slab} from './parts.js';
import {letters} from './fronts.js';
import {atRing,deck,locate,ringLevel} from './ring-layout.js';
import {place,transitCar} from './express.js';
import {liftRecess,shaft,verticalLine} from './stack-lift.js';

export const annexFloors=[
  {level:33,number:10,y:21.98,rim:85.4},
  {level:ringLevel,number:13,y:deck,rim:82.4},
  {level:25,number:16,y:-25.60,rim:91.1},
  {level:35,number:17,y:-30.10,rim:82.2},
  {level:36,number:18,y:-34.60,rim:82.2}
];

const bearings=[33.75,146.25,270];
const faceRadius=86.06,half=1.72,skin=.15;
const start=liftRecess-.024;
const edge=(rim,u)=>faceRadius-Math.sqrt(rim*rim-u*u);

export const annexCuts=bearings.map(theta=>({theta,side:1,half}));
export const annexLines=bearings.map((theta,i)=>{
  const title='Annex lift '+(i+1);
  const pose=atRing(theta,faceRadius);
  pose.angle+=Math.PI;
  return verticalLine(theta,26+i,title,title.toUpperCase(),pose,annexFloors);
});

function strip(g,m,x,a,b,y,h,w){
  box(g,m,x,y,(a+b)/2,w,h,b-a);
}

function spur(m,wall,stop,floor,title){
  const {rim}=floor;
  const g=group(title+' · '+stop.name+' spur');
  const boundary=[[-half,start],[half,start],[half,edge(rim,half)+.12],
    [0,edge(rim,0)+.12],[-half,edge(rim,-half)+.12]];
  slab(g,m.deck,boundary,-.073,.152);
  slab(g,m.charcoal,boundary,3.371,.141);

  for(const side of [-1,1]){
    const x=side*half,outer=x+side*skin,end=edge(rim,x);
    slab(g,m.wall,[[x,start],[outer,start],[outer,edge(rim,outer)],[x,end]],1.65,3.30);
    strip(g,m.charcoal,x+side*.014,start,end-.012,.14,.24,.049);
    strip(g,m.bronze,x+side*.012,start,end-.012,2.728,.141,.055);
    strip(g,m.brass,x-side*.061,start,end-.045,.009,.007,.052);
    wall(...locate(stop,x,start),...locate(stop,x,end),.120);
    if(end<1.25)continue;
    for(const t of [.27,.71]){
      const d=start+(end-start)*t;
      box(g,m.bronze,x-side*.046,1.61,d,.109,3.22,.146);
      box(g,m.teal,x-side*.108,1.707,d,.025,.195,.106);
    }
  }

  const end=edge(rim,0);
  if(end>=1.25){
    const z=start+(end-start)*.55;
    box(g,m.charcoal,0,3.17,z,3.40,.223,.226);
    box(g,m.luminous,0,3.037,z,1.94,.042,.166);
    const sign=group('Annex passage sign');
    sign.position.set(0,2.865,z+.129);g.add(sign);
    box(sign,m.bronze,0,0,0,2.63,.278,.079);
    box(sign,m.glassDark,0,0,.053,2.55,.218,.046);
    letters(sign,title.toUpperCase(),m.trim,2.30,.003,.153,.081);
  }
  return place(batch(g),stop.world);
}

export function annexLifts(root,m,walls){
  const station=group('Annex lift shafts and landings');root.add(station);
  return annexLines.map(line=>{
    station.add(shaft(m,line,annexFloors));
    for(const stop of line.stops){
      // The open Level 16 tank gallery meets the shaft's fixed sill.
      if(stop.level===25)continue;
      station.add(spur(m,walls[stop.level],stop,annexFloors[stop.index],line.name));
    }
    return transitCar(station,m,line,stop=>walls[stop.level]);
  });
}
