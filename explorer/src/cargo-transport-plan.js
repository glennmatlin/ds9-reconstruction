import {arc,atRing,half,locate,relative,ringLevel} from './ring-layout.js';
import {secondaryPorts,padBranch,padBranchHalfWidth} from './port-layout.js';
import {dockingRadius} from './ring-plan.js';

// The locator on manual p. 72 puts nine singles at auxiliary berths
// and three inward pairs near the main crossovers. Fit those pairs
// across the corridor from the freight doors at 8.5 degrees either side.
const paired=[0,120,240].flatMap(a=>[-8.5,8.5].map(offset=>{
  const theta=(a+offset+360)%360;
  const door=atRing(theta,dockingRadius-half);
  return {theta,pose:{...door,angle:door.angle+Math.PI},side:-1,half:padBranchHalfWidth};
}));
// A 7.62 m bore extends beyond the public tunnel liner. Step the room
// back past the outermost collar and use the clear space between hoops.
const setback=1.85;
const auxiliary=secondaryPorts.map(port=>{
  const {theta,angle}=port;
  const [x,z]=locate(port,padBranch(port),half+setback);
  return {theta,pose:{x,z,angle,y:0},port,setback};
});
const bearing=site=>(360-site.theta)%360;
export const cargoStations=[...paired,...auxiliary].sort((a,b)=>bearing(a)-bearing(b)).map((site,i)=>({
  ...site,bearing:bearing(site),id:'Docking transporter '+String(i+1).padStart(2,'0'),
  kind:'cargoPad',halfWidth:5.95,depth:13.8,height:4.68
}));
export const inwardPads=cargoStations.filter(s=>!s.port);

export const padPassages=auxiliary.map(({port})=>{
  const [x,z]=locate(port,padBranch(port),half);
  return {pose:{x,z,angle:port.angle,y:0},kind:'cargoPad',halfWidth:2.12,depth:setback,height:3.24};
});

export function padAt(point){
  const r=Math.hypot(...point);
  if(r<620||r>660)return;
  for(const site of cargoStations){
    const {pose}=site;
    if(Math.abs(point[0]-pose.x)>16||Math.abs(point[1]-pose.z)>16)continue;
    const [u,d]=relative(pose,point);
    if(d>.01&&d<site.depth&&Math.abs(u)<site.halfWidth)return site;
  }
}

export const cargoRoute={
    path:[[0,-2.40],[0,1.08],[0,4.32],[0,6.51],[0,7.89],[-1.45,9.65],
      [-1.92,10.95],[0,11.66],[1.92,10.95],[1.45,9.65],[0,7.89],[0,6.51],
      [2.49,5.5],[2.53,4.16],[1.6,2.73],[0,1.08],[0,-2.40]],
    views:[
      {name:'Cargo transfer deck',point:[0,6.51],target:[0,10.19],pitch:.069},
      {name:'Cargo operator console',point:[2.53,4.16],target:[3.81,4.24],pitch:-.21},
      {name:'Pallet staging',point:[0,4.32],target:[-4.03,4.39],pitch:-.12},
    ],
};
const detailSite=cargoStations[0];
export const padDetails=cargoRoute.views.map(({name,point,target,pitch})=>{
  const [x,z]=locate(detailSite.pose,...point),[a,b]=locate(detailSite.pose,...target);
  return {name,point:[x,z],yaw:Math.atan2(x-a,z-b),pitch,level:ringLevel,section:'Docking'};
});

export const cargoStarts=[
  {name:'Docking transfer',point:arc(0,dockingRadius),yaw:Math.PI,pitch:-.029,level:ringLevel,section:'Docking'},
  ...cargoStations.map(({id,pose})=>({
    name:id,point:locate(pose,0,1.34),yaw:pose.angle+Math.PI,pitch:-.062,level:ringLevel,section:'Docking'
  }))
];
