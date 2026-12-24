import {group,batch,box} from './parts.js';
import {deck,locate,ringLevel} from './ring-layout.js';
import {barrel} from './annuli.js';
import {curve} from './courts.js';
import {jambCuts} from './court-doors.js';
import {place} from './express.js';
import {letters} from './fronts.js';
import {fitRoom,fascia} from './supply-decks.js';
import {supplyRoom} from './supply-rooms.js';
import {vessel} from './consumable-vessels.js';
import {airStore} from './air-store.js';
import {processorSupport} from './processor-support.js';
import {annexFloors,annexLifts,annexCuts} from './annex-lifts.js';
import {waterBank,annexRooms,annexHeights,annexRadius} from './annex-plan.js';
import {tankOutlines,tankConnection,reservoirShell} from './annex-shell.js';

function warehouseOutside(g,m,wall,{pose,id}){
  const w=7.60,d=17.60;
  const stripe=place(group(id+' placard'),pose);g.add(stripe);
  const facade=group('Door label');facade.rotation.y=Math.PI;stripe.add(facade);
  box(facade,m.bronze,0,3.148,.072,4.86,.54,.175);
  box(facade,m.charcoal,0,3.148,.178,4.63,.46,.054);
  letters(facade,id.toUpperCase(),m.trim,4.01,3.156,.194,.216);
  for(const s of [-1,1]){
    wall(...locate(pose,s*1.86,0),...locate(pose,s*w,0),.103);
    wall(...locate(pose,s*w,0),...locate(pose,s*w,d),.084);
    for(const z of [1.32,5.04,8.80,12.56,16.28]){
      box(stripe,m.bronze,s*w,1.943,z,.084,3.9,.201);
      box(stripe,m.metal,s*w,3.04,z,.12,.31,.227);
    }
    for(const z of [0,d])box(stripe,m.metal,s*4.72,1.28,z,5.79,.271,.11);
  }
  wall(...locate(pose,-w,d),...locate(pose,w,d),.096);
  for(const x of [-6,0,6])box(stripe,m.charcoal,x,4.115,d/2,.31,.31,d+.18);
  for(const z of [0,d])box(stripe,m.metal,0,4.08,z,2*w+.20,.24,.21);
}

export function buildAnnex(network,m,walls){
  const root=group('Mid-Core water storage and processor service');network.add(root);
  const templates={water:vessel(m,'water'),warehouse:supplyRoom(m,'warehouse')};
  const rooms=[],stocks=[],wings=[],shapes=tankOutlines();
  for(const area of annexFloors.slice(1)){
    const {level,number}=area,wall=walls[level];
    const floor=group('Level '+number+' · annex');
    floor.position.y=area.y-deck;
    root.add(floor);wings.push({floor,area:{...area,height:annexHeights[level]}});
    const sites=annexRooms.filter(s=>s.level===level);
    if(shapes[level]){
      reservoirShell(floor,m,wall,level,shapes[level]);
      tankConnection(floor,m,wall,level);
    }else{
      const r=annexRadius,corridor=group('Annex corridor '+number);
      floor.add(corridor);
      barrel(corridor,m,wall,{...curve(0,360,r),cuts:jambCuts([...annexCuts,...sites],r)});
    }
    if(sites.length){
      const entries=group('Annex storefronts '+number);
      for(const site of sites){
        const {kind}=site;
        const kit=templates[kind]??=kind==='air'?airStore(m):processorSupport(m,kind);
        const unit=fitRoom(floor,wall,site,kit);
        rooms.push({site,kit,unit});
        if(level===ringLevel)warehouseOutside(entries,m,wall,site);
        else fascia(entries,m,wall,site);
      }
      floor.add(batch(entries));
    }
    for(const site of waterBank.filter(t=>t.level===level)){
      const kit=templates.water;
      stocks.push({site,kit,unit:fitRoom(floor,wall,site,kit)});
    }
  }
  const cars=annexLifts(root,m,walls);
  return {root,cars,wings,rooms,stocks};
}
