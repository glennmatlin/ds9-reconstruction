import {arc,ringLevel,doorX} from './ring-layout.js';
import {dockingRadius} from './ring-plan.js';
import {secondaryLockSetback} from './port-layout.js';
import {cargoLink} from './cargo-link-plan.js';
import {cargoFourSite} from './freight-plan.js';
import {
  atBridge,atInspection,atPort,portPoint,crossoverTheta,exitOffset,inBay,portFour,returnPath,lockPoint,innerPlane,outerPlane
} from './port-four-plan.js';

function view(name,point,gaze,pitch=-.07,section='Docking'){
  return {name,point,level:ringLevel,yaw:Math.atan2(point[0]-gaze[0],point[1]-gaze[1]),pitch,section};
}
const lock=portFour.end-secondaryLockSetback;
const approach=atPort(lock-2.4);
const stationAt=theta=>arc(theta,dockingRadius);
const corner=atBridge(dockingRadius);
const tee=atPort(cargoLink.x,cargoLink.outboard.z);
const leave=inBay(exitOffset,1.41);
const entering=atInspection(-2.40);
const first=atBridge(611.8);
const headOn=doorX-20;
export const portStarts=[
  view('Crossover Bridge One',first,corner,-.018),
  view('Port Four turn',atBridge(626.4),atBridge(632),.112),
  view('Inspection entrance',entering,atInspection(17),.032,'Freight'),
  view('Cargo Bay Four exit',inBay(-5.17,6.62),inBay(exitOffset,.13),-.042,'Freight'),
  view('Transfer gallery',returnPath[2],returnPath[1],-.038),
  view('Port Four junction',atPort(652.51,-17.51),atPort(652.17,-2.4),.045),
  ...cargoLink.views,
  view('Docking Port Four',atPort(lock+2.05),atPort(portFour.end),.026),
  view('Port Four inner chamber',atPort(lock+7.66),atPort(portFour.end),.019),
  view('Port Four outer chamber',atPort(lock+14.79),atPort(portFour.end),-.088),
  view('Main lock entrance',[headOn+2.05,0],[doorX,0],.026),
  view('Main lock inner chamber',[headOn+7.66,0],[doorX,0],.019),
  view('Main lock outer chamber',[headOn+14.79,0],[doorX,0],-.08),
];

const center=lockPoint(0,(innerPlane+outerPlane)/2);
export const lockViews=[
  view('Cargo framing',inBay(-6.76,20.25),inBay(5.1,5.4),.156,'Freight'),
  view('Airlock approach',lockPoint(1.18,4.10),lockPoint(-.20,0),-.084,'Freight'),
  view('Cargo airlock',lockPoint(-.92,(innerPlane+outerPlane)/2),lockPoint(1.12,-2.80),-.111,'Freight'),
  view('Airlock return',lockPoint(-.57,-6.48),lockPoint(.32,outerPlane),-.092,'Freight')
];

const move=(point,gaze,pitch=-.061,pace=false)=>({point,gaze,pitch,pace});
const look=(gaze,pitch=-.07,hold=1.14)=>({gaze,pitch,hold});

// Traverse the 638 m radius belt on short chords. At this spacing the
// greatest deviation from the centerline is below 3.5 cm.
export const berthArc=Array.from({length:22},(_,i)=>stationAt(
  crossoverTheta-(i+1)*(crossoverTheta-cargoFourSite.theta)/22
));
export function portVisit(stops){
  const start=stops.findIndex(s=>s.name===portStarts[0].name);
  const p=x=>atPort(lock+x);
  const steps=[
    move(atBridge(626.4),atBridge(629.19),.045,true),look(atBridge(629.19),.17,1.02),
    move(corner,berthArc[0],-.08),
    ...berthArc.map((point,i)=>move(point,berthArc[i+1]??atInspection(14),-.043,true)),
    look(atInspection(7),.051),
    move(atInspection(5.1),atInspection(28)),move(atInspection(21),inBay(0,1),-.041,true),
    move(atInspection(34.28),inBay(0,3.63),.047,true),look(inBay(0,9),.131),
    move(inBay(0,2.35),inBay(0,20),.112),move(inBay(0,7.25),inBay(0,24),.19),
    look(inBay(6.43,19.8),.205,1.43),look(inBay(-6.61,19.3),.29,1.45),
    move(inBay(-3.75,2.24),returnPath.at(-1)),look(returnPath.at(-1),.014),
    move(leave,returnPath[2]),move(returnPath[3],returnPath[2]),
    move(center,returnPath[2]),look(lockPoint(-1.35,-2.01),-.09,.685),
    look(returnPath[2],-.036,.48),move(returnPath[2],lockPoint(0,-9)),
    move(atPort(portPoint(returnPath[1])[0],-31),returnPath[1],-.067,true),
    move(returnPath[1],returnPath[0],-.012,true),
    move(returnPath[0],tee),move(tee,atPort(cargoLink.x,-28),-.06,true),
    look(cargoLink.path[3],-.072,.92),look(cargoLink.path.at(-1),-.052,.82),
    move(cargoLink.path.at(-1),approach,0,true),
    move(approach,p(0),-.022,true),move(p(2.28),p(4.92),-.071,true),
    look(p(4.92),-.08,1.44),move(p(8.02),p(10.79),-.092),
    look(p(10.79),-.073,1.41),move(p(14.79),atPort(portFour.end)),
    look(atPort(portFour.end),-.079,2.1),
  ];
  return {start,steps};
}
