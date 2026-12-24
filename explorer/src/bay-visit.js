import {landings} from './hangar-layout.js';
import {locate,ringLevel} from './ring-layout.js';
import {bayUpper,docked} from './bay-plan.js';

const side=(letter,pose,x,z,a,b,pitch,key,lift=false)=>{
  const point=locate(pose,x,z),[tx,tz]=locate(pose,a,b);
  return {name:'Bay '+letter+' · '+key,point,pitch,section:'Runabouts',
    yaw:Math.atan2(point[0]-tx,point[1]-tz),level:lift?bayUpper:ringLevel};
};
export const bayStarts=landings.flatMap(({letter,pose})=>{
  const at=(...args)=>side(letter,pose,...args);
  return [
    at(19.45,-3.43,25.61,-5.54,-.073,'Module shop'),
    at(30.95,-3.55,18.7,-3.74,-.11,'Mezzanine',true),
    at(17.15,-11.08,-2,.34,-.31,'Upper gallery',true),
    ...(docked(letter)&&letter!=='A'?[
      at(-6.16,10.17,-6.16,3.36,-.067,'Boarding bridge'),
      at(-7.38,.86,-10.38,.87,-.197,'Cockpit'),
      at(4.59,0,9.99,0,-.118,'Aft cabin'),
    ]:[]),
    ...(letter==='B'?[
      at(30.34,-10.47,18.66,-10.37,-.233,'Shuttle position 1'),
      at(19.57,2.02,29.94,5.31,-.199,'Shuttle position 2'),
      at(23.38,-1.24,30.28,-1.24,.411,'Service stairs',false),
      at(-17.19,12.95,-1.8,2,-.306,'Lift overlook',true),
    ]:[])
  ];
});

// All points stay in one bay frame, including the boarding threshold
// and the two ends of the service flight. A visitor can take either path.
export function maintenancePath(site,board=docked(site.letter)){
  const world=([x,z])=>locate(site.pose,x,z);
  const steps=[];
  const step=(point,gaze,pitch=-.081,pace=false)=>steps.push({
    point:world(point),gaze:gaze?world(gaze):undefined,pitch,pace});
  const look=(gaze,pitch=-.026,hold=1.05)=>steps.push({gaze:world(gaze),pitch,hold});
  const door=[-16.66,13.49],landing=[31.34,-1.24],foot=[19.43,-1.24];
  look([-.5,0],.115);
  if(board){
    step([-6.16,13.26],[-6.16,1]);
    step([-6.16,11.6],[-6.16,2]);
    step([-6.16,.39],[-6.16,-2.12]);
    step([-7.38,.86],[-10.46,.87],-.168);
    look([-10.13,.89],-.146);
    step([-6.16,0],[-2.83,0]);
    step([-2,0],[2.8,0]);step([4.69,0],[9.5,0]);step([7.80,0],[10.26,-.23]);
    look([6.27,1.5],-.129);look([6.55,-1.72],-.121);
    step([3.88,0]);step([-6.16,0],[-9.5,0]);look([-6.16,2.75],-.106,.73);
    step([-6.16,12.85],[-6.16,15.38],-.137);
  }else step([-6.16,13.18],[0,0]);
  step([7.36,13.34],[15.55,7.8],.13);
  step([16.91,13.25],[17.04,7],-.096);
  step([16.91,3.7],[23.14,2.92]);
  step([21.12,3.7],[29.43,3.65],-.184);
  step([30.42,3.7],[29.4,.6],-.19);look([21.17,3.85],-.108);
  step([19.42,3.7],[18.84,-4.14]);step([19.42,-3.42],[24.43,-5.38]);
  step([23.56,-3.42],[25.12,-5.4],-.038);look([24.54,-5.7],.104);
  step([29.74,-3.42],[29.7,-10.9]);step([29.74,-10.41],[24.16,-11.8]);
  step([20.91,-11.32],[16.16,-10.2],-.17);look([26.1,-9.8],-.065);
  step([19.43,-9.07],[19.43,-2.2]);step(foot,[29,-1.24],.45);
  step(landing,[32,-1.24],.383);
  step([31.34,-3.57],[23.22,-3.62]);
  look([23.14,-4.86],-.128);
  step([17.15,-3.5],[1.22,-1.2],-.326);
  step([17.15,-14.42],[.6,-.5],-.26);
  look([-6.03,1.44],-.218);
  step([0,-14.42],[-4,0],-.36,true);
  step([-17.15,-14.42],[2.61,1.16],-.256,true);
  step([-17.15,0],[-6.1,.2],-.41,true);
  step([-17.15,14.42],[-4.84,.5],-.186,true);
  look([-5.12,3.25],-.341);
  step([0,14.42],[0,0],-.363,true);
  step([17.15,14.42],[11.49,1.18],-.229,true);
  step([17.15,-3.54],[22.24,-3.42],-.065);
  step([31.34,-3.54],[31.34,-2.46]);
  step(landing,[19.42,-1.24],-.539);
  step(foot,[18.67,-1.24],-.477);
  step([16.91,-1.24],[16.91,9.8]);step([16.91,13.25],[11.28,13.25]);
  step([0,13.25],[-7.24,13.23],-.02,true);
  step(door,[.6,1.9],.13,true);look([1.35,.36],.158);
  return steps;
}
export function bayVisit(stops){
  return {start:stops.findIndex(s=>s.name==='Launch bay B'),steps:maintenancePath(landings[1])};
}
