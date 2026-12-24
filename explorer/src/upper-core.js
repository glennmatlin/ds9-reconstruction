import {batch,box,group} from './parts.js';
import {frame,opsBase} from './transport.js';
import {letters} from './fronts.js';
import {half,locate} from './ring-layout.js';
import {barrel} from './annuli.js';
import {curve} from './courts.js';
import {shaft} from './stack-lift.js';
import {place,transitCar} from './express.js';
import {opsStair} from './ops-stair.js';
import {saucerDeck} from './saucer.js';
import {upperHub} from './upper-hub.js';
import {commercialSuite} from './commercial-suites.js';
import {passengerLounge} from './passenger-lounge.js';
import {barHeight,suiteFace} from './arcade-plan.js';
import {upperBridges,bridgeSites} from './upper-bridges.js';
import {marketStair} from './market-stair.js';
import {observationGallery} from './lookout-gallery.js';
import {stairHigh,stairLow} from './lookout-stair.js';
import {stairAxis} from './lookout-plan.js';
import {ringGalleries} from './window-galleries.js';
import {aisle,arcadeX,arcadeHalf,arcadeEntry,arcadeRun,isMall,crownLine,crownFloors,
  cutsFor,stairWells,commercialRooms} from './upper-plan.js';

function wallAt(wall,pose,edges){
  for(const [u,v,x,z,r] of edges)wall(...locate(pose,u,v),...locate(pose,x,z),r);
}

function sign(root,m,x,z,front,back){
  const g=group('Overhead directions');root.add(g);
  g.position.set(x,2.866,z);
  box(g,m.bronze,0,0,0,3.25,.52,.103);
  for(const i of [0,1]){
    const face=group('Directions');g.add(face);
    face.rotation.y=i*Math.PI;
    box(face,m.charcoal,0,0,.052,3.08,.42,.047);
    letters(face,i?back:front,m.trim,2.85,0,.165,.082);
  }
}

function spine(root,m,wall,number){
  const g=group('Structural passage'),a=16,b=aisle-half,d=b-a;
  box(g,m.deck,0,-.076,(a+b)/2,half*2,.152,d+.008);
  box(g,m.charcoal,0,3.37,(a+b)/2,half*2,.14,d+.008);
  for(const s of [-1,1]){
    const sides=number===5?[[a,stairLow],[stairHigh,b]]:[[a,b]];
    for(const [start,end] of sides){
      wall(s*half,start,s*half,end,.36);
      box(g,m.wall,s*half,1.65,(start+end)/2,.17,3.3,end-start+.08);
      box(g,m.metal,s*(half-.10),.22,(start+end)/2,.14,.23,end-start);
    }
    if(number===5)box(g,m.wall,s*half,3.16,stairAxis,.17,.28,stairHigh-stairLow);
    box(g,m.bronze,s*1.62,.002,(a+b)/2,.09,.004,d);
  }
  if(number===5)sign(g,m,0,stairLow-1.3,'GALLERY','GALLERY');
  for(let k=0;k<14;k++){
    const z=a+(k+.5)*d/14;
    for(const s of [-1,1]){
      if(number===5&&z>stairLow&&z<stairHigh)continue;
      box(g,m.bronze,s*2.21,1.65,z,.18,3.3,.32);
      box(g,m.charcoal,s*1.93,2.91,z,.14,.98,.31).rotation.z=-s*.81;
      box(g,m.teal,s*2.11,1.92,z,.041,.22,.19);
      for(let i=-3;i<4;i++)box(g,m.metal,s*2.306,1.35+i*.21,z+1.035,.069,.105,1.37);
    }
    box(g,m.charcoal,0,3.195,z,4.3,.21,.365);
    box(g,m.luminous,0,3.069,z,1.94,.055,.314);
    if(k===1||k===11)sign(g,m,0,z,'LIFT C',number===5?'HOLOSUITES':'OFFICES');
  }
  root.add(batch(g));
}

