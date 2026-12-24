import {ops} from './ops-layout.js';
import {streetLifts} from './stage.js';
import {rad} from './parts.js';

export const galleryHeight=3.4;
export const frame={angle:54*rad,radius:112.0,deck:46.1};
export const {edges:[landingA,landingB],center:liftCenter,angle:liftAngle}=streetLifts[0];
export const [eastInner,eastOuter]=streetLifts[1].edges;

export const opsBase=ops.base-frame.deck;
// Navigation indices are independent of the station's printed deck numbers.
export const wardLevel=11,wardFloor=26.70-frame.deck;
export const wardDeckName='Upper Core Level 13';
export const names={0:'Promenade',1:'gallery',3:'Ops',[wardLevel]:wardDeckName+' · Wardroom'};
export const service=bank=>bank?[0,3,wardLevel]:[0,1,3];
export function destination(level,bank,alternate=false){
  if(!alternate)return level?0:bank?3:1;
  return bank?(level===wardLevel?3:wardLevel):(level===3?1:3);
}

function liftBasis(level,bank){
  if(level!==3)return streetLifts[bank];
  return bank?{center:[-ops.liftX,ops.liftZ],angle:-Math.PI/2}:{center:[ops.liftX,ops.liftZ],angle:Math.PI/2};
}
export function liftPoint(u,d,level=0,bank=0){
  const {center:[x,z],angle}=liftBasis(level,bank);
  const c=Math.cos(angle),s=Math.sin(angle);
  return [x+c*u+s*d,z-s*u+c*d];
}
export function liftLocal([x,z],level=0,bank=0){
  const {center,angle}=liftBasis(level,bank);
  const c=Math.cos(angle),s=Math.sin(angle);
  const dx=x-center[0],dz=z-center[1];
  return [c*dx-s*dz,s*dx+c*dz];
}
export function landing(i,bank=0){
  const {center:[x,z],angle}=liftBasis(i,bank);
  if(i===3)return {x,z:z-frame.radius,y:opsBase+ops.wing,angle};
  return {x,z,y:i===wardLevel?wardFloor:i*galleryHeight,angle};
}
// The third supply shaft crosses the straight line between B and Ops.
// Ease inboard before reaching it and follow the same curve in reverse.
function bypass(start,end){
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  return t=>{
    const lerp=k=>start[k]+(end[k]-start[k])*t;
    const z=lerp('z'),run=-z+streetLifts[1].center[1];
    const shift=2.56*ease(run/24)*ease((79-run)/42);
    return {x:lerp('x')-shift,y:start.y,z,angle:lerp('angle')};
  };
}

export function journey(from,to,rider,bank=0){
  if(bank&&(from===1||to===1))throw Error('The direct lift has no gallery landing');
  if(!bank&&(from===wardLevel||to===wardLevel))throw Error('Lift A does not reach '+wardDeckName);
  const a=landing(from,bank),b=landing(to,bank);
  const cross=(from===3)!==(to===3);
  const junction=41.8-frame.deck;
  const path=cross?[a,{...a,y:junction},{...b,y:junction},b]:[a,b];
  const legs=path.slice(1).map((end,i)=>{
    const start=path[i];
    const horizontal=start.x!==end.x;
    const sample=horizontal&&bank?bypass(start,end):null;
    let length=Math.hypot(start.x-end.x,start.y-end.y,start.z-end.z);
    if(sample){
      let last=start;
      length=0;
      for(let i=1;i<=96;i++){
        const p=sample(i/96);
        length+=Math.hypot(p.x-last.x,p.z-last.z);last=p;
      }
    }
    const duration=horizontal?4.9:!cross?2.2+Math.max(0,length-3.4)*.095:Math.max(1.1,Math.sqrt(length)*0.48);
    return {start,end,duration,length,sample};
  });
  return {from,to,rider,bank,legs,t:0,arrived:from===to,total:legs.reduce((n,l)=>n+l.length,0),progress:0};
}

export function advanceTrip(trip,dt){
  trip.t+=dt;
  let t=trip.t,done=0;
  for(const {start,end,duration,length,sample} of trip.legs){
    if(t>=duration){t-=duration;done+=length;continue;}
    const u=t/duration,blend=u*u*(3-2*u);
    trip.progress=(done+length*blend)/trip.total;
    if(sample)return sample(blend);
    const lerp=key=>start[key]+(end[key]-start[key])*blend;
    return {x:lerp('x'),y:lerp('y'),z:lerp('z'),angle:lerp('angle')};
  }
  trip.progress=1;
  trip.arrived=true;
  return trip.legs.at(-1)?.end??landing(trip.to,trip.bank);
}
