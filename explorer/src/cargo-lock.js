import {Shape,ExtrudeGeometry,Vector2} from 'three';
import {batch,box,group,put} from './parts.js';
import {letters} from './fronts.js';
import {place} from './express.js';
import {ringLevel,relative} from './ring-layout.js';
import {cargoFourSite} from './freight-plan.js';
import {
  exitHalf,exitOffset,innerPlane,lockHalf,lockPoint,outerPlane,passageHeight
} from './port-four-plan.js';

const poseAt=d=>{
  const [x,z]=lockPoint(0,d);
  return {...cargoFourSite.pose,x,z};
};

function sign(node,m,title,h,z,angle,width=2.36){
  const frame=group(title+' lintel');
  frame.position.set(0,h,z);frame.rotation.y=angle;
  node.add(frame);
  box(frame,m.charcoal,0,0,0,width,.328,.112);
  box(frame,m.glassDark,0,0,.063,width-.07,.266,.022);
  letters(frame,title,m.trim,width-.244,0,.157,.080);
}

function bayArch(g,m){
  // The earlier bay geometry leaves the original scanner opening intact.
  // The new opening is in the other half of the front wall.
  const span=exitHalf;
  const arc=Array.from({length:17},(_,i)=>{
    const a=i*Math.PI/16;
    return [span*Math.cos(a),2.011+.508*Math.sin(a)];
  });
  const lip=[[span,0],...arc,[-span,0],[-1.34,0],[-1.34,2.77],[1.34,2.77],[1.34,0]];
  const shape=new Shape(lip.map(q=>new Vector2(...q)));
  for(const s of [-1,1]){
    put(g,new ExtrudeGeometry(shape,{depth:.116,bevelEnabled:false}),m.charcoal,0,0,s>0?.205:-.117);
    for(let i=1;i<arc.length;i++){
      const [x,y]=arc[i-1],[u,v]=arc[i];
      const trim=box(g,m.bronze,(x+u)/2,(y+v)/2,s>0?.321:-.129,Math.hypot(u-x,v-y)+.01,.094,.042);
      trim.rotation.z=Math.atan2(v-y,u-x);
    }
    for(const q of [-1,1]){
      box(g,m.bronze,q*1.031,1.0,s>0?.314:-.118,.095,2.01,.08);
      box(g,m.glassDark,q*1.17,1.342,s>0?.324:-.128,.167,.609,.075);
      for(let i=0;i<3;i++)box(g,i?m.amber:m.teal,q*1.17,1.47-i*.111,s>0?.369:-.17,.11,.062,.027);
      box(g,m.luminous,q*1.10,2.388,s>0?.335:-.146,.178,.221,.091).rotation.z=-q*.42;
    }
  }
  box(g,m.wall,0,2.6775,innerPlane,2.68,.185,.21);
  const shoulder=lockHalf+.065;
  for(const side of [-1,1]){
    box(g,m.wall,side*(exitHalf+shoulder)/2,passageHeight/2,-.03,
      shoulder-exitHalf,passageHeight,.09);
  }
  sign(g,m,'DOCKING PORT 4',2.802,.388,0);
  sign(g,m,'CARGO BAY FOUR',2.578,-.207,Math.PI);
}

function galleryArch(g,m){
  const pocket=2.08,back=.107,skin=.034,header=2.585;
  box(g,m.wall,0,(passageHeight+header)/2,0,2*pocket,passageHeight-header,.248);
  for(const side of [-1,1]){
    const center=side*(pocket+exitHalf)/2;
    box(g,m.wall,side*(pocket-.036),header/2,0,.072,header,.214);
    for(const face of [-1,1]){
      box(g,m.wall,center,passageHeight/2,face*back,
        pocket-exitHalf,passageHeight,skin);
      box(g,m.charcoal,side*1.072,1.14,face*.126,.184,2.28,.054);
      box(g,m.bronze,side*1.017,1.167,face*.152,.086,2.33,.048);
      box(g,m.charcoal,side*1.205,1.238,face*.147,.13,.577,.046);
      for(let i=0;i<3;i++)box(g,i===0?m.teal:m.amber,
        side*1.205,1.395-i*.131,face*.177,.068,.047,.018);
      const trim=box(g,m.bronze,side*.882,2.368,face*.155,.433,.089,.042);
      trim.rotation.z=-side*.66;
    }
  }
  for(const side of [-1,1]){
    box(g,m.bronze,0,2.502,side*.151,1.49,.104,.073);
    box(g,m.amber,0,2.464,side*.192,1.24,.024,.018);
  }
  sign(g,m,'TRANSFER GALLERY',2.618,.206,0,2.29);
  sign(g,m,'CARGO BAY FOUR',2.618,-.206,Math.PI,2.29);
}

