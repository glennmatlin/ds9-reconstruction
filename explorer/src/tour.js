import {kioskBypass} from './east-kiosk.js';
import {landingHigh,spiralAngle,spiralHub,stairApproach,stairPoint} from './spiral-plan.js';
import {upperPath,barPass,suitePass,spiralApproach} from './arcade-plan.js';
import {pairedVisit} from './residential-visit.js';
import {templeCenter,templeAxis} from './public-views.js';
import {replimatBank,replimatRoutes,replimatTables} from './replimat-plan.js';
import {stops as visitStarts} from './walk.js';
import {arrivalVisit,officeVisit} from './arrival-visit.js';
import {trunkVisit,returnVisit} from './trunk-visit.js';
import {accessVisit} from './access-visit.js';
import {portVisit} from './port-four-visit.js';
import {bedCenter} from './exam-plan.js';
import {clinicVisit} from './clinic-visit.js';
import {publicVisit} from './public-visit.js';
import {postRoute,deskStop,deskGaze} from './security-plan.js';
import {commandVisit,marketVisit} from './upper-visit.js';
import {transferVisit} from './cargo-visit.js';
import {columnVisit} from './column-visit.js';
import {boatTrip} from './rescue-visit.js';
import {controlVisit,processingVisit} from './processing-visit.js';
import {bladeVisit} from './blade-visit.js';
import {annexVisit} from './annex-visit.js';
import {supplyVisit} from './supply-visit.js';
import {deliveryVisit} from './delivery-visit.js';
import {shopVisit} from './market-visit.js';
import {midVisit} from './midcore-visit.js';
import {neighborhoodVisit} from './housing-visit.js';
import {serviceVisit} from './service-visits.js';
import {fourPath,worksPath} from './freight.js';
import {familyWalk,familyPlace,familyViews} from './family-plan.js';
import {sill,approach,circuit} from './wardroom-plan.js';
import {liftPoint,landing,names,wardLevel} from './transport.js';
import {lines} from './pylon-layout.js';
import {bayVisit} from './bay-visit.js';
import {insideBay,aboard,bay,bayAt} from './hangar-layout.js';
import {docked} from './bay-plan.js';
import {primary} from './primary-plan.js';
import {stations,locate,home,arc,relative,ringLevel} from './ring-layout.js';
import {suites,midpoint,spawn} from './stage.js';
import {westPath,eastPath,west,east,streetPath,pupilAisle,school,tailor,fittingRoom,halls,mallPoint} from './promenade-plan.js';

const walk=(x,z,gaze,pitch=-0.065)=>({point:[x,z],gaze,pitch});
const see=(x,z,pitch=-0.10,hold=0.68)=>({gaze:[x,z],pitch,hold});
const call={use:'Call turbolift'};
const ride=(name,bank=0,alternate=false)=>({use:name,bank,alternate});
const [clinic,security]=suites.map(s=>midpoint(...s.outline));
const gallery=liftPoint(0,2.8);
function holdingVisit(){
  const enter=postRoute.slice(1).map((p,i)=>{
    const gaze=i===1||i===2?postRoute[4]:i+1===deskStop?deskGaze:postRoute[i+2]||[31,-3.2];
    return walk(...p,gaze,-.046);
  });
  const back=postRoute.slice(0,-1).reverse();
  return [
    ...enter.slice(0,deskStop),see(...deskGaze,-.216,.86),...enter.slice(deskStop),
    see(28.05,-6.91,-.091,.9),see(31.9,-3.2,-.125,1.05),see(28.05,.6,-.12,.95),
    ...back.map((p,i)=>walk(...p,back[i+1]||security,-.065))
  ];
}
const rampLanding=walk(-7.24,1.50,[-7.24,-2]);
function arcadeLoop(){
  const follow=(route,last,pitch=-.084)=>route.map((p,i)=>walk(...p,route[i+1]||last,pitch));
  const approach=spiralApproach.toReversed().slice(1);
  const far=stairApproach(-1);
  return [
    ...follow(upperPath,suitePass[0]),...follow(suitePass,[.6,-22.2]),
    see(.6,-21.35,.137,1.25),see(4.8,-19.32,.01,.78),see(.6,-13.86,-.056,.85),
    ...follow(suitePass.toReversed().slice(1),upperPath.at(-1)),
    walk(...upperPath.at(-1),barPass[0]),...follow(barPass,[0,-5.48]),
    walk(-1.13,-9.89,[0,-5.88],-.42),see(0,-4.11,-.56,1.68),
    walk(2.20,-9.89,landingHigh(1)),walk(...landingHigh(1),stairPoint(1,.92),-.43),
    see(...stairPoint(1,.95),-.53,.28),{spiral:1,down:true},
    ...follow(approach,[0,-2.24]),walk(0,-2.24,far[0]),...follow(far,stairPoint(-1,.10)),
    see(...stairPoint(-1,.12),-.098,.31),{spiral:-1,down:false},
    ...follow(barPass.toReversed(),upperPath.at(-1)),
    ...follow(upperPath.toReversed(),[-7.24,1.5])
  ];
}
// The full visit includes the long gallery and the walk around the desk.
// Keep the short Core route at the public side of the desk.
const deskView=see(0,9.22,-.13,1.3);
const upperVisit=()=>publicRooms.flatMap(s=>s===rampLanding?[s,...arcadeLoop()]:
  s===deskView?[s,...officeVisit()]:[s]);

