import {locate} from './ring-layout.js';
import {rescueBanks,rescueAt,rescueY} from './rescue-plan.js';

function view(b,name,x,z,tx,tz,pitch=-.06){
  const point=locate(b.pose,x,z),target=locate(b.pose,tx,tz);
  const place=rescueAt(b.level,point);
  return {name,point,level:b.level,yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),
    pitch,section:'Lifeboats',bank:b.id,y:place?rescueY(place):b.entryY,zone:b.name};
}

const examples=['H1','C1','U1','D1'].map(id=>rescueBanks.find(b=>b.id===id));
const gallery=b=>view(b,b.section+' boarding gallery',b.gallery+(b.face-b.gallery)*.46,-b.landing||-5.28,
  b.face-.55,2.68,-.132);
export const rescueStarts=[
  ...rescueBanks.map(b=>view(b,b.name,-2.30,0,3,0)),
  ...rescueBanks.flatMap(b=>b.boats.map(p=>view(b,p.name,b.podX-1.03,p.t,b.podX+1.18,p.t+.18,-.31))),
  ...examples.map(gallery),
  ...[examples[0],examples[3]].map(b=>view(b,b.section+' evacuation stair',b.stairs.entry+b.stairs.pitch/2,
    -b.landing,b.stairs.entry+b.stairs.pitch/2,b.landing,-.48))
];

export function escapePath(b,j=0){
  const {stairs,rise,gallery,face,landing,boats,podX}=b;
  const aisle=(gallery+face)*.5,t=boats[j].t;
  const path=[[-2.30,0]];
  if(stairs){
    path.push([b.entry,0],[b.entry,-landing]);
    for(let i=0;i<stairs.flights;i++){
      const x=stairs.entry+stairs.pitch*(i+.5),s=i%2?-1:1;
      path.push([x,-s*landing],[x,-s*stairs.run/2],[x,s*stairs.run/2],[x,s*landing]);
    }
  }else{
    path.push([1.77,0]);
    if(rise)path.push([rise.start,0],[rise.start+rise.run,0]);
    while(path.at(-1)[0]+12<gallery)path.push([path.at(-1)[0]+10,0]);
  }
  path.push([aisle,-landing]);
  if(Math.abs(landing+t)>.01)path.push([aisle,t]);
  path.push([face-.31,t],[podX-.97,t],[podX-.04,t]);
  return path.map(([x,z])=>locate(b.pose,x,z));
}

export function rescueVisit(stops,b=examples[0],j=0){
  const start=stops.findIndex(s=>s.name===b.name);
  const path=escapePath(b,j),door=path.length-4,boat=b.boats[j];
  const route=[...path,...path.slice(0,-1).reverse()];
  const steps=[];
  for(let i=1;i<route.length;i++){
    const point=route[i],prior=route[i-1],next=route[i+1]??path[2];
    const y=p=>{const c=rescueAt(b.level,p);return c?rescueY(c):b.entryY;};
    const distance=Math.hypot(point[0]-prior[0],point[1]-prior[1]);
    const pitch=Math.atan2(y(point)-y(prior),distance)-.061;
    steps.push({point,gaze:point,pitch,pace:distance>9});
    if(i===door)steps.push({gaze:locate(b.pose,b.face,boat.t),hold:1.24,pitch:-.08});
    if(i===path.length-1){
      const inspect=(dx,dz,pitch)=>({gaze:locate(b.pose,b.podX+dx,boat.t+dz),pitch,hold:1.65});
      steps.push(inspect(.16,1.05,-.38),inspect(1.12,.20,-.08),inspect(.05,-1,-.32));
    }
    if(i===route.length-1)steps.push({gaze:next,pitch:-.036,hold:1.36});
  }
  return {start,steps};
}

export function boatTrip(stops,visitor,original){
  const current=rescueAt(visitor.floor,visitor.point);
  const nearest=current&&current.bank.boats.findIndex(p=>Math.abs(p.t-current.z)<current.bank.half);
  const matches=current&&(current.bank.kind==='habitat')===original;
  const entry=stops.find(s=>s.level===visitor.floor&&s.bank&&Math.hypot(
    s.point[0]-visitor.point[0],s.point[1]-visitor.point[1])<.13);
  const bank=rescueBanks.find(b=>b.name===entry?.name&&(b.kind==='habitat')===original);
  return rescueVisit(stops,matches?current.bank:bank??examples[original?0:3],matches&&nearest>=0?nearest:0);
}
