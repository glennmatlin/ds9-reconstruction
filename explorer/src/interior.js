import * as T from 'three';
import {passengerRise} from './place-decks.js';
import {cabinShell,cabinWall} from './lift-cabin.js';
import {fitTracks} from './lift-doors.js';
import {opsLeaf,opsHeader} from './ops-doors.js';
import {streetLifts} from './stage.js';
import {ringGates} from './ring-gates.js';
import {buildPortGallery} from './port-four-gallery.js';
import {exchange} from './exchange.js';
import {jumja} from './jumja.js';
import {eastKiosk} from './east-kiosk.js';
import {finishes} from './interior-finishes.js';
import {box,slab,group,batch,put} from './parts.js';
import {galleryRail} from './gallery-railing.js';
import {galleryGlazing} from './gallery-glazing.js';
import {jambs,throat} from './windows.js';
import {arcade} from './arcade.js';
import {buildPier,pierShoulder} from './quark-pier.js';
import {backPerimeter} from './spiral-plan.js';
import {buildBar} from './bar.js';
import {transit} from './transit-plan.js';
import {deck,arc,home,locate,stations,doorX} from './ring-layout.js';
import {housing} from './housing.js';
import {crownFloor,crownFloors} from './upper-plan.js';
import {lookoutLights} from './lookout-plan.js';
import {upperCore} from './upper-core.js';
import {midFloors} from './midcore-plan.js';
import {midcore} from './midcore.js';
import {upperHomes} from './housing-plan.js';
import {plants} from './service-plan.js';
import {serviceFloors} from './service-floors.js';
import {buildArrival} from './arrival.js';
import {bayUpper} from './bay-plan.js';
import {rings} from './rings.js';
import {pylonLighting,pylonTerminals} from './pylon-terminal.js';
import {terminals} from './pylon-layout.js';
import {insideBay} from './hangar-layout.js';
import {cabinDisplay} from './cabin-display.js';
import {lowerEdge} from './stage.js';
import {templeRoom} from './temple.js';
import {westShop} from './west-shop-plan.js';
import {buildWestShop} from './west-shop.js';
import {publicRooms,diningRoom} from './public-rooms.js';
import {buildOpsRoom} from './ops.js';
import {promenadeRoof} from './promenade-roof.js';
import {eastInner,eastOuter,landing,opsBase,names,service,destination,wardLevel,wardFloor} from './transport.js';
import {buildWardroom,wardLights} from './wardroom.js';
import {facade,letters} from './fronts.js';
import {buildHalls,hallLights} from './viewing-halls.js';
import {concourse,publicLights} from './concourse.js';
import {tenants,tenantLights} from './tenants.js';
import {bladeFloors} from './blade-plan.js';
import {buildServiceCircuits} from './trunk-geometry.js';
import {buildTrunkGates} from './trunk-gates.js';
import {buildColumn} from './column-rooms.js';
import {columnFloors} from './column-plan.js';
import {buildManifolds} from './ore-manifold.js';
import {buildOreLines} from './ore-lines.js';
import {buildRescue} from './rescue.js';
import {buildBlades} from './blade-rooms.js';
import {lowerLoops} from './annex-plan.js';
import {buildAnnex} from './annex.js';
import {supplyDecks} from './supply-plan.js';
import {buildSupplies} from './supply-decks.js';
import {buildDelivery} from './delivery.js';
import {airlock,secondAirlock,midpoint,liftPoint,landingA,landingB,frame,wallList,galleryHeight} from './walk.js';

const width=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const angle=(a,b)=>Math.atan2(a[1]-b[1],b[0]-a[0]);
function at(g,a,b,node){
  const [x,z]=midpoint(a,b);
  node.rotation.y=angle(a,b);
  node.position.set(x,0,z);
  g.add(node);
  return node;
}
function line(g,m,a,b,y,h,d) {
  const [x,z]=midpoint(a,b);
  const part=box(g,m,x,y,z,width(a,b)+0.004,h,d);
  part.rotation.y=angle(a,b);return part;
}
function beam(g,m,start,end,r){
  const a=new T.Vector3(...start),b=new T.Vector3(...end);
  const center=a.clone().lerp(b,0.5);
  const obj=put(g,new T.CylinderGeometry(r,r,a.distanceTo(b),8),m,...center);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
}

