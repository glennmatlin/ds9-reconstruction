import {group,box,batch} from './parts.js';
import {letters} from './fronts.js';
import {place,transitCar} from './express.js';
import {deck,locate} from './ring-layout.js';
import {bladeFloors,fitNames,passageZ,passageWidth} from './blade-plan.js';
import {controlPassage} from './gondola-link.js';
import {buildGondola} from './gondola.js';
import {crewTube} from './lift-tube.js';
import {guidePair} from './blade-rails.js';
import {bladeLines} from './blade-guides.js';
import {bladeCrew} from './blade-crew.js';
import {buildProcessor} from './processor-hall.js';
import {buildSorting} from './sorting-hall.js';
import {bladeCargo} from './blade-cargo.js';

function shell(m,room,fittings,crossing,works){
  const g=group(fitNames[room.role]+' bay');
  const {x:w,z:h,jamb,direction:s}=room;
  const edges=[],tone=s>0?m.teal:m.amber;
  const width=passageWidth/2;
  const trim=(a,z,b,d,r=.145)=>edges.push([a,z,b,d,r]);
  const bank=(a,b,z)=>{
    const x=(a+b)/2,l=b-a;
    box(g,m.wall,x,2,z,l,4.01,.148);
    box(g,m.bronze,x,.294,z,l,.237,.192);
    box(g,m.metal,x,3.394,z,l,.173,.214);
    trim(a,z,b,z);
  };
  box(g,m.deck,0,-.072,0,w*2,.144,h*2);
  box(g,m.charcoal,0,4.062,0,w*2,.124,h*2);
  bank(-w,w,-s*h);
  let end=-w;
  const cuts=[[jamb,1.80],[crossing,width]].sort((a,b)=>a[0]-b[0]);
  for(const [x,half] of cuts){
    bank(end,x-half,s*h);end=x+half;
    box(g,m.bronze,x,3.502,s*h,half*2+.091,1.003,.181);
  }
  bank(end,w,s*h);
  for(const dir of [-1,1]){
    const x=dir*w;
    if(dir<0&&works){
      // The inboard door is offset toward the established crew aisle.
      for(const [a,b] of [[-h,0],[2.40,h]]){
        box(g,m.wall,x,2,(a+b)/2,.14,4.01,b-a+.006);
        box(g,m.bronze,x,.378,(a+b)/2,.191,.18,b-a);
        trim(x,a,x,b,.102);
      }
      box(g,m.wall,x,3.40,1.20,.14,1.20,2.404);
      box(g,m.charcoal,x+.077,3.21,1.20,.09,.445,2.73);
      for(const s of [-1,1])box(g,m.bronze,x+.032,1.4,1.2+s*1.26,.177,2.80,.12);
      const panel=place(group('Crew doorway'),{x:x+.135,z:1.20,y:0,angle:Math.PI/2});
      g.add(panel);
      letters(panel,works==='control'?'CONTROL':works==='sorting'?'SORTING':'PROCESSOR',m.amber,2.15,3.21,.162,.016);
      continue;
    }
    box(g,m.wall,x,2,0,.151,4.01,2*h+.145);
    box(g,m.metal,x,3.29,0,.223,.196,2*h);
    box(g,m.bronze,x,.378,0,.271,.18,2*h);
    trim(x,-h,x,h,.179);
    const label=place(group('Station panel'),{x:x-dir*.13,z:s*1.64,y:0,angle:-dir*Math.PI/2});
    g.add(label);
    box(label,m.charcoal,0,2.57,0,2.81,.43,.078);
    letters(label,fitNames[room.role].toUpperCase(),m.trim,2.514,2.572,.124,.049);
  }
  const shoulder=s*h,lip=room.car-room.center-s*1.47;
  const reach=s*(lip-shoulder),middle=(lip+shoulder)/2;
  box(g,m.deck,jamb,-.075,middle,3.64,.146,reach+.025);
  box(g,m.charcoal,jamb,3.213,middle,3.68,.193,reach+.067);
  for(const a of [-1,1]){
    const x=jamb+a*1.80;
    // Recess the jamb 25 mm from the car plane. In a sloping shaft
    // the overhanging cabin can pass a jamb above or below its stop.
    box(g,m.bronze,x,1.56,middle,.168,3.16,reach+.050);
    box(g,tone,x-a*.089,1.93,middle,.028,.094,reach*.75);
    trim(x,shoulder,x,lip+s*.093);
  }
  // Build the two openings on the same side. One leads to the car,
  // the narrower one is a passage across the neutral axis of the blade.
  for(const x of [crossing-width,crossing+width]){
    box(g,m.bronze,x,1.515,shoulder,.159,3.04,.252);
    box(g,tone,x,2.15,shoulder,.181,.167,.273);
  }
  const way=place(group('Transverse passage sign'),{x:crossing,y:0,z:shoulder-s*.118,angle:s>0?Math.PI:0});g.add(way);
  box(way,m.charcoal,0,3.215,0,2*width,.351,.079);
  letters(way,s>0?'CARGO':'CREW',m.luminous,1.477,3.211,.143,.054);
  for(const x of [-10.44,-6.96,-3.48,0,3.48,6.96,10.44]){
    box(g,m.metal,x,3.843,s*1.76,.211,.314,h+.12);
    box(g,m.luminous,x,3.681,s*1.72,.168,.041,2.188);
  }
  box(g,m.brass,0,.003,s*(h-.681),2*w,.006,.074);
  g.add(fittings.mesh.clone());
  return {mesh:batch(g),edges:[...edges,...fittings.walls]};
}

