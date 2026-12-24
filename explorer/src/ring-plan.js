import {MathUtils} from 'three';
import {axis,spokes,arc,half,home,locate,radius} from './ring-layout.js';
import {rad} from './parts.js';
import {landings,bayGate} from './hangar-layout.js';
import {family} from './family-plan.js';
import {ventralSites} from './ventral-plan.js';
import {dockRooms,freightDoor,inspectionSite} from './freight-plan.js';
import {atRing} from './ring-layout.js';
import {serviceLines} from './service-plan.js';
import {secondaryPorts} from './port-layout.js';

export const coreRadius=80,dockingRadius=638,innerRadius=265.7,bypassRadius=281.4;
export const ringNames=['Core circuit','Habitat circular corridor','Docking circuit'];
export const ringRadii=[coreRadius,radius,dockingRadius];

export const constant=r=>()=>r;
const ease=(a,b,r,s)=>t=>MathUtils.lerp(r,s,MathUtils.smoothstep(t,a,b));
export const bypass=theta=>theta-6.9;
export const habitatSectors=landings.flatMap(({theta},i)=>{
  const start=bypass(theta),turn=theta+4.3,end=theta+8;
  return [
    [i?landings[i-1].theta+8:0,start,constant(radius)],
    [start,turn,constant(bypassRadius)],
    [turn,end,ease(turn,end,bypassRadius,radius),.036]
  ];
});
habitatSectors.push(
  [landings.at(-1).theta+8,350.8,constant(radius)],
  [350.8,356,ease(350.8,356,radius,innerRadius),.052],
  [356,360,constant(innerRadius)]
);
export function beltRadius(theta){
  return habitatSectors.find(([,end])=>theta<end)?.[2](theta)??innerRadius;
}

// At an actual junction we meet a straight wall exactly. A tangent cut
// across a 4.8 m radial lane is slightly different from an angular sector.
function crossing(pose,r,rin=r,rout=r){
  const {theta}=pose;
  const side=(d,sign)=>locate(pose,(sign<0?rout:rin)+d,sign*half);
  return {
    theta,pose,r,rin,rout,join:true,
    start:theta-Math.asin(half/rin)/rad,end:theta+Math.asin(half/rout)/rad,
    before:d=>side(d,1),after:d=>side(d,-1),
    through:[side(0,1),locate(pose,rin,0),...(rin===rout?[]:[locate(pose,rout,0)]),side(0,-1)]
  };
}
function frontage(pose,w,r=radius){
  const theta=pose.angle/rad-90;
  const angle=Math.atan(w/(r+half))/rad;
  const sill=(x,d)=>locate(pose,x,d-half);
  return {theta,pose,r,w,start:theta-angle,end:theta+angle,
    before:d=>sill(-w,d),after:d=>sill(w,d),
    through:[sill(-w,0),sill(0,0),sill(w,0)]};
}
function landingFork(stop){
  const gate=axis(bypass(stop.theta));
  return {...crossing(gate,radius,radius,bypassRadius),stop};
}
function features(r){
  const nodes=spokes.filter(s=>r!==dockingRadius||s.primary)
    .map(s=>crossing(s,r,r===radius&&s.theta===0?innerRadius:r));
  if(r===coreRadius)for(const line of serviceLines){
    const node=frontage(atRing(line.theta,r+half),line.width/2,r);
    nodes.push({...node,inward:true});
  }
  if(r===radius)nodes.push(frontage(home,7.68),frontage(family,7.27),...landings.map(landingFork));
  if(r===dockingRadius)nodes.push(...secondaryPorts.map(s=>({...crossing(s,r),port:s})),
    ...[...dockRooms.slice(0,-1),inspectionSite,...ventralSites].map(room=>({...frontage(room.pose,freightDoor,r),room})));
  return nodes.sort((a,b)=>a.theta-b.theta);
}
export const circuits=ringRadii.map((r,i)=>({r,name:ringNames[i],nodes:features(r)}));

// Every span has two banks. Independent end functions also let the last
// span meet an existing flat door face without a crack or a duplicate deck.
export function span(r,start,end,from,to,at=r===radius?beltRadius:constant(r)){
  const angular=(end-start)*rad*r;
  const count=Math.max(1,Math.ceil(angular/(r===coreRadius?1.88:2.56)));
  function bank(i,d){
    if(i===0)return from(d);
    if(i===count)return to(d);
    const t=start+(end-start)*i/count;
    return arc(t,at(t)+d);
  }
  return {r,start,end,count,bank};
}
export function stretches({r,nodes}){
  return nodes.map((a,i)=>{
    const b=nodes[(i+1)%nodes.length];
    return span(r,a.end,b.start+(i===nodes.length-1?360:0),a.after,b.before);
  });
}
export function bayApproach({theta,pose,stop}){
  const angle=stop.theta+Math.asin(bayGate/radius)/rad;
  return span(radius,theta+Math.asin(half/radius)/rad,angle,
    d=>locate(pose,radius+d,-half),
    d=>locate(stop.pose,bayGate,Math.sqrt((radius+d)**2-bayGate**2)-260.56),constant(radius));
}
export function circuitPath(circuit){
  const path=[];
  for(const [i,{bank,count}] of stretches(circuit).entries()){
    path.push(...circuit.nodes[i].through);
    for(let j=1;j<count;j++)path.push(bank(j,0));
  }
  path.push(path[0]);
  return path;
}