const sideA=airlock[0];
const walkway=lowerEdge.slice(1,-1).map(([x,z])=>[x,z-1.04]);
const bridgeL=[-8.87,walkway[1][1]-0.45],bridgeR=[-5.33,walkway[2][1]-0.24];
const upperEdge=[[-12.3,0.09],bridgeL,bridgeR,[0,3.28],[5.5,2.78],[10,1.58],[13.1,0.09]];
// The continuous floor follows a conditional production-plan trace. The
// shop depths, gallery and crossbridge are deliberate reconstruction choices.
function street(g,m,ground){
  const deck=[...airlock.slice(2),sideA,...westShop.front,landingA,
    liftPoint(1.46,0.016),liftPoint(1.46,-2.3),...backPerimeter,
    liftPoint(-1.46,-2.3,0,1),liftPoint(-1.46,0.016,0,1),
    eastOuter,[11.25,-6.1],[15.75,-4.45],secondAirlock[0],secondAirlock[3],secondAirlock[2],...lowerEdge.slice().reverse()];
  slab(g,m.deck,deck,-0.09,0.18);
  g.add(promenadeRoof(m));
  const front=(type,a,b)=>{
    at(g,a,b,facade(m,type,width(a,b)));
    ground(...a,...b,0.14);
    line(g,m.bronze,a,b,3.36,0.18,0.24);
  };
  for(let i=1;i<lowerEdge.length;i++){
    const a=lowerEdge[i-1],b=lowerEdge[i];
    const type=['','utility',null,'utility',null,'shop','utility',null][i];
    if(i===5)exchange(g,m,ground);
    else if(type){front(type,b,a);continue;}
    line(g,m.bronze,a,b,3.36,0.18,0.24);
  }
  const [westShopLeft,westShopRight]=westShop.front;
  front('utility',sideA,westShopLeft);
  front('utility',westShopRight,landingA);
  buildPier(g,m,ground);
  const right=[eastInner,eastOuter,[11.25,-6.1],[15.75,-4.45],secondAirlock[0]];
  front('shop',right[2],right[3]);
  for(const sign of [-1,1]){
    const a=pierShoulder(sign), b=sign<0?landingB:eastInner;
    line(g,m.bronze,a,b,3.04,0.64,0.36);
    line(g,m.amber,a,b,2.76,0.044,0.38);
    line(g,m.brass,a,b,0.012,0.024,0.24);
    box(g,m.rust,b[0],1.54,b[1],.29,3.08,.30);
    ground(...b,...b,.18);
    // Paired tile seams and inset metal guide strips follow the lower floor.
    for(let n=0;n<16;n++){
      const x=sign*n*0.86, end=x+sign*0.86;
      const arc=x=>1.99-0.0204*x*x;
      const a=[x,arc(x)],b=[end,arc(end)];
      const shift=(p,k)=>[p[0],p[1]+k];
      slab(g,m.tile,[shift(a,-1.22),shift(b,-1.22),shift(b,1.22),shift(a,1.22)],0.004,0.008);
      line(g,m.ink,shift(a,-1.22),shift(a,1.22),0.009,0.005,0.016);
      for(const edge of [-1,1]){
        line(g,m.ink,shift(a,1.22*edge),shift(b,1.22*edge),0.009,0.008,0.13);
        line(g,m.cream,shift(a,1.22*edge),shift(b,1.22*edge),0.013,0.006,0.041);
      }
    }
  }
  // Partition behind the galleries and above Quark's two entrances.
  const upper=[sideA,...westShop.front,landingA,landingB,pierShoulder(-1),pierShoulder(1),...right];
  for(let i=1;i<upper.length;i++){
    const a=upper[i-1],b=upper[i];
    if(a===landingA||b===landingA) continue;
    line(g,m.wall,a,b,5.22,3.9,0.18);
    line(g,m.charcoal,a,b,4.95,1.75,0.22);
    line(g,m.glassDark,a,b,4.95,1.56,0.25);
    for(const y of [3.88,6.02,6.8])line(g,m.brass,a,b,y,0.055,0.29);
    const n=Math.ceil(width(a,b)/1.3);
    for(let j=0;j<n;j++) {
      const k=j/n;
      const x=a[0]*(1-k)+b[0]*k,z=a[1]*(1-k)+b[1]*k;
      box(g,m.bronze,x,5.11,z,0.15,3.8,0.34).rotation.y=angle(a,b);
    }
  }
  for(let j=-6;j<=6;j++){
    const x=j*2.28,z=1.45-0.02*x*x;
    const seg=group('Overhead bay');
    g.add(seg);seg.position.set(x,0,z);seg.rotation.y=Math.atan(0.04*x);
    for(const side of [-1,1]){
      for(const x of [-.70,.70])box(seg,m.metal,x,7.14,side*.72,.064,.32,.082);
      box(seg,m.charcoal,0,6.89,side*0.72,1.86,0.18,1.21);
      box(seg,m.luminous,0,6.78,side*0.72,1.54,0.06,0.94);
      for(let strip=-5;strip<=5;strip++)box(seg,m.bronze,strip*0.135,6.737,side*0.72,0.019,0.025,0.95);
    }
  }
}

