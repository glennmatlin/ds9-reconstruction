import {CylinderGeometry,MathUtils,RingGeometry} from 'three';
import {ascent} from './hangar-layout.js';
import {batch,box,group,put,slab} from './parts.js';
import {sill} from './runabout.js';

const sump=-5.50,skid=1.725;
const shaftBase=sump+.24,headHeight=.30;
const parkedHeight=-sill-skid;
const sleeveLength=parkedHeight-headHeight-shaftBase;
const stages=17;
const outerStep=.028;

function roundTube(g,m,x,z,r,h){
  put(g,new CylinderGeometry(r,r,h,12,1,true),m,x,h/2,z);
}

function flange(g,m,x,y,z,inner,outer){
  const ring=new RingGeometry(inner,outer,12).rotateX(-Math.PI/2);
  put(g,ring,m,x,y,z);
}

function tube(g,m,w,d,length){
  const t=.032;
  for(const s of [-1,1]){
    box(g,m,s*(w-t)/2,length/2,0,t,length,d);
    box(g,m,0,length/2,s*(d-t)/2,w-2*t,length,t);
  }
}

function verticalStages(root,m,sites,wide){
  const shaft=group('Telescoping guide columns and central mast');
  root.add(shaft);
  return Array.from({length:stages},(_,i)=>{
    const sleeve=group('Vertical guide sleeve '+(i+1));
    const r=(wide?.70:.62)-outerStep*i;
    for(const [x,z] of sites){
      roundTube(sleeve,i%3===1?m.trim:m.metal,x,z,r,sleeveLength);
      flange(sleeve,m.charcoal,x,sleeveLength,z,r-.024,r+.017);
      if(i===0){
        roundTube(sleeve,m.bronze,x,z,r+.034,.12);
        flange(sleeve,m.metal,x,.12,z,r,r+.034);
      }
    }
    const w=(wide?3.38:2.96)-i*.118,d=(wide?2.20:1.98)-i*.087;
    tube(sleeve,m.metal,w,d,sleeveLength);
    for(const s of [-1,1]){
      box(sleeve,m.charcoal,s*(w-.038)/2,sleeveLength-.050,0,.049,.098,d+.024);
      box(sleeve,i%4?m.bronze:m.trim,0,sleeveLength-.042,s*(d-.023)/2,w-.10,.083,.042);
    }
    const mesh=batch(sleeve);
    shaft.add(mesh);
    return mesh;
  });
}

function plinth(root,m,sites,span){
  const base=group('Sump bearing plinth');
  for(const z of [-7,7]){
    box(base,m.charcoal,0,sump+.11,z,2*span+.50,.22,1.77);
    box(base,m.metal,0,sump+.222,z,2*span+.38,.20,1.46);
  }
  const spread=span*.809,edge=span*.76;
  const outline=[[-edge,-2.65],[edge,-2.65],[spread,-1.98],[spread,1.98],
    [edge,2.65],[-edge,2.65],[-spread,1.98],[-spread,-1.98]];
  slab(base,m.charcoal,outline,sump+.17,.34);
  for(const side of [-1,1]){
    const x=side*(span*.62);
    box(base,m.metal,x,sump+.43,0,span*.21,.26,4.17);
    box(base,m.bronze,0,sump+.254,side*2.26,span*1.34,.12,.35);
    box(base,m.amber,side*(span*.39),sump+.33,-2.26,.88,.032,.057);
  }
  for(const [x,z] of sites){
    box(base,m.bronze,x,shaftBase+.06,z,1.74,.34,1.55);
    for(const dx of [-.68,.68])box(base,m.charcoal,x+dx,shaftBase+.245,z,.17,.037,.21);
  }
  root.add(batch(base));
}

function headFrame(root,m,sites,span){
  const frame=group('Platform skid seats');
  for(const z of [-7,7]){
    box(frame,m.charcoal,0,-.163,z,2*span+.90,.274,1.55);
    box(frame,m.metal,0,-.08,z,2*span+.72,.16,1.27);
  }
  for(const x of [-span*.64,0,span*.64]){
    box(frame,m.charcoal,x,-.163,0,x?.92:2.76,.274,13.1);
    box(frame,m.bronze,x,-.32,0,.83,.07,11.8);
  }
  for(const [x,z] of sites){
    box(frame,m.metal,x,-.112,z,1.67,.224,1.66);
    box(frame,m.bronze,x,-.286,z,1.37,.129,1.36);
  }
  const mesh=batch(frame);
  root.add(mesh);
  return mesh;
}

