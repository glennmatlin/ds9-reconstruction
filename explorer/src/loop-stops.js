import {transitViews} from './transit-plan.js';
import {arc,axis,ringLevel,locate,doorX} from './ring-layout.js';
import {landings} from './hangar-layout.js';
import {secondaryPorts} from './port-layout.js';
import {familyViews,familyPlace} from './family-plan.js';
import {coreRadius,dockingRadius,bypassRadius} from './ring-plan.js';

const face=(name,point,target,pitch=-.052)=>({
  name,point,yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),level:ringLevel,pitch
});
export const transitStops=transitViews.map(view=>face(...view));
export const loopStops=[
  face('Family entrance',familyPlace([0,-2.4]),familyPlace([0,5])),
  ...familyViews.slice(0,2).map(({name,point,target,pitch})=>face(name,familyPlace(point),familyPlace(target),pitch)),
  face('Core circuit',arc(57,coreRadius),arc(60,coreRadius)),
  face('Short crossover',arc(180,266),arc(180,272)),
  face('Bay bypass',arc(30,bypassRadius),arc(32,bypassRadius)),
  face('Docking circuit',arc(119.45,dockingRadius),arc(120,dockingRadius)),
  ...landings.slice(1).map(({pose,letter})=>
    face('Launch bay '+letter,locate(pose,-16.66,13.49),locate(pose,3.8,0),.118)),
  ...[120,240].map(b=>face('Main lock '+b+'°',arc(360-b,doorX-8),arc(360-b,doorX))),
  ...[120,240].map(b=>face('Lounge '+b+'°',locate(axis(360-b),652,-3.69),locate(axis(360-b),652,-11),-.11)),
  ...secondaryPorts.map(({theta,end})=>
    face('Auxiliary lock '+(360-theta)+'°',arc(theta,end-6.5),arc(theta,end)))
];