function airlockRoom(g,m,wall,plan){
  const [a,b,c,d]=plan;
  for(const [p,q] of [[b,c],[c,d],[d,a]]){
    if(p===c||plan===airlock&&p===d)continue;
    wall(...p,...q);
    line(g,m.wall,p,q,1.59,3.2,0.16);
    for(let i=0;i<9;i++)line(g,i%2?m.rust:m.charcoal,p,q,0.3+i*0.34,0.082,0.22);
    // Stop the light housings short of the transverse lift portal.
    const inset=(u,v)=>u.map((x,j)=>x+.035*(v[j]-x)/width(u,v));
    const trim=plan===secondAirlock?(p===b?[p,inset(q,p)]:[inset(p,q),q]):[p,q];
    line(g,m.luminous,...trim,2.45,0.06,0.27);
  }
  slab(g,m.bronze,plan,3.07,0.23);
  const arch=at(g,a,b,group('Arrival threshold'));
  const w=width(a,b);
  const center=midpoint(a,b);
  const offset=0.83/w;
  const left=[center[0]+offset*(a[0]-b[0]),center[1]+offset*(a[1]-b[1])];
  const right=[center[0]+offset*(b[0]-a[0]),center[1]+offset*(b[1]-a[1])];
  wall(...a,...left);wall(...b,...right);
  for(const s of [-1,1]){
    box(arch,m.rust,s*(w/4+0.445),1.5,0,w/2-0.89,3,0.3);
    box(arch,m.bronze,s*0.91,1.15,0,0.16,2.3,0.38);
    box(arch,m.amber,s*0.83,1.15,-0.025,0.045,2.2,0.4);
  }
  box(arch,m.bronze,0,2.82,0,w,0.68,0.37);
  for(let i=0;i<16;i++){
    const a=Math.PI*(i+0.5)/16;
    const tile=box(arch,m.rust,Math.cos(a)*1.05,1.71+Math.sin(a)*1.05,0,0.48,0.26,0.42);
    tile.rotation.z=a;
  }
  box(arch,m.charcoal,0,4.98,0,w,4.18,0.3);
}

// The shell has five exterior panes per provisional bay. Three of those
// bearings fall within this fragment. The jambs narrow toward the facade.
function viewWall(g,m,centers,extent){
  const solid=(a,b)=>{
    const w=b-a,x=(a+b)/2;
    box(g,m.wall,x,5.27,5.417,w,3.85,0.176);
    box(g,m.charcoal,x,5.28,5.41,w-0.14,3.58,0.1);
    const n=Math.max(1,Math.floor(w/1.82));
    for(let i=0;i<n;i++){
      const cx=a+(i+0.5)*w/n;
      box(g,m.rust,cx,5.29,5.35,w/n-0.13,3.42,0.11);
      for(let k=0;k<17;k++)box(g,m.bronze,cx,3.71+k*0.194,5.25,w/n-0.17,0.083,0.1);
      for(const side of [-1,1]){
        const xx=cx+side*(w/n-0.1)/2;
        box(g,m.metal,xx,5.32,5.2,0.12,3.7,0.29);
        beam(g,m.trim,[xx,3.48,5.12],[xx-side*0.36,7.1,5.12],0.049);
      }
    }
  };
  let from=-extent;
  for(const cx of centers){
    throat(g,m,cx);
    solid(from,cx-1.27);from=cx+1.27;
    box(g,m.metal,cx,3.57,5.53,2.54,0.34,0.7);
    box(g,m.metal,cx,7,5.418,2.54,0.3,0.476);
    // Continuous oval rim in a rectangular panel. Its opening looks onto
    // the same metric rings, pylons and sky as the exterior flight camera.
    const shape=new T.Shape();
    shape.moveTo(-1.31,-1.74);shape.lineTo(1.31,-1.74);shape.lineTo(1.31,1.74);
    shape.lineTo(-1.31,1.74);shape.closePath();
    const hole=new T.Path();hole.absellipse(0,0,1.06,1.56,0,Math.PI*2,false);
    shape.holes.push(hole);
    put(g,new T.ExtrudeGeometry(shape,{depth:0.328,bevelEnabled:true,bevelSegments:2,bevelThickness:0.07,bevelSize:0.065}),m.bronze,cx,5.29,5.3);
    const trim=put(g,new T.TorusGeometry(1.105,0.049,7,50),m.brass,cx,5.29,5.222);
    trim.scale.y=1.46;
    for(const s of [-1,1]){
      beam(g,m.trim,[cx+s*1.52,3.46,5.09],[cx+s*1.02,7.13,5.05],0.106);
      box(g,m.amber,cx+s*1.32,4.13,5.1,0.045,0.81,0.084);
    }
    box(g,m.charcoal,cx,3.69,5.07,2.6,0.06,0.4);
  }
  solid(from,extent);
}