function chamber(root,m,wall){
  const g=group('Cargo Bay Four personnel chamber');
  const start=outerPlane+.111,end=.008,center=(start+end)/2,length=end-start;
  for(const side of [-1,1]){
    const x=side*lockHalf;
    wall(...lockPoint(x,start),...lockPoint(x,end),.087);
    box(g,m.wall,x+side*.066,passageHeight/2,center,.132,passageHeight,length);
    const panel=group('Stamped lock wall');
    panel.position.set(x,0,center);
    panel.rotation.y=-side*Math.PI/2;
    g.add(panel);
    box(panel,m.charcoal,0,.134,.016,length,.261,.072);
    box(panel,m.bronze,0,.292,.037,length-.048,.044,.047);
    box(panel,m.charcoal,0,2.49,.026,length,.217,.076);
    for(const q of [-1,1]){
      const stamp=[
        [-.632,.343],[.37,.343],[.608,.522],[.608,1.882],
        [.404,2.193],[-.617,2.193],[-.632,1.963],
      ];
      const panelShape=new Shape(stamp.map(([u,v])=>new Vector2(q*u,v)));
      put(panel,new ExtrudeGeometry(panelShape,{depth:.042,bevelEnabled:false}),
        m.metal,q*.736,0,.003);
      box(panel,m.charcoal,q*.733,1.09,.055,1.02,1.327,.032);
      box(panel,m.wall,q*.713,1.102,.077,.881,1.203,.027);
      box(panel,m.bronze,q*1.356,1.331,.050,.076,2.10,.083);
      for(let j=0;j<4;j++)box(panel,j===3?m.amber:m.trim,
        q*(.52+.122*j),1.62,.100,.087,.029,.020);
    }
    box(panel,m.rust,0,1.411,.051,.115,1.93,.087);
  }
  for(const z of [center-.71,center+.71]){
    box(g,m.charcoal,0,2.727,z,2.96,.082,.28);
    box(g,m.metal,0,2.656,z,2.58,.087,.198);
    box(g,m.luminous,0,2.597,z,1.94,.034,.153);
    for(const x of [-.98,-.72,0,.72,.98])box(g,m.bronze,x,2.584,z,.033,.034,.17);
  }
  root.add(place(batch(g),poseAt(0)));
}

function shutter(root,m,wall,doors,{name,pairedWith,plane,arch,origin=plane}){
  const shell=place(group(name+' arch'),poseAt(origin));
  const track=place(group(name+' gate'),poseAt(plane));
  const frame=group(name==='Cargo exit'?'Cargo bay second threshold':'Gallery shutter bulkhead');
  arch(frame,m);
  shell.add(batch(frame));
  root.add(shell,track);
  const panels=[-1,1].map(s=>{
    const leaf=group('Gridded freight shutter');
    box(leaf,m.bronze,0,1.28,0,exitHalf,2.56,.075);
    for(const face of [-1,1]){
      box(leaf,m.rust,0,1.28,face*.039,exitHalf-.072,2.45,.012);
      for(let j=0;j<9;j++)box(leaf,m.charcoal,(j-4)*.102,1.284,face*.050,.018,2.43,.018);
      for(let j=0;j<24;j++)box(leaf,m.metal,0,.095+.102*j,face*.054,.923,.022,.024);
      box(leaf,m.brass,-s*(exitHalf/2-.027),1.284,face*.063,.042,2.48,.020);
    }
    const panel=batch(leaf);
    track.add(panel);
    return panel;
  });
  const [x1,z1]=lockPoint(-exitHalf,plane),[x2,z2]=lockPoint(exitHalf,plane);
  const move=t=>panels.forEach((p,i)=>{p.position.x=(i?1:-1)*(exitHalf/2+(exitHalf+.042)*t);});
  move(0);
  for(const side of [-1,1]){
    const x=side*exitHalf;
    wall(...lockPoint(x,plane-.17),...lockPoint(x,plane+.18),.097);
  }
  // Keep a visitor who stops at an angle clear of the raised brass stiles.
  // A turned 0.48 m square needs 0.34 m plus 0.073 m of hardware.
  doors.push({name,pairedWith,level:ringLevel,gap:{x1,z1,x2,z2,r:.18},move,
    near(point){
      const [x,z]=relative(cargoFourSite.pose,point);
      return Math.abs(x-exitOffset)<1.54&&Math.abs(z-plane)<1.42;
    }});
}

export function buildCargoLock(root,m,wall,doors){
  chamber(root,m,wall);
  const bay='Cargo exit',gallery='Gallery shutter';
  shutter(root,m,wall,doors,{name:bay,pairedWith:gallery,plane:innerPlane,arch:bayArch,origin:0});
  shutter(root,m,wall,doors,{name:gallery,pairedWith:bay,plane:outerPlane,arch:galleryArch});
}
