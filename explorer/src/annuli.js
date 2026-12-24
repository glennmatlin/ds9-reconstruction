import {batch,box,group,put,slab} from './parts.js';
import {arch} from './ribs.js';
import {arrivalCut} from './arrival-plan.js';
import {annexCuts} from './annex-lifts.js';
import {inwardPads} from './cargo-transport-plan.js';
import {housingLinks} from './housing-plan.js';
import {rescueCuts} from './rescue-plan.js';
import {jambCuts,clearSpan,underGate} from './court-doors.js';
import {half,radius,locate,ringLevel} from './ring-layout.js';
import {bayApproach,circuits,stretches,coreRadius,dockingRadius} from './ring-plan.js';

function edge(g,mat,[x,z],[a,b],y,h,w){
  const o=box(g,mat,(x+a)/2,y,(z+b)/2,Math.hypot(x-a,z-b)+.009,h,w);
  o.rotation.y=Math.atan2(z-b,a-x);
}
function floor(g,m,outline){
  slab(g,m.deck,outline,-.075,.15);
  slab(g,m.charcoal,outline,3.37,.14);
}
function boundary(g,m,wall,p,q){
  wall(...p,...q,.365);
  edge(g,m.wall,p,q,1.65,3.32,.124);
  edge(g,m.bronze,p,q,.31,.24,.194);
  edge(g,m.metal,p,q,2.82,.14,.218);
}

const transferDoors=jambCuts(housingLinks(ringLevel),radius);
const annexDoors=jambCuts([...annexCuts,arrivalCut,...rescueCuts('lower')],coreRadius);
const dockingDoors=jambCuts([...inwardPads,...rescueCuts('docking')],dockingRadius);
function openings(r){
  return r===coreRadius?annexDoors:r===radius?transferDoors:r===dockingRadius?dockingDoors:undefined;
}
export function barrel(root,m,wall,{r,count,bank,cuts=openings(r)}){
  const trim=r===dockingRadius?m.rust:r===radius?m.teal:m.brass;
  // Short runs stay independently cullable, even on the 4 km outer rim.
  const blocks=Math.ceil(count/34);
  for(let k=0;k<blocks;k++){
    const run=group(root.name+' · bay '+(root.children.length+1));
    const lo=Math.round(k*count/blocks),hi=Math.round((k+1)*count/blocks);
    for(let i=lo;i<hi;i++){
      floor(run,m,[bank(i,-half),bank(i+1,-half),bank(i+1,half),bank(i,half)]);
      for(const s of [-1,1]){
        const a=bank(i,s*half),b=bank(i+1,s*half);
        for(const [p,q] of clearSpan(a,b,s,cuts))boundary(run,m,wall,p,q);
        edge(run,m.brass,bank(i,s*1.54),bank(i+1,s*1.54),.004,.007,.073);
      }
      const [x,z]=bank(i,0),[a,b]=bank(i+1,0);
      const d=Math.hypot(a-x,b-z);
      if(i%2===0&&!underGate([x,z],[a,b],cuts)){
        // The arch sits normal to the route through a bend. The structural
        // width of a sloping approach is the lane's clear perpendicular span.
        const turn=Math.atan2(z-b,a-x);
        const [u,v]=bank(i,half),[p,q]=bank(i,-half);
        const depth=Math.abs((a-x)*(v-q)-(b-z)*(u-p))/d;
        const rib=group('Pressure rib');
        rib.position.set((x+a)/2,0,(z+b)/2);
        rib.rotation.y=turn;rib.scale.z=depth/(2*half);
        put(rib,arch,m.charcoal);
        for(const s of [-1,1])box(rib,trim,0,2.15,s*2.113,.162,.14,.086);
        box(rib,m.luminous,0,2.952,0,.26,.083,1.594);
        run.add(rib);
      }
    }
    root.add(batch(run));
  }
}

function junction(g,m,wall,node){
  const {pose,r,w,stop}=node;
  if(w){
    const p=(u,d)=>locate(pose,u,d-half);
    floor(g,m,[p(-w,-half),p(w,-half),p(w,half),p(-w,half)]);
    const bank=node.inward?half:-half;
    const gaps=openings(r);
    for(const [a,b] of clearSpan(p(-w,bank),p(w,bank),Math.sign(bank),gaps))boundary(g,m,wall,a,b);
    for(const s of [-1,1])edge(g,m.brass,p(-w,s*1.54),p(w,s*1.54),.004,.007,.073);
    const n=Math.floor(w/1.92);
    for(let j=-n;j<=n;j++){
      const [x,z]=p(j*3.4,0);
      box(g,m.luminous,x,3.24,z,.18,.087,3.76).rotation.y=pose.angle;
    }
    return;
  }
  // Full crossings already own their rectangular intersection in the spoke.
  if(!node.port&&!stop)return;
  const p=(a,b)=>locate(pose,a,b);
  const a=r-half,b=node.rout+half;
  floor(g,m,[p(a,-half),p(b,-half),p(b,half),p(a,half)]);
  boundary(g,m,wall,p(a,-half),p(a,half));
  const [x,z]=p(r,0);
  box(g,m.luminous,x,3.24,z,.62,.085,3.06).rotation.y=pose.angle;
  if(stop){
    boundary(g,m,wall,p(b,-half),p(b,half));
    boundary(g,m,wall,p(r+half,half),p(b,half));
    boundary(g,m,wall,p(r+half,-half),p(b-2*half,-half));
    const [u,v]=p(node.rout,0);
    box(g,m.luminous,u,3.24,v,3.06,.085,.62).rotation.y=pose.angle;
  }
}

export function annuli(root,m,wall){
  for(const circuit of circuits){
    const ring=group(circuit.name),joins=group(circuit.name+' · junctions');
    for(const node of circuit.nodes){
      junction(joins,m,wall,node);
      if(node.stop)barrel(ring,m,wall,bayApproach(node));
    }
    for(const run of stretches(circuit))barrel(ring,m,wall,run);
    ring.add(batch(joins));
    root.add(ring);
  }
}
