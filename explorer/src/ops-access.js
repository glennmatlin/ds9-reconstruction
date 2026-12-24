import {MathUtils} from 'three';
import {batch,box,group,slab} from './parts.js';
import {letters} from './fronts.js';
import {ops} from './ops-layout.js';
import {opsAccessFootprint,opsAccessHatches,opsAccessNiche,opsAccessSides} from './ops-access-plan.js';

const floor=ops.wing;
export const accessHeadroom=1.40;
const roof=floor+accessHeadroom;
const width=1.30;

function at(parent,name,a,b){
  const g=group(name);
  g.position.set((a[0]+b[0])/2,floor,(a[1]+b[1])/2);
  g.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
  parent.add(g);
  return g;
}

function lining(g,m,wall,path,side){
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],length=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const run=at(g,'Molded access liner',a,b);
    wall(...a,...b,.05);
    box(run,m.wall,0,.70,side*.067,length+.054,1.40,.134);
    box(run,m.charcoal,0,.197,side*.059,length+.052,.322,.121);
    box(run,m.bronze,0,1.294,side*.063,length+.051,.178,.129);
    box(run,m.brass,0,1.318,side*.036,length+.039,.031,.079);
    const count=Math.max(1,Math.round(length/.73));
    for(let j=0;j<count;j++){
      const x=length*((j+.5)/count-.5);
      box(run,m.metal,x,.66,side*.063,.044,.924,.129);
      box(run,m.charcoal,x,.61,side*.010,Math.min(length*.55,.344),.281,.026);
      for(const h of [.540,.598,.656]){
        box(run,m.rust,x,h,side*.0096,Math.min(length*.44,.277),.020,.028);
      }
    }
    for(const y of [1.21,1.26])box(run,y>1.22?m.teal:m.luminous,0,y,side*.0176,Math.max(.05,length-.11),.023,.043);
  }
}

function niche(g,m){
  const [,a,b]=opsAccessNiche;
  const room=at(g,'System access niche',a,b);
  const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
  box(room,m.charcoal,0,.72,.069,span-.052,1.17,.122);
  box(room,m.bronze,0,.93,.133,span-.092,.431,.046);
  box(room,m.glassDark,0,.927,.159,span-.16,.323,.018);
  letters(room,'SYSTEM ACCESS',m.trim,span-.20,1.21,.084,.152);
  for(const y of [.38,.45,.52,.59]){
    box(room,m.metal,0,y,.134,span-.128,.035,.052);
    box(room,m.rust,0,y,.166,span-.185,.011,.012);
  }
  for(let i=0;i<5;i++){
    const x=span*(i/9-.25);
    box(room,i%2?m.teal:m.amber,x,.982,.173,.053,.052,.015);
    box(room,m.trim,x,.856,.172,.061,.025,.013);
  }
}

function door(root,m,{id,center,tangent,out,opening}){
  const [a,b]=opening;
  const here=at(root,'Ops access hatch '+id,a,b);
  const frame=group('Hatch frame');
  for(const s of [-1,1]){
    box(frame,m.charcoal,s*.717,.704,0,.130,1.408,.284);
    box(frame,m.bronze,s*.718,.707,.104,.121,1.401,.115);
    box(frame,m.teal,s*.718,1.234,.165,.041,.153,.015);
  }
  box(frame,m.charcoal,0,1.506,0,1.573,.211,.294);
  box(frame,m.bronze,0,1.535,-.162,1.413,.175,.090);
  const mark=group('Restricted access marking',180);
  mark.position.z=-.212;frame.add(mark);
  letters(mark,'ACCESS '+id,m.amber,.88,1.535,.102,.003);
  letters(frame,'ACCESS '+id,m.amber,.88,1.535,.102,.168);
  box(frame,m.bronze,0,.001,0,width,.012,.298);
  here.add(batch(frame));
  const leaf=group('Retracting maintenance panel');
  box(leaf,m.charcoal,0,.698,0,width-.006,1.396,.074);
  for(const s of [-1,1]){
    box(leaf,m.bronze,0,.709,.037*s,width-.088,1.298,.014);
    box(leaf,m.wall,0,.731,.048*s,width-.150,1.184,.012);
    for(const x of [-.43,.43])box(leaf,m.charcoal,x,.676,s*.056,.047,1.020,.013);
    box(leaf,m.charcoal,0,.778,s*.059,.354,.087,.013);
    for(const x of [-.072,.072])box(leaf,x>0?m.teal:m.amber,x,.780,s*.071,.057,.029,.015);
  }
  const shutter=batch(leaf);
  here.add(shutter);
  return {
    level:3,
    gap:{x1:a[0],z1:a[1],x2:b[0],z2:b[1],r:.063},
    near:([x,z])=>{
      const dx=x-center[0],dz=z-center[1];
      return Math.abs(dx*tangent[0]+dz*tangent[1])<.94&&Math.abs(dx*out[0]+dz*out[1])<1.47;
    },
    move(t){shutter.position.y=1.443*MathUtils.clamp(t,0,1);},
  };
}

export function buildOpsAccess(m,wall){
  const access=group('Ops maintenance access');
  const shell=group('Low system access passage');
  slab(shell,m.deck,opsAccessFootprint,floor-.074,.148);
  slab(shell,m.charcoal,opsAccessFootprint,roof+.073,.146);
  lining(shell,m,wall,opsAccessSides[0],1);
  lining(shell,m,wall,opsAccessSides[1],-1);
  niche(shell,m);
  access.add(batch(shell));
  const accessDoors=opsAccessHatches.map(hatch=>door(access,m,hatch));
  return {access,accessDoors};
}
