import {batch,box,group} from './parts.js';
import {deck,locate} from './ring-layout.js';
import {barrel} from './annuli.js';
import {curve} from './courts.js';
import {jambCuts} from './court-doors.js';
import {place} from './express.js';
import {letters} from './fronts.js';
import {distributionRadius,supplyCuts,supplyDecks,supplyRooms,supplyVessels} from './supply-plan.js';
import {supplyRoom} from './supply-rooms.js';
import {vessel} from './consumable-vessels.js';
import {gallery} from './supply-gallery.js';
import {supplyLifts} from './supply-lifts.js';

export function fitRoom(floor,wall,site,kit){
  const chamber=place(kit.mesh.clone(),site.pose);
  chamber.name=site.id;floor.add(chamber);
  for(const [x,z,u,v,r] of kit.walls)wall(...locate(site.pose,x,z),...locate(site.pose,u,v),r);
  return chamber;
}
export function fascia(g,m,wall,{pose,id,setback,half}){
  const neck=place(group(id+' threshold'),pose);
  g.add(neck);
  const depth=setback+.068;
  box(neck,m.deck,0,-.079,-depth/2,half*2,.154,depth);
  box(neck,m.charcoal,0,3.196,-depth/2,half*2,.32,depth);
  for(const x of [half,-half]){
    box(neck,m.bronze,x,1.59,-depth/2,.158,3.188,depth+.048);
    wall(...locate(pose,x,-depth),...locate(pose,x,.045),.129);
  }
  const plate=place(group(id+' lintel'),{...pose,angle:pose.angle+Math.PI});
  g.add(plate);
  plate.translateZ(setback-.031);
  box(plate,m.charcoal,0,2.866,.111,3.44,.455,.222);
  letters(plate,id.toUpperCase(),m.trim,2.98,2.87,.167,.23);
}
export function buildSupplies(network,m,walls){
  const root=group('Upper Core provisions');
  network.add(root);
  const wings=[],rooms=[],stocks=[],templates={};
  for(const area of supplyDecks){
    const wall=walls[area.level],floor=group('Level '+area.number+' · '+area.name);
    floor.position.y=area.y-deck;root.add(floor);wings.push({area,floor});
    const r=distributionRadius,corridor=group('Supply corridor '+area.number);
    floor.add(corridor);
    barrel(corridor,m,wall,{...curve(0,360,r),cuts:jambCuts(supplyCuts(area),r)});
    const names=group(area.name+' signs');
    for(const site of supplyRooms.filter(s=>s.level===area.level)){
      const kit=templates[site.kind]??=supplyRoom(m,site.kind);
      rooms.push({site,kit,unit:fitRoom(floor,wall,site,kit)});
      fascia(names,m,wall,site);
    }
    floor.add(batch(names));
    if(area.height)gallery(floor,m,wall,area);
    for(const site of supplyVessels.filter(s=>s.level===area.level)){
      const kit=templates[site.kind]??=vessel(m,site.kind);
      stocks.push({site,kit,unit:fitRoom(floor,wall,site,kit)});
    }
  }
  const cars=supplyLifts(root,m,walls);
  return {root,wings,rooms,stocks,cars};
}