function gallery(g,m,wall){
  const left=[-12.3,5.412],right=[13.1,5.412];
  const cornerL=[-9.25,-2.97],cornerR=[-5.33,-1.93];
  slab(g,m.metal,[...upperEdge,right,left],galleryHeight-0.105,0.21);
  slab(g,m.deck,[bridgeL,cornerL,landingA,landingB,cornerR,bridgeR],3.295,0.21);
  const annex=[-10.65,-6.19],turn=[-10.92,-3.73];
  slab(g,m.deck,[cornerL,turn,annex,landingA],galleryHeight-.105,.21);
  galleryRail(g,m,[upperEdge[0],bridgeL,cornerL,turn,annex],wall);
  galleryRail(g,m,[landingB,cornerR,...upperEdge.slice(2)],wall);
  for(const [a,b] of [[bridgeL,cornerL],[cornerL,turn],[turn,annex],[landingB,cornerR],[cornerR,bridgeR]]){
    line(g,m.bronze,a,b,3.05,0.16,0.27);
  }
  for(const [a,b] of [[upperEdge[0],left],[upperEdge.at(-1),right]]){
    wall(...a,...b);
    line(g,m.rust,a,b,5.25,3.78,0.18);
    for(let i=0;i<9;i++)line(g,m.metal,a,b,3.64+i*0.37,0.15,0.22);
  }
  for(let i=-11;i<=12;i++){
    const front=upperEdge.findIndex(p=>p[0]>=i);
    if(front<=0)continue;
    const a=upperEdge[front-1],b=upperEdge[front];
    const start=a[1]+(i-a[0])/(b[0]-a[0])*(b[1]-a[1]);
    line(g,m.charcoal,[i,start],[i,5.55],3.404,0.007,0.021);
  }
  for(const x of [-8.63,-5.79])line(g,m.brass,[x,-2.4],[x,2],3.407,0.012,0.066);

  // The lower sill projects beyond the window ribs into the gallery.
  wall(left[0],5.04,right[0],5.04,0.18);
  box(g,m.charcoal,3,1.68,5.56,5.60,3.37,0.22);
  galleryGlazing(g,m,jambs,13.17);
  for(let i=1;i<lowerEdge.length;i++){
    const [x0,z0]=lowerEdge[i-1],[x1,z1]=lowerEdge[i];
    slab(g,m.charcoal,[[x0,z0],[x1,z1],[x1,5.6],[x0,5.6]],3.27,0.12);
  }
}