function arcadePassage(root,m,wall){
  const g=group('Arcade to upper concourse');
  const a=arcadeEntry.z,b=suiteFace,h=.10,ramp=b-arcadeRun;
  const z=(a+b)/2;
  const y=barHeight-h;
  // This short incline follows the actual 100 mm offset of the built
  // arcade. Its top meets the old fragment at the center of the lintel.
  box(g,m.deck,arcadeX,y-.077,(a+ramp)/2,2*arcadeHalf,.15,ramp-a+.24);
  const run=Math.hypot(arcadeRun,h);
  box(g,m.deck,arcadeX,y+h/2-.075,(b+ramp)/2,2*arcadeHalf,.15,run+.018).rotation.x=-Math.atan2(h,arcadeRun);
  box(g,m.charcoal,arcadeX,y+3.368,z,2*arcadeHalf+.22,.144,b-a+.26);
  for(const s of [-1,1]){
    const x=arcadeX+s*arcadeHalf;
    wall(x,a-.103,x,b,.135);
    box(g,m.wall,x,y+1.67,z,.135,3.38,b-a+.28);
    for(const delta of [.28,2.76])box(g,m.bronze,x,y+delta,z,.195,.14,b-a+.21);
  }
  for(const d of [a+1.42,a+4.55,a+7.72,a+10.91]){
    for(const s of [-1,1])box(g,m.metal,arcadeX+s*.992,y+1.65,d,.105,3.30,.172);
    box(g,m.charcoal,arcadeX,y+3.216,d,2.2,.19,.25);
    box(g,m.luminous,arcadeX,y+3.112,d,1.081,.068,.203);
  }
  root.add(batch(g));
}

function cap(list,a,b){
  // The two plans end at the same door. Close the map floods here and
  // let the collision controller pass across their common threshold.
  list.walls.push({x1:a[0],z1:a[1],x2:b[0],z2:b[1],r:.052,mapOnly:true});
}

export function upperCore(interior,network,m,lists){
  const walls=lists.map(l=>l.add),root=group('Upper Core and commercial galleries');
  interior.add(root);
  const stair=batch(opsStair(m,walls));
  stair.position.set(0,opsBase,-frame.radius);
  root.add(stair);
  const decks=[],plans={lounge:passengerLounge(m)};
  const market=marketStair(m);
  for(const area of crownFloors){
    const {number,level,y}=area,mall=isMall(level);
    const result=number<=3?saucerDeck(m,number):upperHub(m,number);
    const floor=group('Upper Core Level '+number),center=group('Hub '+number);
    floor.position.y=y-frame.deck;root.add(floor);
    center.position.z=-frame.radius;
    floor.add(center);center.add(result.mesh);
    const wall=walls[level];
    const central=mall?(x,z,a,b,r)=>wall(x,z-frame.radius,a,b-frame.radius,r):wall;
    for(const edge of result.walls)central(...edge);
    decks.push({floor,result,area});
    if(!mall)continue;
    spine(center,m,central,number);
    if(number===5)observationGallery(center,m,central);
    barrel(center,m,central,{...curve(0,360,aisle),cuts:cutsFor(level)});
    for(const site of commercialRooms.filter(p=>p.level===level)){
      const plan=plans[site.kind]??=commercialSuite(m,site.kind);
      const chamber=place(plan.mesh.clone(),site.pose);
      chamber.name=site.id;
      if(site.kind==='holo'){
        const plate=group(site.id+' entrance');plate.rotation.y=Math.PI;
        box(plate,m.charcoal,0,2.887,.031,2.63,.417,.082);
        letters(plate,site.id.toUpperCase(),m.amber,2.31,2.887,.216,.079);
        chamber.add(plate);
      }
      if(site.kind==='lounge'){
        const plate=group(site.id+' entrance');
        plate.rotation.y=Math.PI;plate.position.z=.12;
        box(plate,m.bronze,0,2.968,-.023,4.22,.427,.08);
        box(plate,m.charcoal,0,2.968,.029,4.09,.327,.028);
        letters(plate,site.id.toUpperCase(),m.trim,3.78,2.968,.175,.047);
        for(const s of [-1,1])box(plate,m.teal,s*1.95,2.968,.050,.040,.140,.016);
        chamber.add(plate);
        box(chamber,m.deck,0,-.077,-.016,3.10,.15,.14);
        box(chamber,m.charcoal,0,3.22,-.016,3.10,.147,.14);
      }
      floor.add(chamber);
      wallAt(wall,site.pose,plan.walls);
    }
    for(const site of stairWells){
      if(level===30){
        const well=place(market.mesh.clone(),site.pose);
        well.name=site.id;floor.add(well);
      }
      wallAt(wall,site.pose,market.walls[level]);
      cap(lists[level],locate(site.pose,0,4.8),locate(site.pose,0,6.85));
    }
  }
  arcadePassage(root,m,walls[30]);
  for(const level of [2,30])cap(lists[level],[arcadeX-arcadeHalf,suiteFace],[arcadeX+arcadeHalf,suiteFace]);
  root.add(upperBridges(m,walls[30]),ringGalleries(m,walls[30]));
  for(const {door} of bridgeSites)for(const level of [0,30])cap(lists[level],...door);
  const carRoot=group('Third vertical shaft');network.add(carRoot);
  carRoot.add(shaft(m,crownLine,crownFloors));
  const car=transitCar(carRoot,m,crownLine,s=>walls[s.level]);
  return {root,decks,plans,market,car};
}