function spiralStep(visitor,step,start,elapsed,dt){
  const label=step.down?'Descend stairs':'Climb stairs';
  if(start){
    if(visitor.context()!==label)throw Error('Expected '+label+', got '+visitor.context());
    visitor.use();
  }
  const f=Math.max(0,Math.min(1,((elapsed+.18)/6.2-.1)/.8));
  const phase=spiralAngle(step.spiral,step.down?1-f:f);
  const sign=step.spiral*(step.down?-1:1);
  const yaw=Math.atan2(sign*Math.sin(phase),-sign*Math.cos(phase));
  const turn=shortest(yaw-visitor.heading);
  const tilt=(step.down?-.56:.12)-visitor.tilt;
  visitor.turn(-damp(turn,2.35,dt)/2.12,-damp(tilt,.65,dt)/2.12);
  visitor.update(keys,dt);
  return visitor.place!=='Quark’s stairs';
}
function diningVisit(){
  const {replicators:bank,dining}=replimatRoutes;
  const leg=(path,goal)=>path.map((point,i)=>walk(...point,path[i+1]??goal,-.105));
  // Look down both aisles from the fork. The complete routes remain
  // available on foot, including the two narrower ends between the chairs.
  const table=replimatTables[0].point;
  const west=bank.slice(0,5),south=dining.slice(0,4);
  return [
    ...leg(west,replimatBank.point),see(...replimatBank.point,-.209,1.05),
    ...leg(west.slice(2,-1).reverse(),south[1]),
    ...leg(south.slice(1),table),see(...table,-.165,1.20),
    ...leg(south.slice(0,-1).reverse(),[9,-2.9])
  ];
}
const publicRooms=[
  walk(-14,-2.6),walk(-11,-2.25,[-8,0]),walk(-9.1,0.35,clinic),
  walk(...clinic),walk(-10.78,4.3,bedCenter,-0.19),
  see(...bedCenter,-0.267,1.1),see(-13,5.40,-0.13,0.65),
  walk(...clinic),walk(-9.1,0.35,[-7,0]),walk(-7,0,[-3,1]),
  walk(-4,1.8,templeCenter),walk(...templeAxis(-2.55),templeCenter),see(...templeCenter,-.15,.82),
  walk(...templeAxis(-.70),templeAxis(1.12)),walk(...templeAxis(.62),templeAxis(1.22)),
  see(-3.50,5.97,-.164,1.1),see(-1.85,6.18,-.54,.74),
  walk(...templeAxis(-.70)),walk(...templeAxis(-2.55),[-2.6,-1.55]),walk(-2.6,-1.55,[0,-4.6]),
  walk(0,-2.24,[0,-7]),see(0,-7,0.03,1.3),see(...spiralHub(1),0.22),
  walk(-2.6,-1.55,[-4,1.8]),walk(-4,1.8,[-7,0]),walk(-7,0,liftPoint(0,0)),
  walk(...liftPoint(0,2.45)),see(...liftPoint(0,0),-0.035,0.35),call,
  walk(...liftPoint(0,-1)),see(...liftPoint(0,-2),0.08,0.65),ride('gallery'),
  walk(...gallery),walk(-7,-1.3,[-7.24,3.86]),walk(-7.24,1.5,[0,1.45],-0.21),
  walk(-7.24,3.86,[0,3.86]),walk(0,3.86,[0,4.97],0),
  see(0,7,-0.13,2.3),walk(-7.24,3.86),rampLanding,
  walk(-7,-1.3,liftPoint(0,0)),walk(...gallery,liftPoint(0,0)),
  walk(...liftPoint(0,-1)),see(...liftPoint(0,-2),0.08,0.58),ride('Ops',0,true),
  walk(-4.36,-0.87,[0,-0.5]),walk(-2.08,-0.87,[0,-0.5],-0.16),
  walk(-1.48,0.62,[0,0],-0.12),walk(-1.17,1.7,[0,0],-0.12),
  walk(0,2.14,[0,-1]),see(0,-2,0.15,1.1),walk(0,4.74,[0,8.5],0.12),
  walk(0,6.92,[0,9.22]),deskView,walk(0,4.74,[0,0],-0.14),
  walk(0,2.14,[0,0],-0.2),walk(1.17,1.7,[3.1,-0.87]),walk(1.48,0.62,[5.9,-0.87]),
  walk(2.08,-0.87,[5.9,-0.87]),walk(4.36,-0.87),call,
  walk(...liftPoint(0,-1,3,1)),see(...liftPoint(0,-2,3,1),0.06,0.45),ride('Promenade',1),
  walk(...liftPoint(0,1,0,1)),walk(8,-0.4,[9,-2.9]),
  walk(9,-2.9,[9.61,-5.69]),...diningVisit(),
  walk(9,-2.9,[11.03,-1.02]),walk(11,-2.25,security),
  walk(11.03,-1.02,security),walk(...security),walk(13.50,2.70,[14.38,4.46]),
  see(14.38,4.46,-0.18,1.30),...holdingVisit(),walk(...security),walk(...kioskBypass[0],[13,-2.4]),
  walk(...kioskBypass[1],kioskBypass[2]),walk(...kioskBypass[2],[16,-2]),walk(...kioskBypass[3]),walk(17.02,-1.02),
  see(14.1,-2.65,0,1.2)
];
function ringVisits(){
  const entrance=(index,d)=>locate(stations[index],0,d);
  const room=(u,d)=>locate(home,u,d);
  const gate=(from,to)=>({use:stations[to].name,ring:from,alternate:from===0});
  const path=[];
  for(let i=2;i<=20;i+=2){
    path.push({...walk(...arc(i),i===20?room(0,1):arc(i+1.28)),pace:true});
  }
  return [
    see(...entrance(0,0),0.019,0.52),{use:'Call ring lift'},
    walk(...entrance(0,-1.11),entrance(0,-2.5),-0.025),see(...entrance(0,-2.5),-0.036,0.63),gate(0,3),
    walk(652,0,[652,-8]),walk(652,-3.8,[652,-10]),walk(652,-8.7,[652,-13.8]),
    see(647,-11,-0.13,1),see(652,-13.88,0.014,1.6),see(657.3,-8.4,-0.185,1.3),
    walk(652,-1.72),walk(652,0,[primary.bridge,0]),see(primary.bridge+4.9,0,-0.034,1.12),
    walk(...entrance(3,-1.10)),see(...entrance(3,-2.5),-0.027,0.62),gate(3,2),
    walk(272,0,arc(1)),see(...arc(4),-0.027,0.77),...path,
    see(...room(0,2),0,0.43),walk(...room(0,2.3),room(0,10)),
    walk(...room(0,6.26),room(3.68,8.73),-0.12),see(...room(4.42,8.17),-0.185,1.36),
    see(...room(-5.88,6.67),-0.173,1.1),walk(...room(0,11.9),room(0,15),0),
    see(...room(0,15),0,2.5),walk(...room(0,4.16),room(-1,0),-0.114),
    walk(...room(0,-2.4)),...Array.from({length:4},(_,i)=>walk(...arc(21.87+2*i),arc(23+i*2))),
    see(...insideBay(-15,10.5),0.041,0.89),
    walk(...insideBay(-17.10,10.91),insideBay(0,0),0.125),
    walk(...insideBay(-16.68,13.66),insideBay(0,0),0.144),
    {...see(...insideBay(-2,0),0.129,1.21),bay:true},
    walk(...insideBay(-6.16,13.55),insideBay(-5,0),0.02),
    walk(...insideBay(-6.16,11.5),aboard(0,-6.16),-0.216),
    see(...aboard(0,-6.16),-0.109,0.73),
    walk(...aboard(-0.39,-6.16),aboard(1,-6.16),-0.13),
    see(...aboard(0,-10.61),-0.145,0.96),walk(...aboard(-0.86,-7.38),aboard(-.87,-10.5),-0.197),
    see(...aboard(-.87,-9.75),-0.226,1.3)
  ];
}

