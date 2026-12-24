import {box,group,batch} from './parts.js';
import {half,deck,ringLevel,locate} from './ring-layout.js';
import {coreRadius} from './ring-plan.js';
import {facing} from './housing-plan.js';
import {lane,midFloors,wards,wardSill,links,midLinks,midLines,clinics,aidPosts} from './midcore-plan.js';
import {place,transitCar} from './express.js';
import {shaft} from './stack-lift.js';
import {barrel} from './annuli.js';
import {curve} from './courts.js';
import {jambCuts} from './court-doors.js';
import {addAddress} from './door-number.js';
import {transientSuite} from './transient-suite.js';
import {recoveryWard} from './recovery-ward.js';
import {supportRoom} from './support-rooms.js';
import {aidStation} from './aid-station.js';
import {letters} from './fronts.js';

function wallsAt(wall,pose,edges){
  for(const [x,z,u,v,r] of edges)wall(...locate(pose,x,z),...locate(pose,u,v),r);
}

function link(root,m,wall,theta,start,end,width,name,leading,trailing){
  const pose=facing(theta,start,1);
  const g=group(name),len=end-start;
  const deckZ=(len+trailing-leading)/2,span=len+leading+trailing;
  box(g,m.deck,0,-.077,deckZ,width*2,.15,span);
  box(g,m.charcoal,0,3.372,deckZ,width*2,.14,span);
  for(const side of [-1,1]){
    const x=side*width;
    box(g,m.wall,x,1.658,deckZ,.152,3.32,span);
    box(g,m.metal,x,2.85,deckZ,.21,.18,span);
    box(g,m.rust,x,.31,deckZ,.22,.26,span);
    box(g,m.brass,x*.67,.003,len/2,.065,.006,len);
    wall(...locate(pose,x,-leading),...locate(pose,x,len+trailing),.204);
  }
  for(const z of [len*.23,len*.52,len*.81]){
    for(const s of [-1,1]){
      box(g,m.bronze,s*(width-.116),1.64,z,.132,3.28,.20);
      box(g,m.teal,s*(width-.192),2.05,z,.053,.16,.231);
    }
    box(g,m.bronze,0,3.22,z,width*2,.18,.215);
    box(g,m.luminous,0,3.122,z,2.19,.054,.18);
  }
  const marker=group('Direction');
  marker.position.set(0,2.89,len*.52);g.add(marker);
  box(marker,m.charcoal,0,0,0,3.35,.49,.131);
  for(const s of [1,-1]){
    const face=group('Passage sign');
    face.rotation.y=s===1?0:Math.PI;
    const label=s===1?name.toUpperCase():start<lane?'MID CORE':'CROSSOVER';
    letters(face,label,m.trim,2.92,0,.177,.071);marker.add(face);
  }
  root.add(place(batch(g),pose));
}

export function midcore(network,m,walls,roomDoors){
  const root=group('Mid-Core quarters and medical facilities');
  const apartments=[],wings=[],suite=transientSuite(m),ward=recoveryWard(m),aid=aidStation(m);
  network.add(root);
  function install(parent,site,plan){
    const chamber=place(plan.mesh.clone(),{...site.pose,y:0});
    chamber.name=site.id;parent.add(chamber);
    wallsAt(walls[site.level],site.pose,plan.walls);
    return chamber;
  }
  const support=clinics.map(site=>supportRoom(m,site.index));
  for(const area of midFloors){
    const wall=walls[area.level],floor=group('Mid-Core Level '+area.number);
    floor.position.y=area.y-deck;root.add(floor);
    const corridor=group('Mid-Core circulation '+area.number);
    floor.add(corridor);wings.push({area,corridor});
    barrel(corridor,m,wall,{...curve(0,360,lane),cuts:jambCuts(midLinks(area),lane)});
    if(area.level===ringLevel){
      for(const theta of links)link(corridor,m,wall,theta,lane+half,coreRadius-half,half,'Mid Core',.12,0);
      for(const site of wards){
        link(corridor,m,wall,site.theta,wardSill,lane-half,1.94,site.id,.047,.018);
        install(corridor,site,ward);
      }
    }
    for(const room of area.rooms){
      const unit=place(group(room.id),room.pose);
      floor.add(unit);
      const fit=suite.mesh.clone();
      unit.add(fit);addAddress(unit,m,room.id);
      wallsAt(wall,room.pose,suite.walls);
      roomDoors.push(suite.door(unit,room));
      apartments.push({unit,room,fit});
    }
  }
  const auxiliary=group('Auxiliary care and aid stations');root.add(auxiliary);
  const levels=new Map();
  for(const site of [...clinics,...aidPosts]){
    const region=Math.hypot(site.pose.x,site.pose.z)<100?'Core':'Habitat',key=region+site.number;
    if(!levels.has(key)){
      const corridor=group('Personnel support '+site.number+' / '+region);
      corridor.position.y=site.y-deck;auxiliary.add(corridor);levels.set(key,corridor);
      wings.push({area:site,corridor});
    }
    install(levels.get(key),site,support[site.index]??aid);
  }
  const cars=midLines.map(line=>{
    root.add(shaft(m,line,midFloors));
    return transitCar(root,m,line,s=>walls[s.level]);
  });
  return {root,apartments,wings,suite,ward,support,aid,cars};
}
