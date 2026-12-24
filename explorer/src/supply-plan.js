import {rad} from './parts.js';
import {arc,atRing,half,locate,relative} from './ring-layout.js';
import {facing} from './housing-plan.js';
import {annexCuts} from './annex-lifts.js';
import {rescueCuts} from './rescue-plan.js';
import {supplyFloors,supplyLines} from './supply-lifts.js';

// The manual locates the plants by level, not by a surveyed elevation.
// The top transfer rails are at Y41.80 and the next lodging slab is at
// Y5.06. Leave a plenum between each pair of fitted decks.
export const distributionRadius=83;
export const supplyDecks=supplyFloors.slice(1).map((floor,i)=>({...floor,...[
  {name:'Water treatment',inside:61.55},
  {name:'Food distribution',inside:61.55},
  {name:'Water reserves',inside:55.6,height:9.30},
  {name:'Provision stores',inside:42.6,height:10.40}
][i]}));
export const supplyAt=level=>supplyDecks.find(area=>area.level===level);
const kinds={pump:'Mixing plant',air:'Air handlers',warehouse:'Food warehouse',sorting:'Freight sorting'};
function facilities(kind,level,side,angles,start=1){
  // A straight 15.2 m frontage needs a short recess behind the curved lining.
  const setback=side<0?.62:.19;
  return angles.map((theta,i)=>({kind,theta,side,level,half:1.80,setback,
    id:kinds[kind]+' '+(i+start),pose:facing(theta,distributionRadius+side*(half+setback),side)
  }));
}
export const supplyRooms=[
  ...facilities('pump',31,-1,[0,60,120,180,240,300]),
  ...facilities('warehouse',32,-1,[0,120]),
  ...facilities('sorting',32,-1,[30,60,150,180,240,270,300]),
  ...facilities('warehouse',34,1,[45,165],3),
  ...facilities('air',34,1,[60,180,300]),
  ...facilities('pump',34,1,[80,200,320],7)
];
export const supplyDoors=[0,45,135,180,225,315].map(theta=>({
  theta,side:-1,half:2.16,pose:facing(theta,distributionRadius-half,-1)
}));

// Printed p. 99 specifies external sizes and storage counts. I lay the
// horizontal vessels radially here to keep an aisle on either side.
const store=(level,kind,start,count,angle,radius,label)=>Array.from({length:count},(_,i)=>{
  const theta=angle+360*i/count;
  return {level,kind,theta,radius,id:label+' '+String(i+start).padStart(2,'0'),
    index:i,pose:atRing(theta,radius)};
});
export const supplyVessels=[
  ...store(33,'water',1,36,5,68.50,'Water'),
  ...store(34,'medical',1,37,4.86,70.20,'Food and medical'),
  ...store(34,'nutrient',1,23,7.82,53.8,'Nutrient')
];
export function supplyCuts(area){
  return [
    ...(area.level===33?[...annexCuts,...rescueCuts('upper')]:[]),
    ...supplyLines.map(line=>({theta:line.theta,side:-1,half:1.72})),
    ...supplyRooms.filter(s=>s.level===area.level),
    ...(area.height?supplyDoors:[])
  ];
}
export function supplyLocation(level,p){
  const area=supplyAt(level);
  if(!area)return;
  for(const line of supplyLines){
    const [x,z]=relative(line.stops[level-30],p);
    if(Math.abs(x)<1.8&&z> -2.9&&z<.31)return line.name;
  }
  for(const site of supplyRooms){
    if(site.level!==level)continue;
    const [x,z]=relative(site.pose,p);
    if(Math.abs(x)<7.63&&z>.01&&z<17.67)return site.id;
  }
  const r=Math.hypot(...p);
  if(area.height&&r<distributionRadius-half){
    if(level===33)return 'Water gallery';
    return r>63.10?'Fluid gallery':'Nutrient gallery';
  }
  return area.name;
}

const route=(radius,a,b)=>{
  const n=Math.ceil(Math.abs(b-a)*rad*radius/3.0);
  return Array.from({length:n},(_,i)=>arc(a+(b-a)*(i+1)/n,radius));
};
export const supplyArc=(a,b,r=distributionRadius)=>route(r,a,b);
const view=(name,level,point,t,pitch=-.075)=>({name,level,point,
  yaw:Math.atan2(point[0]-t[0],point[1]-t[1]),pitch,section:'Provisions'});
export const supplyStarts=[
  ...supplyLines.map(({name,stops:[p]})=>view(name,0,locate(p,0,1.78),locate(p,0,0),-.04)),
  ...supplyDecks.map(({name,level})=>view(name,level,arc(93,83),arc(97,83))),
  ...supplyRooms.map(({id,level,pose})=>view(id,level,locate(pose,0,1.50),locate(pose,0,9.71))),
  view('Water gallery',33,arc(0,76.73),arc(5,67.93),.212),
  view('Return water',33,arc(130,78.67),arc(132.16,64.55),.227),
  view('Fluid gallery',34,arc(2,77.11),arc(4.86,70.2),.179),
  view('Nutrient gallery',34,arc(2.4,61.73),arc(7.82,54.8),.181)
];
