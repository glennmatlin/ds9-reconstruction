import * as T from 'three';
import {group,box,batch,put} from './parts.js';
import {place,transitCar} from './express.js';
import {deck,atRing,locate} from './ring-layout.js';
import {plants,processors,chambers,sumpHeight,coolers,surgeAxis,reserves,entry,interfaceY,railY,serviceLines} from './service-plan.js';
import {enclosure,jambDepth,barrier,polygon,rectangle,threshold,lanes,plate} from './service-shell.js';
import {processor} from './processor.js';
import {chamber,surgeTank} from './engineering-equipment.js';
import {surgeWell} from './bulk-gallery.js';
import {airHandler} from './air-handler.js';
import {environmentLab} from './environment-lab.js';
import {fabrication} from './fabrication.js';
import {letters} from './fronts.js';

function addUnit(g,shell,pose,y,name){
  const unit=place(shell.clone(),{...pose,y});
  unit.name=name;g.add(unit);
}

function addCompartments(area,g,m,wall,trim){
  const copies=new Map();
  for(const site of area.rooms){
    const kind=site.kind??'lab';
    if(!copies.has(kind)){
      const edges=[];
      const capture=(...line)=>edges.push(line);
      const mesh=kind==='lab'?environmentLab(m,capture):fabrication(m,capture,kind);
      copies.set(kind,{mesh,edges});
    }
    const {mesh,edges}=copies.get(kind);
    addUnit(g,mesh,site,0,site.label);
    for(const [a,b,c,d,r] of edges)wall(...locate(site,a,b),...locate(site,c,d),r);
    threshold(trim,m,site,2.10);
    const frame=place(group('Bay signs'),site);
    trim.add(frame);
    const sign=group('Service bay name');sign.rotation.y=Math.PI;
    sign.position.set(0,3.96,-.14);frame.add(sign);
    box(sign,m.metal,0,0,-.042,5.18,.81,.078);
    box(sign,m.charcoal,0,0,0,5.04,.73,.031);
    letters(sign,site.label.toUpperCase(),m.trim,4.46,0,.286,.028);
  }
}

function neck(area,g,m,wall,trim,cut,top,bottom){
  const core=area.key==='computer',shell=core?processor(m):null;
  const r=core?8.98:7.65;
  processors.forEach((pose,i)=>{
    const hole=polygon(r,48,pose);
    cut.push(hole);
    barrier(trim,m,wall,hole);
    if(core){
      addUnit(g,shell,pose,interfaceY-area.y,'Computer core '+(i+1));
      top.push(polygon(7.65,48,pose));
    }else{
      bottom.push(hole);
      top.push(polygon(4.2,48,pose));
      // Join the pierced structural decks with a continuous trunk around
      // each computer. Only the narrower tips rise above the workshop.
      for(const [a,b,radius] of [[plants[0].top+.14,area.y-.217,r], [area.top,-7.88,4.2]]){
        put(trim,new T.CylinderGeometry(radius,radius,b-a,48,1,true),m.metal,
          pose.x,(a+b)/2-area.y,pose.z);
      }
      put(trim,new T.CylinderGeometry(4.2,4.2,.09,48),m.charcoal,pose.x,-7.83-area.y,pose.z);
    }
    const inset=polygon(r+.51,48,pose);
    plate(trim,m.bronze,inset,[polygon(r+.25,48,pose)],.014,.016);
  });
}

function machines(area,g,m,wall,trim,openings,upper,lower){
  const addWell=contour=>{
    openings.push(contour);
    barrier(trim,m,wall,contour);
  };
  if(area.key==='computer'||area.key==='shops'){
    neck(area,g,m,wall,trim,openings,upper,lower);
  }else if(area.key==='generator'){
    const shell=chamber(m);
    chambers.forEach((pose,i)=>{
      addUnit(g,shell,pose,1.58,'Fusion chamber '+(i+1));
      const cut=polygon(14.42,56,pose);
      addWell(cut);
      // Flat foot and head rings seat against the sump and the ceiling
      // without shortening the 30.17 m chamber between them.
      for(const [y,sign,height,mat] of [[area.bottom,1,1.04,m.charcoal],[area.top,-1,.91,m.metal]]){
        const at=y-area.y;
        put(trim,new T.CylinderGeometry(4.2,4.2,height,24),mat,pose.x,at+sign*height/2,pose.z);
        put(trim,new T.CylinderGeometry(6.49,6.49,.43,32),m.bronze,pose.x,at+sign*.34,pose.z);
      }
      for(const j of [0,14,28,42]){
        const [x,z]=cut[j];
        const end=sumpHeight(area,Math.hypot(x,z))-area.y-.082;
        box(trim,m.bronze,x,(end-.11)/2,z,.31,-end-.11,.31);
      }
      const outer=polygon(15.1,56,pose);
      plate(trim,m.rust,outer,[polygon(14.82,56,pose)],.013,.016);
    });
  }else if(area.key==='fuel'){
    const vertical=surgeTank(m);
    for(const [i,reserve] of reserves.entries()){
      addUnit(g,vertical,reserve,surgeAxis-area.y,'Vertical surge tank '+(i+1));
      put(trim,new T.CylinderGeometry(1.33,1.62,.74,24),m.metal,
        reserve.x,area.bottom-area.y+.37,reserve.z);
      const well=surgeWell(reserve);
      addWell(well);
      upper.push(well);
    }
  }else if(area.key==='air'){
    const shell=airHandler(m);
    for(const [i,pose] of coolers.entries()){
      addUnit(g,shell,pose,0,'Circulation unit '+(i+1));
      const outline=rectangle(pose,3.63,2.27);
      barrier(trim,m,wall,outline,false);
      const ducts=place(group('Return duct risers'),pose);
      trim.add(ducts);
      for(const side of [-1,1]){
        box(ducts,m.metal,side*1.96,5.938,0,1.79,1.278,2.09);
        for(const y of [5.67,6.32])box(ducts,m.bronze,side*1.96,y,0,1.88,.13,2.16);
      }
    }
  }
}

