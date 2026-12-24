import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {letters} from './fronts.js';
import {lock} from './lock.js';
import {aidStation} from './aid-station.js';
import {buildCargoLink} from './cargo-link.js';
import {cargoLink} from './cargo-link-plan.js';
import {ringLevel} from './ring-layout.js';
import {padBranch,padBranchHalfWidth,secondaryHalfWidth,secondaryLockSetback as lockPlane,
  secondaryPorts,secondaryReferenceRun as referenceRun,secondarySill} from './port-layout.js';

const half=secondaryHalfWidth;
const headroom=3.30,branchHeadroom=2.77;
const bayWidth=7.94,branchBay=1;
const boreRadius=3.81;
const aidX=3.98,aidZ=-2.35;
export const secondaryAidSites=secondaryPorts.map(pose=>({
  room:pose.label,level:ringLevel,x:secondarySill+aidX,y:0,z:aidZ,angle:0
}));

function line(g,m,[x0,y0],[x1,y1],z,h,d){
  const dx=x1-x0,dy=y1-y0;
  const o=box(g,m,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(dx,dy),h,d);
  o.rotation.z=Math.atan2(dy,dx);
}

function panel(g,m,cx,cy,z,points){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return put(g,new T.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:false}),m,cx,cy,z);
}

function plaque(g,m,x,showSection){
  const sign=group(showSection?'Secondary transfer bore profile':'Auxiliary berth sign');
  sign.position.set(x,1.695,2.274);
  sign.rotation.y=Math.PI;
  g.add(sign);
  box(sign,m.bronze,0,0,-.049,2.24,.73,.098);
  const frame=[[-1.16,-.43],[1.16,-.43],[1.23,-.36],[1.23,.36],
    [1.16,.43],[-1.16,.43],[-1.23,.36],[-1.23,-.36]];
  panel(sign,m.bronze,0,0,-.018,frame);
  panel(sign,m.charcoal,0,0,.005,frame.map(([a,b])=>[a*.949,b*.897]));
  panel(sign,m.glassDark,0,0,.028,frame.map(([a,b])=>[a*.902,b*.828]));
  if(showSection){
    put(sign,new T.RingGeometry(.236,.27,32),m.metal,-.682,.004,.051);
    box(sign,m.teal,-.681,.005,.055,.326,.208,.014);
    box(sign,m.dark??m.charcoal,-.681,.005,.066,.294,.174,.012);
    box(sign,m.amber,-.681,-.110,.060,.405,.017,.012);
    const description=group('Transfer bore dimensions');
    description.position.x=.39;
    sign.add(description);
    letters(description,'TRANSFER BORE',m.trim,1.31,.119,.105,.068);
    letters(description,'7.62 M MAX',m.teal,1.07,-.105,.099,.068);
  } else {
    letters(sign,'AUXILIARY BERTH',m.trim,1.95,.098,.170,.063);
    letters(sign,'PERSONNEL TRANSFER',m.amber,1.41,-.153,.100,.066);
  }
}

function collar(g,m,x){
  // Printed p. 53 gives the secondary tunnel's 7.62 m maximum ID.
  // The cabin liner fits inside the nominal collar, with voids for utilities.
  const ring=new T.RingGeometry(boreRadius,boreRadius+.12,48).rotateY(Math.PI/2);
  for(const side of [-1,1])put(g,ring,m.metal,x+side*.20,1.65,0);
  const shell=new T.CylinderGeometry(boreRadius+.12,boreRadius+.12,.40,48,1,true)
    .rotateZ(-Math.PI/2);
  put(g,shell,m.dark??m.charcoal,x,1.65,0);
  for(const side of [-1,1]){
    box(g,m.bronze,x,1.642,side*2.375,.48,3.283,.068);
    box(g,m.charcoal,x,1.640,side*2.327,.382,3.272,.033);
    box(g,m.metal,x,1.63,side*2.299,.190,3.237,.027);
    box(g,m.amber,x,1.651,side*2.277,.072,1.653,.015);
  }
  box(g,m.charcoal,x,3.365,0,.48,.13,4.77);
  for(const side of [-1,1])box(g,m.luminous,x,3.314,side*.93,.15,.028,1.23);
}

