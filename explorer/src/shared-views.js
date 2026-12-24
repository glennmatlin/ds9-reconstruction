import {wardLevel} from './transport.js';
import {ringLevel} from './ring-layout.js';
import {familyPlace} from './family-plan.js';

// Equal offsets from the same five bays at the visitor’s standing eye.
export const sharedSightlines=[
  ['Wardroom aisle','Bedroom doors',[-5.42,28.56],[2.10,28.21],-.065],
  ['Wardroom table','Family sitting room',[0,28.72],[0,25.21],-.132],
  ['Wardroom display','Family reading desk',[5.42,28.56],[-6.75,26.08],-.113],
];
const inHome=([u,d])=>familyPlace([u,d-15.95]);
export const sharedViews=sharedSightlines.flatMap(([a,b,p,t,pitch])=>
  [a,b].map((name,i)=>{
    const point=i?inHome(p):p,target=i?inHome(t):t;
    return {name,point,yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),
      level:i?ringLevel:wardLevel,pitch,section:i?'Habitat':'Command'};
  }));