function departureVisit(){
  return [
    {flight:'sit'},{flight:'circuit'},{flight:'stand'},
    walk(...aboard(0,-6.16),aboard(0,-3),-.095),
    walk(...aboard(0,-2),aboard(0,2.6),-.086),
    walk(...aboard(0,4.69),aboard(0,10),-.147),
    walk(...aboard(0,7.8),aboard(.25,10.6),-.099),
    see(...aboard(-1.5,6.27),-.14,1.07),see(...aboard(1.72,6.55),-.109,1.11),
    walk(...aboard(0,3.88)),walk(...aboard(0,-6.16),aboard(0,-9.5),-.116),
    see(...aboard(-2.91,-6.16),-.094,.6),
    walk(...insideBay(-6.16,12.76),insideBay(-6.16,15.7),-.15),
    walk(...insideBay(-13.98,13.11),insideBay(-2,.5),.043),
    see(...insideBay(0,0),.061,2.13)
  ];
}

function promenadeVisit(){
  const room=(tenant,stops)=>stops.map(([u,v])=>locate(tenant,u,v));
  const along=(path,gaze,pace=false)=>path.map((p,i)=>({
    ...walk(...p,path[i+1]||gaze,-.038),pace
  }));
  const pupils=room(school,pupilAisle),suits=room(tailor,fittingRoom);
  const across=(a,b)=>streetPath(a.bearing,b.bearing,2.12);
  const [garden,hall,exchange]=halls;
  const through=across(school,garden),second=across(garden,hall);
  const third=across(hall,exchange),market=across(exchange,tailor);
  const visitHall=(h,next)=>{
    const at=(x,z)=>locate(h,x,z);
    const foot=at(0,-4.76),landing=at(0,1.81),out=mallPoint(h.bearing);
    const lookout=h===exchange?at(.655,3.86):at(0,3.86);
    const aim=h===exchange?at(-.65,13.86):at(0,13.86);
    return [
      see(...at(0,4),.174,.59),walk(...foot,landing,.224),
      walk(...landing,at(0,5.1),.18),walk(...lookout,aim,-.12),
      see(...aim,h===exchange?-.184:-.216,2.01),
      see(...at(-h.half+.6,2.83),-.159,.54),
      walk(...landing,foot,-.399),walk(...foot,out,-.382),walk(...out,next,-.081)
    ];
  };
  const back=[...streetPath(tailor.bearing,east,2.12).slice(0,-1),...eastPath.toReversed()];
  const lower=[[14.1,-2.65],[11,-2.25],[7,0],[4,1.8],[0,2],[-4,1.8],[-7,0],[-11,-2.25],[-14,-2.6],spawn];
  return [
    see(...westPath[1],-.045,.47),...along([...westPath,...streetPath(west,school.bearing)],pupils[0]),
    ...along(pupils.slice(0,3),pupils[3]),
    see(...locate(school,.92,4.86),-.178,1.31),
    ...along(pupils.slice(3,5),[...locate(school,2.61,4.21)]),
    see(...locate(school,1.36,4.19),-.194,1.18),
    ...along(pupils.slice(5,9),locate(school,-3.7,4.13)),
    see(...locate(school,-3.76,4.13),-.09,1.05),
    ...along(pupils.slice(9),through[0]),
    ...along(through,locate(garden,0,2),true),
    see(...locate(garden,0,4),.168,.65),
    walk(...locate(garden,-2.87,-3.28),locate(garden,-4.37,.35),-.073),
    see(...locate(garden,-4.29,.23),-.122,1.12),
    walk(...through.at(-1),second[0]),
    ...along(second,locate(hall,0,2),true),...visitHall(hall,third[0]),
    ...along(third,locate(exchange,0,2),true),...visitHall(exchange,market[0]),
    ...along(market,suits[0],true),
    ...along(suits.slice(0,3),suits[4]),
    see(...locate(tailor,-2.65,3.19),-.152,1.41),
    ...along(suits.slice(3,5),locate(tailor,0,7)),
    see(...locate(tailor,-.1,7.06),-.183,1.01),
    see(...locate(tailor,2.72,3.54),-.221,1.16),
    ...along(suits.slice(5),back[0]),...along(back,lower[0]),
    ...along(lower,[-14,-2.6]),see(-14,-2.6,-.06,.88)
  ];
}

