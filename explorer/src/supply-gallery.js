import {group,batch,box,slab,rad} from './parts.js';
import {arc,half,atRing,locate} from './ring-layout.js';
import {place} from './express.js';
import {supplyLines} from './supply-lifts.js';
import {distributionRadius,supplyDoors} from './supply-plan.js';
import {letters} from './fronts.js';

const rim=distributionRadius-half;
function beam(g,mat,a,b,y,h,w){
  const [x,z]=a,[u,d]=b;
  box(g,mat,(x+u)/2,y,(z+d)/2,Math.hypot(u-x,d-z)+.008,h,w).rotation.y=Math.atan2(z-d,u-x);
}
function panels(g,m,points,h){
  slab(g,m.deck,points,-.078,.156);
  slab(g,m.charcoal,points,h+.064,.128);
}
function casing(g,m,wall,theta,height){
  // Break the slab and roof around the full travel of the closed car.
  // Continue the raised gallery wall behind the car to either jamb.
  const p=atRing(theta,rim);
  const x=1.834,back=-3.64;
  const end=Math.sqrt(rim**2-x**2)-rim;
  const at=(u,d)=>locate(p,u,d);
  const a=at(-x,back),b=at(x,back);
  for(const [l,r] of [[at(-x,end),a],[a,b],[b,at(x,end)]]){
    beam(g,m.wall,l,r,height/2,height,.16);
    beam(g,m.metal,l,r,.32,.25,.242);
    beam(g,m.bronze,l,r,3.04,.21,.24);
    wall(...l,...r,.20);
  }
  return [a,b];
}

export function gallery(root,m,wall,area){
  const {inside,height:h}=area;
  const g=group(area.name+' · gallery and supports');
  const delta=Math.asin(1.834/rim)/rad;
  const divides=new Set(Array.from({length:240},(_,i)=>i*1.5));
  const openings=supplyLines.map(({theta})=>{
    // The same two vertical planes cross the inside wall at a greater
    // angle. Omit the adjacent radial stations to avoid crossing seams.
    for(const offset of [-1.5,0,1.5])divides.delete(theta+offset);
    for(const s of [-1,1])divides.add(theta+s*delta);
    return {theta,edges:casing(g,m,wall,theta,h)};
  });
  const angles=[...divides,360].sort((a,b)=>a-b);
  const inner=angle=>{
    const opening=openings.find(s=>Math.abs(Math.abs(angle-s.theta)-delta)<1e-6);
    if(!opening)return arc(angle,inside);
    const theta=opening.theta+Math.sign(angle-opening.theta)*Math.asin(1.834/inside)/rad;
    return arc(theta,inside);
  };
  for(let i=1;i<angles.length;i++){
    const a=angles[i-1],b=angles[i];
    const l=inner(a),r=inner(b),u=arc(a,rim),v=arc(b,rim);
    const opening=openings.find(s=>s.theta>a&&s.theta<b);
    panels(g,m,opening?[l,r,opening.edges[1],opening.edges[0]]:[l,r,v,u],h);
    beam(g,m.wall,l,r,h*.5,h,.21);
    wall(...l,...r,.29);
    for(const y of [.31,2.55,h-1.28])beam(g,m.metal,l,r,y,.165,.31);
    if(!opening)beam(g,m.wall,u,v,(3.23+h)/2,h-3.23,.21);
    else beam(g,m.wall,u,v,(3.23+h)/2,h-3.23,.09);
    for(const radius of [inside+1.85,rim-4.89]){
      beam(g,m.bronze,arc(a,radius),arc(b,radius),h-.262,.21,.31);
      beam(g,m.luminous,arc(a,radius),arc(b,radius),h-.381,.04,.18);
      beam(g,m.brass,arc(a,radius),arc(b,radius),.003,.006,.095);
    }
  }
  for(let theta=0;theta<360;theta+=10){
    const reach=rim-inside-(openings.some(o=>o.theta===theta)?3.70:0);
    const truss=place(group('Radial girder'),atRing(theta,inside));
    g.add(truss);
    box(truss,m.bronze,0,h/2,.081,.43,h,.32);
    box(truss,m.charcoal,0,h-.12,reach/2,.36,.234,reach);
    box(truss,m.brass,0,h-.245,reach/2,.26,.036,reach);
    box(truss,m.teal,0,1.96,.247,.305,.57,.048);
    box(truss,m.metal,0,3.31,.22,.65,.17,.22);
  }
  for(const {pose,half:w} of supplyDoors){
    const gate=place(group('Access to '+area.name),pose);
    g.add(gate);
    box(gate,m.charcoal,0,3.036,.058,2*w+.24,.548,.38);
    for(const side of [-1,1]){
      const x=side*w;
      box(gate,m.bronze,x,1.47,.04,.238,2.96,.331);
      box(gate,m.trim,x,2.27,.04,.253,.162,.356);
      wall(...locate(pose,x,-.136),...locate(pose,x,.195),.14);
      const sign=group('Gallery lintel');gate.add(sign);
      sign.rotation.y=side===1?0:Math.PI;
      sign.position.z=.058;
      letters(sign,side===1?'SUPPLY LIFTS':area.name.toUpperCase(),m.trim,3.51,3.05,.191,.203);
    }
  }
  root.add(batch(g));
}
