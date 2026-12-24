import {batch,box,group} from './parts.js';
import {letters} from './fronts.js';
import {inspectionSite as site} from './freight-plan.js';

// The transfer aisle continues to the large outboard bay. The walkable
// zone runs through both scanner frames to the gallery stair.
export function inspectionAisle(m,wall){
  const g=group(site.id),{halfWidth:w,depth:length}=site;
  const floor=(x,y,z,dx,h,d,mat)=>box(g,mat,x,y,z,dx,h,d);
  floor(0,-.09,length/2,2*w,.18,length,m.deck);
  floor(0,4.52,length/2,2*w,.34,length,m.charcoal);
  for(const s of [-1,1]){
    const x=s*(w-.1);
    floor(x,2.21,length/2,.2,4.42,length,m.wall);
    wall(x,.10,x,length-.10,.15);
    for(const z of [.1,length-.1]){
      const cx=s*(w+2.10)/2;
      floor(cx,1.65,z,w-2.1,3.3,.2,m.metal);
      wall(s*2.13,z,x,z,.105);
    }
    for(const t of [2,6.9,11.9,16.9,22.5,27.5,32.5,37.4]){
      floor(s*3.97,2.12,t,.58,4.24,.48,m.charcoal);
      floor(s*3.658,1.86,t,.045,2.46,.4,m.bronze);
      wall(s*3.92,t-.26,s*3.92,t+.26,.29);
      const knee=floor(s*3.34,3.72,t,.42,1.95,.48,m.charcoal);
      knee.rotation.z=s*.81;
      floor(s*1.69,4.18,t,3.4,.43,.50,m.charcoal);
      floor(s*1.30,3.963,t,1.85,.02,.38,m.trim);
    }
    floor(s*1.75,.005,length/2,.067,.01,length,m.brass);
    // Sealed inspection desks occupy recesses on opposite sides.
    for(const z of (s<0?[9.38,25.19]:[14.4,29.98])){
      floor(s*3.36,.48,z,1.82,.96,3.81,m.rust);
      floor(s*3.35,1.02,z,1.89,.12,3.92,m.bronze);
      floor(s*3.75,1.61,z,.21,1.03,3.26,m.charcoal);
      floor(s*3.621,1.68,z,.055,.74,2.94,m.glassDark);
      floor(s*3.385,2.77,z,1.80,.19,3.94,m.charcoal);
      for(const k of [-1,1])floor(s*3.12,1.844,z+k*1.81,.138,1.81,.12,m.metal);
      wall(s*3.27,z-1.17,s*3.27,z+1.17,.93);
    }
  }
  for(const z of [5.1,34.28]){
    for(const s of [-1,1]){
      floor(s*2.38,1.97,z,.514,3.94,1.27,m.metal);
      wall(s*2.38,z-.55,s*2.38,z+.55,.306);
      for(const t of [-1,1])floor(s*2.38,1.91,z+t*.557,.559,3.82,.147,m.charcoal);
      for(let i=0;i<10;i++)floor(s*2.114,.438+i*.256,z,.021,.163,.86,m.glassDark);
    }
    floor(0,3.657,z,4.72,.70,1.27,m.charcoal);
    floor(0,3.281,z,3.86,.067,.413,m.metal);
    floor(0,.008,z,4.22,.016,1.19,m.tile);
  }
  for(const [z,title] of [[.19,'FREIGHT INSPECTION'],[length-.12,'CARGO BAY FOUR']]){
    floor(0,3.843,z,4.20,1.086,.24,m.wall);
    const plate=group(title);
    plate.position.set(0,3.774,z-.121);
    plate.rotation.y=Math.PI;
    g.add(plate);
    box(plate,m.charcoal,0,0,0,4.11,.583,.027);
    letters(plate,title,m.trim,3.67,0,.198,.018);
  }
  return batch(g);
}