function lift(g,m,wallLists,bank){
  const housing=group(bank?'Direct lift B':'Gallery lift A');
  const levels=service(bank);
  for(const level of levels){
    const wall=wallLists[level];
    const point=(u,d)=>liftPoint(u,d,level,bank);
    const clear=level===0?streetLifts[bank].width/2:1;
    for(const sign of [-1,1]){
      wall(...point(sign*clear,0),...point(sign*1.94,0),.14);
      wall(...point(sign*clear,0),...point(sign*cabinWall[0][0],cabinWall[0][1]),.091);
    }
    for(let i=1;i<cabinWall.length;i++){
      wall(...point(...cabinWall[i-1]),...point(...cabinWall[i]),.133);
    }
  }
  const cab=group(bank?'Direct cabin':'Moving lift cabin');
  housing.add(cab);
  const initial=bank?3:0;
  const home=landing(initial,bank);
  cab.position.set(home.x,home.y,home.z);cab.rotation.y=home.angle;
  const shutters=[];
  for(const sign of [-1,1]){
    const leaf=group('Cabin door');
    cab.add(leaf);leaf.position.set(sign*0.5,0,-0.174);shutters.push(leaf);
    box(leaf,m.charcoal,0,1.370,0,1.004,2.714,0.041);
    box(leaf,m.metal,0,1.35,-0.029,0.92,2.52,0.026);
    box(leaf,m.amber,-sign*0.418,1.36,-0.046,0.027,2.27,0.018);
    for(const y of [0.41,0.52,2.22])box(leaf,m.brass,0,y,-0.046,0.82,0.04,0.015);
  }
  const display=cabinDisplay(shutters,m,bank,initial);
  shutters.forEach((leaf,i)=>fitTracks(leaf,m,i?1:-1,true));
  // Returns overlap the shutter edges from inside, including the corners
  // where the jambs meet the cabin's ceiling, floor and side walls.
  for(const side of [-1,1]){
    // A narrow reveal between the tracks blocks diagonal views into the shaft.
    box(cab,m.charcoal,side*1.16,1.368,-.159,.35,2.736,.005);
    box(cab,m.charcoal,side*1.167,1.38,-.274,.364,2.76,.087);
    box(cab,m.bronze,side*1.101,1.37,-0.305,0.264,2.75,0.078);
    box(cab,m.brass,side*0.991,1.37,-0.351,0.018,2.75,0.015);
  }
  box(cab,m.charcoal,0,2.732,-0.278,2.37,0.092,0.08);
  cabinShell(cab,m);
  for(let i=0;i<2;i++){
    box(cab,m.charcoal,0,1.69+i*0.27,-1.99,0.56,0.26,0.035);
    box(cab,i?m.amber:m.teal,0,1.69+i*0.27,-1.96,0.47,0.134,0.035);
  }
  const signs=levels.map(level=>{
    const label=group('Car destinations from '+names[level]);
    letters(label,names[destination(level,bank)].toUpperCase(),m.charcoal,0.406,1.69,0.057,-1.942);
    const other=destination(level,bank,true);
    if(other===wardLevel){
      letters(label,'WARDROOM',m.charcoal,.406,1.986,.043,-1.942);
      letters(label,'UPPER CORE 13',m.charcoal,.406,1.927,.036,-1.942);
    }else letters(label,names[other].toUpperCase(),m.charcoal,.406,1.96,.057,-1.942);
    const panel=batch(label);
    panel.visible=level===initial;
    cab.add(panel);return {level,panel};
  });
  box(cab,m.charcoal,0,1.417,-1.991,0.56,0.225,0.035);
  box(cab,m.metal,0,1.417,-1.963,0.473,0.016,0.025);
  for(let i=-5;i<=5;i++)box(cab,m.brass,i*0.045,1.392,-1.95,0.009,0.04,0.013);
  const indicator=box(cab,m.luminous,-0.225,1.428,-1.936,0.029,0.095,0.021);
  indicator.name='Car position';
  const doors=Array.from({length:wardLevel+1},()=>[]);
  for(const level of levels){
    const root=group('Turbolift landing '+level);
    const pose=landing(level,bank),floor=0;
    root.position.set(pose.x,pose.y,pose.z);root.rotation.y=pose.angle;g.add(root);
    const vestibule=group('Landing doors');
    vestibule.position.copy(root.position);vestibule.rotation.copy(root.rotation);housing.add(vestibule);
    const pair=doors[level];
    // Leave a 3 mm joint at the -128 mm platform edge.
    box(root,m.metal,0,-.036,-.0395,2.05,.084,.171);
    if(level===1||level===3||level===wardLevel){
      const top=level===3?4.90:3.78;
      box(root,m.wall,0,(top+3.39)/2,0,3.90,top-3.39,0.19);
      box(root,m.bronze,0,top-0.14,0.085,3.90,0.12,0.12);
    }
    for(const s of [-1,1]){
      box(root,m.bronze,s*1.466,floor+1.71,.074,0.96,3.42,.082);
      if(level===0){
        const half=streetLifts[bank].width/2;
        box(root,m.bronze,s*(1.04+half)/2,1.38,.086,1.04-half,2.76,.098);
        box(root,m.brass,s*(half+.015),1.38,.144,.03,2.76,.022);
      }
      box(root,m.wall,s*1.48,floor+1.69,0.14,0.81,3.22,0.102);
      box(root,m.amber,s*1.06,floor+1.41,0.195,0.04,2.64,0.044);
      box(root,m.charcoal,s*1.31,floor+1.43,0.22,0.31,0.55,0.11);
      for(let i=0;i<4;i++)box(root,i===3?m.amber:m.teal,s*1.31,floor+1.27+i*0.107,0.289,0.21,0.059,0.035);
      const leaf=group('Sliding leaf');
      leaf.position.set(s*0.5,floor,-0.046);vestibule.add(leaf);pair.push(leaf);
      if(level===3){leaf.position.y=.011;opsLeaf(leaf,m,s);continue;}
      box(leaf,m.rust,0,1.415,0,1,2.804,0.066);
      box(leaf,m.charcoal,-s*0.428,1.415,0,0.093,2.804,0.08);
      for(const y of [0.39,0.52,1.92,2.05])box(leaf,m.brass,0,y,0,0.97,0.03,0.086);
      const brace=box(leaf,m.bronze,0,1.24,0,0.096,1.46,0.093);brace.rotation.z=s*-0.45;
    }
    pair.forEach((leaf,i)=>fitTracks(leaf,m,i?1:-1,false));
    if(level===3){
      box(root,m.charcoal,0,3.118,-.096,3.88,.564,.022);
      opsHeader(root,m);
    }else{
      box(root,m.charcoal,0,floor+3.08,0.116,3.88,0.64,0.152);
      box(root,m.amber,0,floor+2.92,0.211,1.9,0.047,0.035);
    }
    letters(root,bank?'B   /   UPPER CORE 13':'A   /   GALLERY',m.trim,1.72,3.17,0.14,0.202);
  }
  return {housing,cab,doors,shutters,indicator,signs,initial,display};
}