function buildFloor(area,m,wall){
  const g=group(area.title),trim=group(area.title+' / rails and cradles');
  g.position.y=area.y-deck;
  const holes=[],top=[],bottom=[];
  if(area.rooms)addCompartments(area,g,m,wall,trim);
  machines(area,g,m,wall,trim,holes,top,bottom);
  const shell=enclosure(area,m,wall,holes,top,bottom);
  lanes(trim,m,area.key==='fuel'?18.27:19.08);
  if(area.rooms||area.key==='computer'||area.key==='generator'){
    const r=area.outer-2.46;
    lanes(trim,m,r);
  }
  // Spoke markers on clear radial approaches point back to the car.
  const stop=entry(area),sign=place(group('Lift landing lintel'),stop);
  // Recess each car in the hub and bridge the last 36 cm only at a stop.
  // The running envelope remains completely clear on intermediate floors.
  box(sign,m.deck,0,-.0675,jambDepth/2,3.64,.135,jambDepth);
  for(const s of [-1,1]){
    box(sign,m.metal,s*1.879,1.71,.225,.158,3.38,.364);
    wall(...locate(stop,s*1.857,.08),...locate(stop,s*1.857,jambDepth),.145);
  }
  box(sign,m.bronze,0,3.493,.245,3.94,.312,.412);
  for(const s of [-1,1])box(sign,m.trim,s*1.121,3.497,.461,1.16,.049,.033);
  trim.add(sign);
  g.add(shell,batch(trim));
  return g;
}

function shaft(m,line){
  const root=group(line.name+' shaft'),trim=group('Guide casing');
  const pose=atRing(line.theta,0),stops=line.stops;
  const r=s=>Math.hypot(s.center.x,s.center.z);
  const a=r(stops[1]),b=r(stops[0]),level=railY-deck;
  const low=stops.at(-1).center.y-.43,side=1.615,top=level+2.89,base=level-.36;
  const panel=(x0,x1,y0,y1,z0,z1,mat=m.metal)=>{
    box(trim,mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0);
  };
  const sideWalls=(y0,y1,z0,z1)=>{
    for(const x of [side,-side]){
      panel(x-.063,x+.063,y0,y1,z0,z1,m.charcoal);
      for(const d of [-.72,.72])panel(x-.09,x+.09,y0,y1,(z0+z1)/2+d-.11,(z0+z1)/2+d+.11);
    }
  };
  // The horizontal transfer passes under the passenger loop and has no
  // end cap at either inside elbow. The riser walls stop at actual doors.
  sideWalls(low,top,a-side,a+side);
  sideWalls(base,2.93,b-side,b+side);
  for(const x of [side,-side])panel(x-.062,x+.062,base,top,a+side,b-side,m.charcoal);
  panel(-side,side,base-.09,base,a+side,b+side);
  panel(-side,side,top,top+.09,a-side,b-side);
  panel(-side,side,low-.10,low,a-side,a+side);
  panel(-side,side,2.93,3.06,b-side,b+side);
  panel(-side,side,low,top,a-side-.11,a-side);
  panel(-side,side,top,2.93,b-side-.11,b-side);
  panel(-side,side,base,0,b+side,b+side+.11);
  let y=low;
  for(const stop of stops.slice(1).reverse()){
    if(stop.center.y>y)panel(-side,side,y,stop.center.y,a+side,a+side+.12);
    y=stop.center.y+3.30;
  }
  panel(-side,side,y,base,a+side,a+side+.12);
  for(let z=a+3;z<b-1.5;z+=3.4){
    for(const x of [-side,side])box(trim,m.metal,x,level+1.28,z,.155,3.11,.22);
  }
  root.add(batch(trim));
  return place(root,pose);
}

export function serviceFloors(root,m,wallByLevel){
  const groupOfFloors=group('Engineering and support decks');
  const floors=plants.map(area=>buildFloor(area,m,wallByLevel[area.level]));
  groupOfFloors.add(...floors);root.add(groupOfFloors);
  const services=serviceLines.map(line=>{
    groupOfFloors.add(shaft(m,line));
    return transitCar(root,m,line,s=>wallByLevel[s.level]);
  });
  return {services,serviceDecks:groupOfFloors};
}
