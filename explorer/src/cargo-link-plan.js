import { dockRooms } from './freight-plan.js';
import { secondaryHalfWidth,secondaryPorts,secondarySill } from './port-layout.js';
import { arc,half,locate,relative,ringLevel } from './ring-layout.js';

const port=secondaryPorts.find(site=>site.theta===90);
const freight=dockRooms.find(site=>site.id==='Freight D01');
const x=652.30,clearWidth=3.20,headroom=2.77;
const from=x-clearWidth/2,to=x+clearWidth/2;
const mouth=-secondaryHalfWidth;
const outboard={start:to,end:667,z:-16,half:1.30};
const side=-1,u=side*freight.halfWidth;
const a=relative(port,locate(freight.pose,u,0));
const b=relative(port,locate(freight.pose,u,1));
const depthAt=value=>(value-a[0])/(b[0]-a[0]);
export const cargoAtHold=value=>a[1]+depthAt(value)*(b[1]-a[1]);
const holdOpening={side,lo:depthAt(from)-.02,hi:depthAt(to)+.02,headroom};
const freightDepth=depthAt(x);
const toPort=(u,z)=>locate(port,u,z);
const toHold=(u,d)=>locate(freight.pose,u,d);
const path=[
  arc(freight.theta,secondarySill-half),toHold(0,.91),toHold(0,freightDepth),
  toHold(-4.64,freightDepth),toPort(x,cargoAtHold(x)+.40),
  toPort(x,-18.30),toPort(x,-8.30),toPort(x,0),
];
const views=[
  {name:'Freight D01 side door',point:toHold(-3.30,freightDepth),
    target:toPort(x,-22.90),pitch:.055},
  {name:'Cargo passage junction',point:toPort(x-.57,-16.48),target:toPort(664,-16),pitch:.082},
  {name:'Auxiliary berth · Cargo shortcut',point:toPort(x,0),target:toPort(x,-12),pitch:.025},
].map(({name,point,target,pitch})=>({
  name,point,target,pitch,yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),
  level:ringLevel,section:'Docking',
}));
export const cargoLink={
  name:'Cargo passage',port,freight,pose:port,x,from,to,mouth,headroom,clearWidth,outboard,holdOpening,path,views,
  envelope:[650.47,654.13,-.16,3.32,-31.72,-2.20],
  envelopes:[
    [650.47,654.13,-.16,3.32,-31.72,-2.20],
    [653.74,667.12,-.16,3.32,-17.52,-14.48],
  ],
};

export function cargoLinkAt(point){
  const [u,z]=relative(port,point);
  const main=u>=from&&u<=to&&z>=cargoAtHold(u)-.01&&z<mouth;
  const branch=u>=outboard.start&&u<=outboard.end&&Math.abs(z-outboard.z)<=outboard.half;
  if(main||branch)return cargoLink.name;
}
