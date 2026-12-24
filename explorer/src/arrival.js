import {batch,box,group,slab} from './parts.js';
import {letters} from './fronts.js';
import {airlock} from './stage.js';
import {place,transitCar} from './express.js';
import {shaft} from './stack-lift.js';
import {arrivalFloors,arrivalLine,arrivalRun,lockCenter,start,towardCore,vestibule,width} from './arrival-plan.js';

function beam(root,m,[x,z],[a,b],y,h,w){
  const length=Math.hypot(a-x,b-z);
  const part=box(root,m,(x+a)*.5,y,(z+b)*.5,length+.003,h,w);
  part.rotation.y=Math.atan2(z-b,a-x);
  return part;
}

function placard(root,m,text,x,z,y,angle){
  const p=group(text+' marker');root.add(p);
  p.rotation.y=angle;p.position.set(x,y,z);
  box(p,m.bronze,0,0,0,2.16,.395,.142);
  box(p,m.glassDark,0,0,.073,2.034,.296,.019);
  letters(p,text,m.trim,1.90,0,.164,.088);
}

// The square Stage 17 vestibule retains its two original public faces.
// The c-d edge now leads on to the transfer lobby behind the set.
function opening(g,m,wall){
  const [,,a,b]=airlock;
  const [x,z]=lockCenter;
  const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const w=Math.hypot(b[0]-a[0],b[1]-a[1])/2;
  const frame=group('West airlock return');
  frame.position.set(x,0,z);frame.rotation.y=angle;g.add(frame);
  const limit=.92;
  for(const side of [-1,1]){
    const corner=side<0?a:b;
    wall(...corner,x+side*limit*Math.cos(angle),z-side*limit*Math.sin(angle),.108);
    const span=w-limit;
    box(frame,m.rust,side*(w+limit)*.5,1.56,0,span,3.14,.184);
    box(frame,m.charcoal,side*(limit+.066),1.25,0,.138,2.54,.266);
    box(frame,m.bronze,side*(limit+.22),1.43,0,.14,2.88,.226);
    box(frame,m.trim,side*(limit+.03),1.29,0,.029,1.95,.286);
    for(let i=0;i<5;i++)box(frame,m.metal,side*(limit+.29),.18+i*.115,0,.31,.044,.245);
    box(frame,m.rust,side*.83,2.41,0,.54,.192,.253).rotation.z=-side*.81;
  }
  box(frame,m.wall,0,2.815,0,w*2,.628,.226);
  box(frame,m.bronze,0,2.479,0,1.82,.12,.272);
  box(frame,m.brass,0,.004,0,1.86,.013,.211);
  placard(frame,m,'PROMENADE',0,-.175,2.852,Math.PI);
  placard(frame,m,'CORE TRANSFER',0,.175,2.852,0);
}

function lobby(m,wall){
  const g=group('Arrival concourse');
  slab(g,m.deck,vestibule,-.092,.184);
  slab(g,m.charcoal,vestibule,3.218,.196);
  for(let i=0;i<vestibule.length-1;i++){
    if(i===3)continue;
    const a=vestibule[i],b=vestibule[i+1];
    wall(...a,...b,.153);
    beam(g,m.wall,a,b,1.57,3.16,.138);
    for(const h of [.178,2.773])beam(g,m.bronze,a,b,h,.199,.204);
    beam(g,m.amber,a,b,2.586,.051,.173);
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.24);
    for(let j=1;j<n;j++){
      const x=a[0]+j/n*(b[0]-a[0]),z=a[1]+j/n*(b[1]-a[1]);
      box(g,m.charcoal,x,1.463,z,.081,2.926,.174).rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
    }
  }
  opening(g,m,wall);
  for(const [x,z,angle] of [[-19.17,.14,.057],[-21.19,-.82,-.665],[-22.28,-2.9,-1.056],[-23.71,-4.78,-.507],[-25.42,-5.57,-.23]]){
    box(g,m.rust,x,3.04,z,1.443,.171,.62).rotation.y=angle;
    box(g,m.luminous,x,2.95,z,1.317,.043,.35).rotation.y=angle;
  }
  return batch(g);
}

function passage(m,wall){
  const g=group('Core arrival passage'),end=arrivalRun;
  // Overlap only the underside of the annulus at the final joint.
  const run=[[-width,start],[width,start],[width,end+.062],[0,end+.062],[-width,end+.062]];
  slab(g,m.deck,run,-.083,.169);
  slab(g,m.charcoal,run,3.383,.166);
  const bays=8,pitch=(end-start)/bays;
  for(const side of [-1,1]){
    const x=width*side;
    wall(...towardCore(start,x),...towardCore(end+.017,x),.185);
    box(g,m.wall,x+side*.077,1.65,(start+end)/2,.156,3.302,end-start+.025);
    for(const h of [.178,2.695])box(g,m.bronze,x, h,(start+end)/2,.136,.136,end-start);
    box(g,m.brass,x*.799,.009,(start+end)/2,.042,.007,end-start);
  }
  for(let i=0;i<bays;i++){
    const z=start+pitch*(i+.5);
    for(const s of [-1,1]){
      box(g,m.metal,1.66*s,1.63,z,.182,3.28,.234);
      box(g,m.teal,1.554*s,1.56,z,.035,.72,.144);
      box(g,m.bronze,1.39*s,2.928,z,.86,.194,.259).rotation.z=-s*.785;
      box(g,m.wall,1.708*s,1.405,z+pitch*.247,.069,1.77,pitch*.34);
      box(g,m.charcoal,1.679*s,.571,z+pitch*.247,.041,.117,pitch*.335);
    }
    box(g,m.charcoal,0,3.201,z,3.4,.187,.312);
    box(g,m.luminous,0,3.090,z,1.815,.047,.234);
    box(g,m.bronze,0,.006,z,3.31,.007,.082);
    if(i===0||i===bays-1){
      placard(g,m,'CORE CIRCUIT',0,z-.144,2.826,Math.PI);
      placard(g,m,'ARRIVAL LIFT',0,z+.144,2.826,0);
    }
  }
  return place(batch(g),arrivalLine.stops[1].world);
}

export function buildArrival(root,network,m,ground,outer){
  root.add(lobby(m,ground));
  const g=group('Promenade arrival connection');
  network.add(g);
  g.add(shaft(m,arrivalLine,arrivalFloors),passage(m,outer));
  return transitCar(g,m,arrivalLine,s=>s.index?outer:ground);
}