function link(root,m,station,z,x0,x1,collapsed){
  const frame=group(station+' telescoping web');
  root.add(frame);
  const length=Math.hypot(x1-x0,collapsed);
  const pieces=Array.from({length:3},(_,i)=>{
    const part=group('Nested web section '+(i+1));
    const w=1.04-i*.19,d=.79-i*.15;
    tube(part,i===0?m.metal:m.trim,w,d,length);
    for(const s of [-1,1]){
      box(part,m.charcoal,0,length*.51,s*d/2,w*.62,length*.83,.035);
      box(part,m.bronze,s*w*.36,length*.51,s*d*.51,.069,length*.74,.028);
      box(part,m.metal,0,length-.05,s*(d-.04)/2,w-.12,.10,.045);
    }
    const mesh=batch(part);
    frame.add(mesh);
    return mesh;
  });
  return (a,b)=>{
    frame.position.set(x0,a,z);
    frame.rotation.z=-Math.atan2(x1-x0,b-a);
    const travel=(Math.hypot(x1-x0,b-a)-length)/2;
    for(const [i,part] of pieces.entries()){
      part.position.y=travel*i;
      part.visible=i===0||travel>.008;
    }
  };
}

export function bayHoist(g,m,variant){
  if(variant!==1&&variant!==2)throw new RangeError('Unknown bay hoist variant '+variant);
  // Manual p.142 shows the Type 2 hourglass web and four side guides.
  // The Type 1 cutaway omits the deployed support, so its web is narrower.
  const wide=variant===2,root=group('Type '+variant+' elevator hoist');
  g.add(root);
  const span=wide?11.55:10.22;
  const sites=[-span,span].flatMap(x=>[-7,7].map(z=>[x,z]));
  const web=wide?8.72:7.43,waist=wide?1.57:1.42;
  const footY=sump+.64;
  const collapsed=(parkedHeight-.63-footY)/2;
  plinth(root,m,sites,span);
  const frame=headFrame(root,m,sites,span);
  const sleeves=verticalStages(root,m,sites,wide);
  const lower=[],upper=[];
  // Stagger the lower and upper webs on separate pivot planes so they
  // can nest across the same X span when the elevator is parked.
  for(const s of [-1,1])for(const axis of [-1,1]){
    lower.push(link(root,m,'Lower',s*1.29,axis*web,axis*waist,collapsed));
    upper.push(link(root,m,'Upper',s*2.24,axis*waist,axis*web,collapsed));
  }
  const saddle=group('Mid-height web crosshead');
  box(saddle,m.charcoal,0,0,0,2*waist+.77,.32,5.27);
  for(const side of [-1,1]){
    box(saddle,m.bronze,side*waist,.007,0,.65,.334,5.35);
    for(const z of [-2.24,-1.29,1.29,2.24]){
      const pin=new CylinderGeometry(.238,.238,.89,12).rotateX(Math.PI/2);
      put(saddle,pin,m.metal,side*waist,0,z);
    }
  }
  const crosshead=batch(saddle);
  root.add(crosshead);
  let previous;
  function lift(t){
    const travel=ascent*MathUtils.clamp(t,0,1);
    if(travel===previous)return;
    previous=travel;
    const height=parkedHeight+travel;
    const tip=height-.63,middle=(tip+footY)/2;
    const stride=travel/(stages-1);
    for(const [i,sleeve] of sleeves.entries()){
      sleeve.position.y=shaftBase+i*stride;
      sleeve.visible=i===0||stride>.008;
    }
    frame.position.y=height;
    crosshead.position.y=middle;
    for(const draw of lower)draw(footY,middle);
    for(const draw of upper)draw(middle,tip);
  }
  lift(0);
  return lift;
}