function bridge(m){
  const g=group('Transverse service connection');
  const [a,b]=passageZ,w=passageWidth/2,mid=(a+b)/2,len=b-a;
  box(g,m.deck,0,-.076,mid,2*w,.15,len+.008);
  box(g,m.charcoal,0,3.115,mid,2*w,.157,len+.043);
  const edges=[];
  for(const s of [-1,1]){
    const x=s*w;
    box(g,m.wall,x,1.562,mid,.145,3.147,len);
    box(g,m.metal,x,.302,mid,.189,.241,len);
    box(g,m.bronze,x,2.316,mid,.179,.165,len);
    box(g,m.brass,s*.731,.003,mid,.044,.007,len);
    edges.push([x,a,x,b,.177]);
  }
  for(let i=0;i<5;i++){
    const z=a+len*(i+.5)/5;
    box(g,m.bronze,0,2.97,z,2*w,.154,.206);
    box(g,m.luminous,0,2.871,z,w*1.24,.046,.175);
    for(const x of [-w,w])box(g,m.charcoal,x,1.477,z,.252,2.99,.225);
  }
  return {mesh:batch(g),edges};
}

function stamp(floor,wall,kit,pose,name){
  const room=place(kit.mesh.clone(),pose);
  room.name=name;floor.add(room);
  for(const [x,z,u,d,r] of kit.edges)wall(...locate(pose,x,z),...locate(pose,u,d),r);
  return room;
}

export function buildBlades(network,m,walls){
  const root=group('Pylon working decks');network.add(root);
  const kits={},fixtures={},transverse=bridge(m);
  const decks=bladeFloors.map(area=>{
    const floor=group(area.id+' · service level');
    floor.position.y=area.y-deck;root.add(floor);
    const wall=walls[area.level];
    const rooms=[];
    for(const room of [area.crew,area.cargo]){
      const {role,kind}=room;
      const make=kind==='crew'?bladeCrew:bladeCargo;
      const fittings=fixtures[role]??=make(m,role);
      const works=kind==='crew'?(area.n>=2&&area.n<=4?'sorting':area.n>=26&&area.n<=28?'processor':area.n===41?'control':''):'';
      const key=role+(area.n<=6?' root':' blade')+works;
      const kit=kits[key]??=shell(m,room,fittings,area.bridge-room.station,works);
      const unit=stamp(floor,wall,kit,room.pose,room.id);
      rooms.push({unit,room,fittings});
    }
    const [x,z]=locate(area.tip.axis,area.bridge,0);
    stamp(floor,wall,transverse,{x,z,y:0,angle:area.tip.axis.angle},area.id+' link');
    if(area.n===41){
      buildGondola(floor,m,wall,area);
      controlPassage(floor,m,wall,area);
    }
    buildSorting(floor,m,wall,area);
    buildProcessor(floor,m,wall,area);
    return {area,floor,rooms};
  });
  for(const line of bladeLines){
    root.add(guidePair(line,m));
    if(line.type==='crew')root.add(crewTube(line,m));
  }
  const cars=bladeLines.map(line=>transitCar(root,m,line,s=>walls[s.level]));
  return {root,decks,cars};
}
