import {box,group,batch,rad} from './parts.js';
import {plate,beam} from './service-shell.js';
import {letters} from './fronts.js';
import {lookoutStair,stairHigh,stairLow,stairRadius,stairRise} from './lookout-stair.js';
import {around,guardRadius,lightRail,lookoutPanes,terminus} from './lookout-plan.js';

const turn=2*Math.PI;
const halfSteps=60;
const entry=Math.acos(stairHigh/stairRadius),exit=Math.acos(stairLow/stairRadius);

// The floor and soffit follow the same straight cut as the top landing.
// Inserting extra vertices here would turn the threshold into an arc.
function stations(){
  const angles=[terminus,entry,exit,turn-exit,turn-entry,turn-terminus];
  for(let i=2;i<2*halfSteps-1;i++){
    const a=i*Math.PI/halfSteps,b=Math.min(a,turn-a);
    if(b>entry-.006&&b<exit+.006)continue;
    angles.push(a);
  }
  return angles.sort((a,b)=>a-b);
}

function radial(g,m,a,r,y,width,height,depth){
  const [x,z]=around(a,r);
  const p=box(g,m,x,y,z,width,height,depth);
  p.rotation.y=a;return p;
}

function directions(g,m,a,label){
  const n=group(label);
  const [x,z]=around(a,stairRadius+.165);
  g.add(n);n.rotation.y=a;n.position.set(x,1.75,z);
  box(n,m.charcoal,0,0,0,2.89,.65,.09);
  box(n,m.metal,0,-.21,.055,2.6,.034,.035);
  letters(n,label,m.trim,2.61,0,.18,.061);
}

export function observationGallery(root,m,wall){
  for(const sign of [-1,1])lookoutStair(root,m,wall,sign);
  const room=group('Observation gallery');
  const angles=stations();
  const footprint=r=>angles.map(a=>around(a,stairRadius)).concat(
    angles.toReversed().map(a=>around(a,r)));
  plate(room,m.deck,footprint(70.55),[],0,.15);
  plate(room,m.charcoal,footprint(68.44),[],3.16,.14);
  for(let i=1;i<angles.length;i++){
    const a=angles[i-1],b=angles[i],c=(a+b)/2;
    const p=around(a,stairRadius),q=around(b,stairRadius);
    const s=around(a,guardRadius),t=around(b,guardRadius);
    const u=Math.min(c,turn-c);
    if(u<entry||u>exit){
      wall(...p,...q,.122);
      beam(room,m.wall,p,q,1.51,.21,3.04);
      beam(room,m.bronze,p,q,.26,.28,.29);
      beam(room,m.metal,p,q,2.64,.23,.14);
      beam(room,m.charcoal,p,q,2.87,.44,.32);
    }
    wall(...s,...t,.082);
    beam(room,m.charcoal,s,t,.18,.35,.36);
    beam(room,m.bronze,s,t,.95,.113,.087);
    beam(room,m.metal,s,t,.52,.064,.05);
    beam(room,m.bronze,around(a,62.85),around(b,62.85),.003,.088,.006);
    beam(room,m.metal,around(a,66.9),around(b,66.9),.003,.086,.006);
    beam(room,m.bronze,around(a,67.64),around(b,67.64),2.937,.13,.168);
    beam(room,m.metal,around(a,lightRail),around(b,lightRail),3.006,.57,.04);
  }
  for(const a of [terminus,turn-terminus]){
    const p=around(a,stairRadius),q=around(a,guardRadius);
    wall(...p,...q,.12);
    beam(room,m.wall,p,around(a,68.84),1.51,.20,3.04);
    beam(room,m.metal,p,q,.25,.32,.35);
    beam(room,m.bronze,p,q,2.66,.33,.105);
  }
  for(const [i,a] of lookoutPanes.entries()){
    // Each rail upright sits beside its window. The approach to every
    // pane stays clear on both sides of the brass floor inlay.
    for(const sign of [-1,1])radial(room,m.metal,a+sign*.033,guardRadius,.51,.088,.96,.096);
    radial(room,m.charcoal,a,lightRail,2.972,2.56,.085,.61);
    radial(room,m.luminous,a,lightRail,2.917,2.34,.054,.215);
    if(i===0)continue;
    const joint=(lookoutPanes[i-1]+a)/2;
    wall(...around(joint,67.80),...around(joint,68.17),.16);
    radial(room,m.charcoal,joint,67.97,1.56,.395,3.12,.49);
    radial(room,m.bronze,joint,67.72,1.60,.193,2.83,.078);
    const brace=radial(room,m.metal,joint,67.31,2.671,.37,1.12,.275);
    brace.rotation.order='YXZ';brace.rotation.x=-.90;
    radial(room,m.metal,joint,65.01,2.917,.398,.213,5.85);
    radial(room,m.tile,joint,65.06,.003,.04,.006,5.81);
    const k=Math.min(joint,turn-joint);
    if(k<entry-.043||k>exit+.043){
      wall(...around(joint,61.83),...around(joint,62.20),.16);
      radial(room,m.bronze,joint,62.06,1.5,.38,3.03,.42);
      radial(room,m.wall,joint,62.28,1.64,.256,2.55,.043);
      radial(room,m.teal,joint,62.31,1.91,.08,.31,.048);
    }
  }
  for(const sign of [-1,1]){
    directions(room,m,sign*20*rad,'LIFT C');
    directions(room,m,sign*34*rad,'LEVEL 5');
  }
  const assembly=batch(room);
  assembly.position.y=stairRise;
  root.add(assembly);
}