function pylonVisit(){
  const {door,stops}=lines[0];
  const entrance=locate(door,0,1.83),back=locate(door,0,-2.49);
  const ride=(to,alternate=false)=>({use:stops[to].name,alternate});
  const corridor=(x,u)=>({...walk(x,0,[u,0],-.041),pace:true});
  return [
    see(...back,.014,.51),{use:'Call pylon lift'},
    walk(...locate(door,0,-1.11),back,-.061),see(...back,-.069,.72),ride(1),
    walk(2.82,0,[8.12,0]),walk(5.89,0,[6.86,3.31],-.152),
    see(7.22,3.2,-.139,1.07),see(6.85,-4.21,-.146,.68),
    walk(11.71,0,[17.5,0]),walk(15.37,0,[18,0]),see(17.6,0,-.112,1),
    walk(19.23,0,[24,0]),walk(23.48,0,[24.8,3.8],-.09),
    see(24.82,3.94,-.121,1.35),see(25.21,-3.93,-.084,.63),
    corridor(40.4,47.52),walk(44.78,0,[47.56,0],-.128),see(47.56,0,-.097,2.11),
    see(39.4,0,-.015,.58),corridor(21.71,14),walk(14.01,0,[9.55,0]),corridor(2,0),
    walk(-1.1,0,[-2.49,0]),see(-2.49,0,-.072,.81),ride(2,true),
    walk(3.27,0,[8,0]),walk(7.67,0,[8,-3.8],-.126),see(6.86,-3.42,-.163,1.08),
    walk(10.93,0,[16,0]),see(17.56,0,-.062,.96),
    corridor(2.37,-2.4),walk(-1.1,0,[-2.49,0]),see(-2.49,0,-.066,.72),ride(0),
    walk(...entrance,locate(door,0,4.71)),see(...back,.014,1.18)
  ];
}
function councilVisit(){
  const route=approach.slice(1);
  const outward=route.map((p,i)=>walk(...p,route[i+1]||circuit[0],-.048));
  const back=approach.slice(1).toReversed();
  const at=i=>walk(...circuit[i],circuit[i+1],-.055);
  const sit=(x,z)=>see(x,z,-.18,.9);
  return [
    ride(names[wardLevel],1,true),...outward,at(0),at(1),at(2),at(3),
    see(-6.52,29.35,-.06,1.15),at(4),sit(-1,27.23),at(5),
    walk(...circuit[6],[0,30.5],.012),see(0,32.05,-.14,2.31),
    see(-6.52,30.51,-.042,.82),at(7),walk(...circuit[8],[2.5,27.23],-.142),
    sit(1.13,27.23),see(4.71,25.21,-.017,.82),at(9),at(10),at(11),at(12),
    ...back.map((p,i)=>walk(...p,back[i+1]||sill(0),-.061)),
    walk(...sill(2.36),sill(0)),walk(...sill(-1),sill(-2)),see(...sill(-2),.064,.39),
    ride('Promenade',1)
  ];
}
function wardTrip(){
  const arrival=publicRooms.findIndex(s=>s.bank===1);
  const start=publicRooms.findIndex(s=>s.point?.[1]===2.14&&s.gaze?.[1]===0);
  return [...publicRooms.slice(start,arrival),...councilVisit(),walk(...sill(1.1)),{...walk(8,-.4,[0,1.13]),tolerance:1e-6}];
}
function residenceVisit(){
  const path=familyWalk.map(familyPlace);
  return path.slice(1).flatMap((p,i)=>{
    const target=path[i+2]||familyPlace([6,-2.4]);
    const step=walk(...p,target,-.092);
    const focus=familyViews.find(v=>v.point===familyWalk[i+1]);
    if(focus)return [step,see(...familyPlace(focus.target),focus.pitch,1.57)];
    return [step];
  });
}
function itinerary(route,visitor){
  if(route==='trunk')return trunkVisit(visitStarts);
  if(route==='egress')return returnVisit(visitor);
  if(route==='bypass'||route==='access')return accessVisit(visitStarts,route==='access');
  if(route==='port')return portVisit(visitStarts);
  if(route==='arrival')return arrivalVisit();
  if(route==='clinic')return clinicVisit(visitStarts);
  if(route==='maintenance')return bayVisit(visitStarts);
  if(route==='residences')return pairedVisit(visitStarts);
  if(route==='public')return publicVisit();
  if(route==='transporter')return transferVisit();
  if(route==='column')return columnVisit();
  if(route==='lifeboats'||route==='asrv')return boatTrip(visitStarts,visitor,route==='lifeboats');
  if(route==='control')return controlVisit();
  if(route==='processing')return processingVisit();
  if(route==='blades')return bladeVisit();
  if(route==='reservoirs')return annexVisit();
  if(route==='supplies')return supplyVisit();
  if(route==='delivery')return deliveryVisit();
  if(route==='shops')return shopVisit();
  if(route==='command')return commandVisit();
  if(route==='market')return marketVisit();
  if(route==='midcore')return midVisit();
  if(route==='habitat')return neighborhoodVisit();
  if(route==='engineering'||route==='utility')return serviceVisit(Number(route==='utility'));
  if(route==='ore'){
    const path=worksPath.slice(1);
    return {start:94,steps:path.flatMap((p,i)=>{
      const next=path[i+1]||path[0];
      const move=walk(...p,next,i>=11&&i<=15?.12:i>=19&&i<=23?-.285:-.036);
      if(i===3)return [move,see(...worksPath[10],.34,1.6)];
      if(i===17)return [move,see(...worksPath[5],-.176,2.25)];
      return [move];
    })};
  }
  if(route==='freight'){
    const outward=fourPath.slice(1),end=fourPath[1];
    return {start:80,steps:outward.flatMap((p,i)=>{
      const next=outward[i+1]||end;
      const approach=walk(...p,next,i>=8&&i<=13?.13:i>=16&&i<=20?-.23:-.04);
      if(i===13)return [approach,see(...fourPath[4],-.245,2.4)];
      return [approach];
    })};
  }
  if(route==='family')return {start:49,steps:residenceVisit()};
  if(route==='wardroom')return {start:6,steps:wardTrip()};
  if(route==='pylons')return {start:36,steps:pylonVisit()};
  if(route==='street')return {start:0,steps:promenadeVisit()};
  if(route==='rings')return {start:12,steps:ringVisits()};
  if(route==='visit')return {start:0,steps:[...upperVisit(),...ringVisits(),...departureVisit()]};
  if(route==='arcade')return {start:4,steps:[walk(-7.24,3.86),rampLanding,...arcadeLoop(),walk(-7.24,3.86),walk(-6,3.32,[0,3.86])]};
  if(route==='flight'){
    const approach=ringVisits();
    const steps=[...approach.slice(approach.findIndex(s=>s.bay)),...departureVisit()];
    const site=visitor.floor===ringLevel&&bayAt(visitor.point);
    if(!site||site.letter==='A'||!docked(site.letter))return {start:20,steps};
    const start=visitStarts.findIndex(s=>s.name==='Launch bay '+site.letter);
    const place=p=>locate(site.pose,...relative(bay,p));
    for(const step of steps){
      if(step.point)step.point=place(step.point);
      if(step.gaze)step.gaze=place(step.gaze);
    }
    return {start,steps};
  }
  return {start:0,steps:publicRooms};
}

