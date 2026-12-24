import {group,batch,box} from './parts.js';
import {letters} from './fronts.js';
import {bayRoom} from './bay.js';
import {boardingTunnel} from './boarding-tunnel.js';
import {runabout,hatch,sill} from './runabout-09.js';
import {landings,bayGate,bayOffset,ascent} from './hangar-layout.js';
import {bayType,docked} from './bay-plan.js';
import {bayGallery} from './bay-gallery.js';
import {bayWorkshop} from './bay-workshop.js';
import {bayHoist} from './bay-hoist.js';
import {place} from './express.js';
import {locate} from './ring-layout.js';

function pad(m){
  const p=group('Runabout elevator');
  box(p,m.charcoal,0,-.68,0,29.98,1.19,21.77);
  box(p,m.metal,0,-.13,0,29.88,.222,21.713);
  for(let z=-2;z<=2;z++){
    box(p,m.deck,0,-.038,z*4.325,29.71,.042,4.297);
    for(let i=-3;i<=3;i++){
      box(p,m.metal,4.231*i,-.017,z*4.325,4.184,.027,4.225);
    }
  }
  for(const s of [-1,1]){
    for(const z of [-1,1]){
      box(p,m.brass,10.29*s,-.001,8.61*z,5.64,.008,.51);
      box(p,m.brass,13.31*s,-.001,6.41*z,.45,.008,4.91);
      box(p,m.luminous,14.042*s,-.001,z*9.71,.74,.01,.18);
      box(p,m.rust,2.01*s,-.001,z*1.91,3.33,.009,.33);
      box(p,m.rust,3.56*s,-.001,z*1.17,.33,.009,1.68);
    }
    for(let i=-3;i<=3;i++){
      box(p,m.luminous,i*3.74,-.002,10.111*s,2.43,.007,.121);
    }
    for(let i=-2;i<=2;i++){
      box(p,m.brass,i*2.68,-.002,s*8.61,1.632,.012,.522);
    }
    box(p,m.cream,0,-.005,s*6.25,24.3,.008,.061);
    box(p,m.cream,0,-.005,s*5.44,24.3,.008,.061);
    box(p,m.bronze,0,-1.49,s*7,25.6,.47,2.03);
  }
  return batch(p);
}
function gangway(container,m,wall){
  return boardingTunnel(container,m,wall,hatch);
}

function threshold(g,m){
  const p=group('Habitat bay entrance');
  p.position.set(bayGate,0,bayOffset);p.rotation.y=-Math.PI/2;
  g.add(p);
  for(const s of [-1,1]){
    box(p,m.bronze,2.29*s,1.632,0,.29,3.296,.52);
    box(p,m.charcoal,2.168*s,1.398,0,.117,2.786,.55);
    box(p,m.luminous,2.116*s,1.311,0,.047,2.351,.566);
    box(p,m.brass,1.802*s,2.78,0,.997,.201,.521).rotation.z=-s*.778;
  }
  box(p,m.rust,0,2.961,0,4.44,.672,.512);
  box(p,m.glassDark,0,2.961,.263,3.91,.528,.048);
  letters(p,'RUNABOUT BAY',m.luminous,3.38,2.946,.237,.309);
  box(p,m.brass,0,-.021,0,4.87,.061,.596);
}

export function hangar(root,m,wall,galleryWall){
  const local=(pose,record)=>(a,b,c,d,r)=>record(...locate(pose,a,b),...locate(pose,c,d),r);
  const cache=new Map(),fleet=[],facilities=[];
  const table=pad(m);
  for(const station of landings){
    const {pose,letter}=station,variant=bayType(letter),occupied=docked(letter);
    const add=local(pose,wall);
    const room=place(group('Launch bay '+letter),pose);
    root.add(room);
    // All six bays share the two base shells. Only a berth with a
    // runabout supplies an opening in the pit guard.
    if(!cache.has(occupied)){
      const edges=[],upper=[];
      const chamber=bayRoom(m,(...line)=>edges.push(line),occupied);
      threshold(chamber,m);
      bayGallery(chamber,m,(...line)=>edges.push(line),(...line)=>upper.push(line));
      cache.set(occupied,{edges,upper,structure:batch(chamber)});
    }
    const {edges,upper,structure}=cache.get(occupied);
    room.add(structure.clone());
    for(const line of edges)add(...line);
    const above=local(pose,galleryWall);
    for(const line of upper)above(...line);
    const shop=group('Module service '+letter);
    bayWorkshop(shop,m,add,variant);
    const platform=table.clone();
    platform.position.y=-sill;
    room.add(batch(shop),platform);
    const support=bayHoist(room,m,variant);
    support(0);
    facilities.push({station,room,platform,support});
    if(!occupied)continue;
    const ramp=gangway(room,m,add);
    const berth={...pose,angle:pose.angle+Math.PI/2};
    const ship=runabout(m,local(berth,wall));
    root.add(place(ship.body,berth));
    const [x1,z1]=locate(pose,hatch-.818,10.94),[x2,z2]=locate(pose,hatch+.818,10.94);
    function position(height,retraction,door){
      platform.position.y=-sill+ascent*height;
      support(height);
      ramp(retraction);
      ship.close(door);
    }
    fleet.push({station,berth,room,body:ship.body,platform,position,gap:{x1,z1,x2,z2,r:.085}});
  }
  return {...fleet[0],fleet,facilities};
}
