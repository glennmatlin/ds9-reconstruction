import {group,box,batch,rad} from './parts.js';
import {arc,radius,half,locate,atRing} from './ring-layout.js';
import {landings} from './hangar-layout.js';
import {housingLinks,innerLane} from './housing-plan.js';
import {jambCuts} from './court-doors.js';
import {barrel} from './annuli.js';
import {bypassRadius} from './ring-plan.js';
import {dressCourt} from './court-details.js';
import {rescueCuts} from './rescue-plan.js';
import {trunkGateCuts} from './trunk-gates.js';

const bend=t=>t*t*(3-2*t);
export function radiusOnFloor(theta){
  const t=(theta+360)%360;
  for(const well of landings){
    const a=t-well.theta;
    if(a< -7.70||a>8.0)continue;
    const k=a< -4.4?(a+7.7)/3.3:a>4.4?(8-a)/3.6:1;
    return radius+(bypassRadius-radius)*bend(k);
  }
  return radius;
}

// Continue round the outside of each launch shaft. Turn out before reaching
// its end wall, with a straight run past both sides of the platform.
export const turns=[0,...landings.flatMap(s=>[s.theta-7.7,s.theta-4.4,s.theta+4.4,s.theta+8]),360];
export function curve(a,b,r,profile=()=>r){
  const dense=profile===radiusOnFloor&&Math.abs(profile(a)-profile(b))>1;
  const count=Math.ceil((b-a)*r*rad/(dense?.76:2.56));
  const bank=(i,d)=>{
    const theta=a+(b-a)*i/count;
    return arc(theta,profile(theta)+d);
  };
  return {r,count,bank};
}

function endCap(g,m,wall,theta){
  const pose=atRing(theta,innerLane),a=locate(pose,0,-half),b=locate(pose,0,half);
  wall(...a,...b,.155);
  box(g,m.wall,pose.x,1.65,pose.z,.142,3.32,2*half+.09).rotation.y=pose.angle;
}

function link(g,m,wall,{theta}){
  const pose=atRing(theta,innerLane+half),length=radius-innerLane-2*half;
  const hall=group('Transverse passage');
  hall.rotation.y=pose.angle;hall.position.set(pose.x,0,pose.z);g.add(hall);
  box(hall,m.deck,0,-.078,length/2,4.12,.15,length+.55);
  box(hall,m.charcoal,0,3.373,length/2,4.12,.14,length+.55);
  for(const s of [-1,1]){
    const u=1.965*s;
    wall(...locate(pose,u,-.055),...locate(pose,u,length+.25),.188);
    box(hall,m.wall,u,1.65,length/2,.161,3.31,length+.49);
    box(hall,m.bronze,u*.955,.26,length/2,.119,.28,length-.015);
    box(hall,m.metal,u*.949,2.86,length/2,.13,.13,length-.02);
  }
  dressCourt(hall,m,wall,pose,length,innerLane+half,radius-half);
}

export function galleries(root,m,wall,area){
  const g=group('Inner galleries '+area.number),caps=group('Cross passages '+area.number);
  root.add(g);
  for(const c of area.inner){
    const entries=area.plots.filter(p=>p.court===c).map(room=>({side:-1,theta:room.theta,half:1.28}));
    entries.push({theta:c.theta,half:1.97,side:1});
    const run=curve(c.lo,c.hi,innerLane);
    barrel(g,m,wall,{...run,cuts:jambCuts(entries,innerLane)});
    endCap(caps,m,wall,c.lo);endCap(caps,m,wall,c.hi);
    link(caps,m,wall,c);
  }
  g.add(batch(caps));
  if(area.number===13)return;
  const boats=area.number===15?rescueCuts('habitat'):[];
  const cuts=jambCuts([...housingLinks(area.level),...trunkGateCuts(area.level),...boats],radius);
  const belt=group('Habitat circuit '+area.number);root.add(belt);
  for(const [i,a] of turns.slice(0,-1).entries()){
    const run=curve(a,turns[i+1],radius,radiusOnFloor);
    barrel(belt,m,wall,{...run,cuts});
  }
}