export function interior(){
  const root=group('Promenade study');
  root.rotation.y=frame.angle;
  root.position.set(Math.sin(frame.angle)*frame.radius,frame.deck,Math.cos(frame.angle)*frame.radius);
  const ground=wallList(),upper=wallList(),command=wallList(),m=finishes();
  const stationary=group('Promenade architecture');
  street(stationary,m,ground.add);
  for(const plan of [airlock,secondAirlock])airlockRoom(stationary,m,ground.add,plan);
  gallery(stationary,m,upper.add);
  const ward=wallList();
  const landings=[ground.add,upper.add,null,command.add];
  landings[wardLevel]=ward.add;
  const lifts=[0,1].map(bank=>lift(stationary,m,landings,bank));
  const bar=buildBar(m,ground.add);
  const {room,study,access,accessDoors}=buildOpsRoom(m,command.add);
  const ops=group('Ops and office');
  ops.position.set(0,opsBase,-frame.radius);
  ops.add(batch(room),batch(study),access);
  root.add(batch(stationary),batch(bar),...lifts.map(l=>l.housing),ops);
  root.add(templeRoom(m,ground.add),diningRoom(m,ground.add),buildWestShop(m,ground.add));
  const roomDoors=publicRooms(root,m,ground.add);
  roomDoors.push(...accessDoors);
  roomDoors.push(arcade(root,m,upper.add));
  const upperRings=wallList(),bayWalls=wallList(),network=rings(m,ground.add,upperRings.add,bayWalls.add);
  root.add(network.root);roomDoors.push(network.door,network.familyDoor);
  const deckWalls=[ground,upper,upper,command,upperRings,...terminals.map(()=>wallList())];
  deckWalls[wardLevel]=ward;
  deckWalls[bayUpper]=bayWalls;
  for(const {level} of plants)deckWalls[level]=wallList();
  for(const {level} of upperHomes)deckWalls[level]=wallList();
  for(const {level} of midFloors)deckWalls[level]??=wallList();
  network.housing=housing(network.root,m,deckWalls.map(l=>l.add),roomDoors);
  buildTrunkGates(network.root,m,deckWalls.map(l=>l.add),roomDoors);
  network.trunks=buildServiceCircuits(network.root,m,deckWalls.map(l=>l.add));
  network.midcore=midcore(network.root,m,deckWalls.map(l=>l.add),roomDoors);
  Object.assign(network,serviceFloors(network.root,m,deckWalls.map(l=>l.add)));
  const council=buildWardroom(m,ward.add,roomDoors);
  council.position.y=wardFloor;root.add(council);
  network.pylons=pylonTerminals(network.root,m,ground.add,deckWalls.map(level=>level.add),roomDoors);
  ringGates(network.root,m,upperRings.add,roomDoors);
  buildPortGallery(network.root,m,upperRings.add,roomDoors);
  network.arrival=buildArrival(root,network.root,m,ground.add,upperRings.add);
  concourse(root,m,ground.add,roomDoors);
  buildHalls(root,m,ground.add,viewWall);
  roomDoors.push(...tenants(root,m,ground.add));
  jumja(root,m,ground.add);
  eastKiosk(root,m,ground.add);
  for(const {level} of crownFloors)deckWalls[level]=wallList();
  network.upper=upperCore(root,network.root,m,deckWalls);
  for(const {level} of supplyDecks)deckWalls[level]=wallList();
  for(const {level} of lowerLoops)deckWalls[level]=wallList();
  for(const {level} of bladeFloors)deckWalls[level]=wallList();
  for(const {level} of columnFloors)deckWalls[level]??=wallList();
  network.column=buildColumn(network.root,m,deckWalls.map(l=>l.add),roomDoors);
  network.blades=buildBlades(network.root,m,deckWalls.map(l=>l.add));
  network.oreLines=buildOreLines(network,m);
  network.oreFeeds=buildManifolds(network,m);
  network.annex=buildAnnex(network.root,m,deckWalls.map(l=>l.add));
  network.supplies=buildSupplies(network.root,m,deckWalls.map(l=>l.add));
  network.rescue=buildRescue(network.root,m,deckWalls.map(l=>l.add));
  network.delivery=buildDelivery(root,network.root,m,deckWalls.map(l=>l.add));
  root.updateMatrixWorld(true);
  return {root,lifts,roomDoors,...lifts[0],ops,network,walls:deckWalls.map(level=>level.walls)};
}