function flightStep(visitor,step,start,elapsed,dt){
  const ship=visitor.runabout;
  if(start)visitor.use(step==='stand'?1:step==='circuit'?2:0);
  visitor.update(keys,dt);
  if(step==='stand')return ship.phase==='foot';
  if(step==='sit')return ship.phase==='ready'&&elapsed>2.6;
  const p=ship.progress;
  const chase=ship.phase==='depart'?p>=7&&p<78:
    ship.phase==='circuit'?p>19&&p<73:ship.phase==='dock'&&p>22&&p<92;
  if(chase!==ship.chase&&!ship.watching)visitor.switchView();
  return ship.phase==='ready';
}

const keys=new Set(),brisk=new Set(['ShiftLeft']);
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a));
const damp=(error,limit,dt)=>Math.sign(error)*Math.min(Math.abs(error)*(1-Math.exp(-4.8*dt)),limit*dt);

// A destination walk begins at a selected location. Egress starts in place.
// Both use the ordinary walking controller. Visitors can take over at any time.
export function guidedWalk(visitor,route='core'){
  const {start,steps}=itinerary(route,visitor);
  if(start!==null)visitor.jump(start);
  let index=0,elapsed=0,dwell=0,departure=null,error='';
  function look(heading,pitch,dt){
    const dx=shortest(heading-visitor.heading),dy=pitch-visitor.tilt;
    visitor.turn(-damp(dx,1.37,dt)/2.12,-damp(dy,0.61,dt)/2.12);
    return Math.abs(dx);
  }
  function tick(dt){
    if(index===steps.length||error)return;
    const step=steps[index];
    elapsed+=dt;
    let complete=false;
    if(step.spiral){
      complete=spiralStep(visitor,step,departure===null,elapsed,dt);
      departure=visitor.floor;
    }else if(step.flight){
      complete=flightStep(visitor,step.flight,departure===null,elapsed,dt);
      departure=visitor.floor;
    }else if(step.use){
      if(departure===null){
        const expected=step.slot!==undefined?visitor.choices[step.slot]:step.alternate?visitor.alternate:visitor.context();
        const label=step.use.startsWith('Call ')||step.alternate||step.slot!==undefined?step.use:'Ride to '+step.use;
        if(expected!==label){error='Expected '+label+', got '+expected;return;}
        departure=visitor.floor;
        visitor.use(step.slot??step.alternate);
      }
      if(step.bank!==undefined&&elapsed>0.52){
        look(landing(visitor.floor,step.bank).angle+Math.PI,-0.035,dt);
      }
      if(step.arrival!==undefined&&elapsed>1.2&&visitor.progress>58)look(step.arrival,-.045,dt);
      if(step.ring!==undefined&&elapsed>1.27&&visitor.progress>70){
        const angle=visitor.floor===0?stations[0].angle:Math.PI;
        look(angle+Math.PI,-0.026,dt);
      }
      visitor.update(keys,dt);
      complete=visitor.progress===null;
    }else{
      const [x,z]=visitor.point;
      const [tx,tz]=step.gaze||step.point;
      const angle=look(Math.atan2(x-tx,z-tz),step.pitch,dt);
      const target=step.point&&(step.gaze||angle<0.94)?step.point:null;
      visitor.update(step.pace?brisk:keys,dt,target);
      if(step.point){
        const [u,v]=visitor.point;
        complete=Math.hypot(step.point[0]-u,step.point[1]-v)<(step.tolerance??.012);
      }else{
        if(angle<0.06)dwell+=dt;
        complete=dwell>=step.hold;
      }
    }
    if(complete){index++;elapsed=dwell=0;departure=null;}
    else if(elapsed>(step.flight?90:step.shaft?64:step.use?45:17))error='Route obstructed at step '+(index+1);
  }
  return {tick,route,get done(){return index===steps.length;},get error(){return error;},get step(){return index;}};
}