function fittings(g,m,x,index,opening){
  for(const s of [-1,1]){
    if(index===branchBay&&(s===1||opening))continue;
    const unit=group('Transfer bay cladding');
    unit.position.set(x,0,s*half);
    unit.rotation.y=s>0?Math.PI:0;
    g.add(unit);
    const inset=[[-3.19,.435],[-2.883,.283],[2.70,.283],[3.193,.575],
      [3.193,2.459],[2.91,2.685],[-2.752,2.685],[-3.19,2.43]];
    panel(unit,m.charcoal,0,0,.003,inset);
    panel(unit,index%2?m.bronze:m.wall,0,0,.019,inset.map(([a,b])=>[a*.956,1.52+(b-1.52)*.904]));
    const skin=[[-2.97,.746],[-1.47,.596],[2.74,.596],[2.98,.789],
      [2.98,2.30],[2.67,2.44],[-2.38,2.44],[-2.97,2.10]];
    panel(unit,m.metal,0,0,.035,skin);
    if(index===0)continue;
    const flank=[[-2.85,.793],[-2.22,.754],[-.946,2.385],[-1.395,2.385],[-2.85,1.39]];
    panel(unit,m.rust,0,0,.052,flank);
    line(unit,m.bronze,[-2.26,.764],[-.956,2.386],.071,.048,.025);
    line(unit,m.charcoal,[-.394,2.39],[.041,.656],.064,.025,.017);
    line(unit,m.charcoal,[.408,2.39],[.840,.656],.064,.025,.017);
    for(const z of [1.39,1.53])box(unit,m.bronze,1.95,z,.072,1.014,.049,.021);
    box(unit,index%2?m.amber:m.teal,2.04,1.65,.074,.366,.032,.021);
    for(let j=0;j<6;j++)box(unit,m.charcoal,2.011,2.19-j*.084,.067,.71,.027,.024);
  }
  for(const y of [-1,1]){
    box(g,m.charcoal,x,3.341,y*1.04,4.45,.082,.25);
    box(g,m.luminous,x,3.310,y*1.04,3.87,.019,.107);
  }
}

function lowerLiner(g,m,side,start,end,height){
  const x=(start+end)/2,w=end-start;
  box(g,m.wall,x,height/2,side*(half+.057),w,height,.114);
  box(g,m.charcoal,x,.203,side*(half-.041),w,.406,.079);
  box(g,m.brass,x,.427,side*(half-.070),w-.027,.034,.045);
}

function branchJamb(m,center){
  const g=group('Cargo transporter doorway');
  const left=center-padBranchHalfWidth,right=center+padBranchHalfWidth;
  lowerLiner(g,m,1,secondarySill+bayWidth,left,branchHeadroom);
  lowerLiner(g,m,1,right,secondarySill+referenceRun,branchHeadroom);
  for(const s of [-1,1]){
    const x=center+s*(padBranchHalfWidth+.092);
    box(g,m.bronze,x,branchHeadroom/2,half+.004,.184,branchHeadroom,.248);
    box(g,m.metal,x+s*.017,1.52,half-.129,.116,2.17,.028);
    box(g,m.teal,x+s*.016,2.387,half-.148,.043,.28,.012);
  }
  box(g,m.charcoal,center,branchHeadroom+.039,half-.008,4.27,.078,.225);
  box(g,m.brass,center,branchHeadroom+.039,half-.128,3.67,.035,.018);
  return batch(g);
}

function cargoJamb(m){
  const g=group('Freight D01 cargo passage entrance');
  const {x,from,to,headroom,clearWidth}=cargoLink;
  for(const [s,u] of [[-1,from],[1,to]]){
    box(g,m.bronze,u+s*.077,headroom/2,-half,.154,headroom,.249);
    box(g,m.amber,u+s*.022,1.417,-half+.143,.028,1.714,.027);
  }
  box(g,m.bronze,x,headroom+.065,-half,clearWidth+.179,.130,.241);
  box(g,m.charcoal,x,2.976,-half+.052,clearWidth-.119,.234,.119);
  const label=group('Cargo passage doorway sign');label.position.x=x;g.add(label);
  letters(label,'CARGO PASSAGE',m.trim,1.602,2.977,.129,-half+.117);
  return batch(g);
}