export function interiorLights(scene,{root,network,elevation}){
  scene.add(new T.HemisphereLight(0xfff1df,0xebccc9,1.18));
  const fixtures=[];
  const add=(p,color,power,range,parent=null)=>fixtures.push({p,color,power,range,parent});
  for(const [x,y,z,color,power,distance] of [
    ...publicLights(),...tenantLights(),...hallLights(),...lookoutLights(crownFloor(29).y),
    [-2.2,1.63,5.55,0xff8e42,3.4,2.26],[10.46,2.67,-8.25,0xffdebc,17,4.75],
    [14.59,2.65,-8.14,0xffd1a9,17,4.22],
    [-13.7,2.71,4.18,0xb9e8ff,17,4.03],[-8.74,2.7,4.72,0xd3f4ff,18,4.05],
    [13.97,2.70,3.35,0xffdea8,22,4.8],
    [16.87,2.63,2.17,0xffd5a5,14,3.12],[19.49,2.63,.29,0xbdedd9,18,4.8],
    [22.31,2.69,-3.38,0xffe7c3,26,5.83],[25.7,2.71,-3.2,0x94e6dc,21,4.55],
    [28,2.65,-3.2,0xffe6bf,39,7.35],[32.8,2.47,-3.2,0x9be3d3,14,4.11],
    [28,2.47,-8.1,0x9be3d3,14,4.12],[28,2.47,1.66,0x9be3d3,14,4.12],
    [-13,3.3,-2,0xffdb9f,35,9],[-6.1,2.8,0.07,0x87cedd,21,7],
    [0,5.68,1.65,0xffd395,69,11],[9,4.75,0.5,0xffd295,57,11],
    [0,4.55,-6,0xffbc74,51,10],[-7.6,6.37,2.47,0xffcf9e,31,9],
    [4,5.65,4.93,0x90ccff,15,9],
    [-9.28,6.49,-7.52,0xffdea1,20,4.75],[-9.31,6.45,-10.28,0xffd29c,20,4.5],
    [-7.18,6.45,-12.19,0xffc290,19,4.93],[-3.71,6.42,-12.16,0xffcc86,22,5.17],
    [.51,6.45,-12.11,0xffdda8,23,5.31],[3.64,6.51,-12.31,0x86dad4,15,4.48],
    [.6,6.51,-18.07,0xb3cfc9,23,7.56],[-2.55,5.46,-18.06,0xbfe6ca,8,4.66],
    [3.65,5.46,-18.06,0xc7eed5,8,4.66],[.6,6.08,-15.13,0xafd2c4,9,4.67],
    [0,opsBase+3.36,-frame.radius,0xd4edff,45,10],[-4,opsBase+4.01,-frame.radius-2,0x8fd8ed,40,9],
    [4,opsBase+3.55,2-frame.radius,0xd4c6b6,26,9],[0,opsBase+4.74,9-frame.radius,0xffc676,42,9]
  ]){

    add(new T.Vector3(x,y,z).applyMatrix4(root.matrixWorld),color,power,distance);
  }
  const at=([x,z],h,color,power,range)=>{
    const rise=elevation&&Math.abs(h)<100?passengerRise(x,z):0;
    add(new T.Vector3(x,h+deck+rise,z),color,power,range);
  };
  pylonLighting(root,at,add);
  wardLights((x,h,z,hue,power,range)=>add(new T.Vector3(x,wardFloor+h,z).applyMatrix4(root.matrixWorld),hue,power,range));
  for(let i=0,x=102;x<doorX-2.4;i++,x+=5){
    at([x,0],2.65,i%4===2?0xcce7ff:0xffdaa4,22,7);
  }
  for(let i=0;i<28;i++)at(arc(0.94+i*0.984),2.82,i%4?0xffe1bc:0xb4edf0,25,7);
  for(const x of [-3.4,3.4])for(const z of [1.71,5.2,9.64,12.24]){
    at(locate(home,x,z),2.65,z>10?0x86ccff:z>4?0xffd7a6:0xffe6c1,z>10?13:29,6.43);
  }
  at(locate(home,0,10.27),2.72,0xa5e2ff,20,5.92);
  for(const x of [645,649,655,659])for(const z of [-4.61,-8.6,-12.47]){
    at([x,z],2.79,z< -11?0xb3daff:0xffe2bd,29,6.87);
  }
  at([doorX-2.38,0],2.65,0xffc791,14,5.21);
  for(const z of [5.1,11.2,17.4,23.6])for(const x of [transit.hall.left+2,transit.hall.right-2]){
    at([x,z],3.42,z>15?0xe1f0ff:0xffe9cc,32,7.1);
  }
  for(const x of [-14,0,14])for(const z of [-9,9])at(insideBay(x,z),10.8,z>0?0xffdfba:0xd1e8ff,482,23);
  for(const x of [-16,16])for(const z of [-13,0,13])at(insideBay(x,z),4.5,0xffe5bc,50,8);
  for(const x of [-9,0,9])for(const z of [-13,13])at(insideBay(x,z),4.7,0xabdcff,64,9);
  at(insideBay(0,0),16.35,0xffebd5,620,27);
  const ships=new Map(network.launch.fleet.map(({station,body})=>[station.letter,body]));
  let craft=network.launch.body;
  for(const {body:craft} of network.launch.fleet)for(const z of [-8.49,-6.04,-2.21,2.21,5.49,8.69]){
    add(new T.Vector3(0,2.11,z),z< -5?0xddf2ff:0xffead1,z< -5?8.5:7.45,5.27,craft);
  }
  const gate=locate(stations[0].world,0,1.65);
  at(gate,frame.deck-deck+2.64,0xffdba1,14,4.56);
  add(new T.Vector3(0,2.28,0.07),0xffe2b8,7.9,4,root.getObjectByName('Ring transit cabin'));

  // Keep the browser's shader small. The lights stay fixed at their actual
  // fittings. Blender receives a light for every fixture in the full model.
  const pool=Array.from({length:scene.isScene?17:fixtures.length},()=>{
    const lamp=new T.PointLight();scene.add(lamp);return lamp;
  });
  const target=new T.Vector3(),craftPoint=new T.Vector3();
  const sun=new T.DirectionalLight(0xffdeb7,0),rim=new T.DirectionalLight(0x95cdff,0);
  sun.position.set(-940,1110,430);rim.position.set(570,250,-930);
  if(scene.isScene)scene.add(sun,rim);
  let onBoard=0;
  function illuminate(camera,letter){
    if(camera){
      craft=ships.get(letter)??network.launch.body;
      const bayY=craft.getWorldPosition(target).y-(elevation?.habitat??0);
      craft.worldToLocal(craftPoint.copy(camera.position));
      const insideMask=(1-T.MathUtils.smoothstep(Math.abs(craftPoint.x),2.5,3.47))*
        (1-T.MathUtils.smoothstep(Math.abs(craftPoint.z),10.08,11.55))*
        (1-T.MathUtils.smoothstep(Math.abs(craftPoint.y-1.15),1.22,2.55));
      onBoard=insideMask;
      const daylight=T.MathUtils.smoothstep(bayY,17,34)*(1-.94*insideMask);
      sun.intensity=2.61*daylight;rim.intensity=1.92*daylight;
      for(const f of fixtures){
        target.copy(f.p);
        if(f.parent)f.parent.localToWorld(target);
        f.score=target.distanceToSquared(camera.position);
      }
      fixtures.sort((a,b)=>a.score-b.score);
    }
    pool.forEach((light,i)=>{
      const f=fixtures[i];
      light.position.copy(f.p);
      if(f.parent)f.parent.localToWorld(light.position);
      light.color.setHex(f.color);light.intensity=f.power*(1-onBoard*(f.parent===craft ? .28 : .83));light.distance=f.range;
    });
  }
  illuminate(null);
  return illuminate;
}