function runningSection(m,aid,opening){
  const g=group('Auxiliary berth passage liner');
  box(g,m.deck,referenceRun/2,-.071,0,referenceRun,.142,2*half);
  box(g,m.charcoal,referenceRun/2,headroom+.066,0,referenceRun,.132,2*half);
  if(opening){
    const [a,b]=opening;
    lowerLiner(g,m,-1,0,a,headroom);
    lowerLiner(g,m,-1,b,referenceRun,headroom);
    const h=cargoLink.headroom;
    box(g,m.wall,(a+b)/2,(h+headroom)/2,-half-.057,b-a,headroom-h,.114);
  }else lowerLiner(g,m,-1,0,referenceRun,headroom);
  lowerLiner(g,m,1,0,bayWidth,headroom);
  box(g,m.wall,(bayWidth+referenceRun)/2,(branchHeadroom+headroom)/2,half+.057,
    referenceRun-bayWidth,headroom-branchHeadroom,.114);
  for(const s of [-1,1]){
    box(g,m.rust,referenceRun/2,2.947,s*(half-.032),referenceRun,.17,.086);
    box(g,m.bronze,referenceRun/2,2.873,s*(half-.076),referenceRun-.029,.040,.043);
    box(g,m.tile,referenceRun/2,.001,s*1.353,referenceRun,.002,1.35);
    box(g,m.bronze,referenceRun/2,.005,s*1.57,referenceRun,.003,.13);
    box(g,m.cream,referenceRun/2,.008,s*1.535,referenceRun,.003,.035);
  }
  for(let i=0;i<2;i++){
    const x=3.98+i*bayWidth;
    fittings(g,m,x,i,opening);
    box(g,m.ink,x+3.03,.007,0,.021,.003,3.1);
  }
  for(const x of [.68,bayWidth,referenceRun-.67])collar(g,m,x);
  plaque(g,m,2.18,false);
  plaque(g,m,5.55,true);
  aid.position.set(aidX,0,aidZ);
  g.add(aid);
  return batch(g);
}

function station(pose,x,z){
  const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  return [pose.x+x*c+z*s,pose.z-x*s+z*c];
}

function addSegment(pose,wall,ax,az,bx,bz,r){
  wall(...station(pose,ax,az),...station(pose,bx,bz),r);
}

export function buildSecondaryPorts(root,m,wall){
  const ports=group('Auxiliary berths');
  const aid=aidStation(m);
  const run=runningSection(m,aid.mesh);
  const reusableWalls=[];
  const terminal=batch(lock(m,(...edge)=>reusableWalls.push(edge)));
  for(const [index,pose] of secondaryPorts.entries()){
    const approach=group(pose.label);
    approach.position.set(pose.x,pose.y,pose.z);
    approach.rotation.y=pose.angle;
    ports.add(approach);
    const lockStart=pose.end-lockPlane;
    const site=secondaryAidSites[index],branch=padBranch(pose),cargo=pose===cargoLink.port;
    const opening=cargo?[cargoLink.from-secondarySill,cargoLink.to-secondarySill]:undefined;
    const liner=cargo?runningSection(m,aid.mesh.clone(),opening):run.clone();
    liner.position.x=secondarySill;
    approach.add(liner,branchJamb(m,branch));
    if(cargo)approach.add(cargoJamb(m),buildCargoLink(m,wall));
    const pressureLock=terminal.clone();
    pressureLock.position.x=lockStart;
    approach.add(pressureLock);
    const r=.019,inside=2.25;
    if(cargo){
      addSegment(pose,wall,secondarySill,-inside,cargoLink.from,-inside,r);
      addSegment(pose,wall,cargoLink.to,-inside,lockStart,-inside,r);
    }else addSegment(pose,wall,secondarySill,-inside,lockStart,-inside,r);
    addSegment(pose,wall,secondarySill,inside,branch-padBranchHalfWidth-r,inside,r);
    addSegment(pose,wall,branch+padBranchHalfWidth+r,inside,lockStart,inside,r);
    for(const [a,b,c,d,r] of aid.walls){
      addSegment(pose,wall,site.x+a,site.z+b,site.x+c,site.z+d,r);
    }
    for(const [a,b,c,d,r] of reusableWalls){
      addSegment(pose,wall,lockStart+a,b,lockStart+c,d,r);
    }
  }
  root.add(ports);
  return ports;
}
