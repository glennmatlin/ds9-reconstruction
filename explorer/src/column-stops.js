import {bulkGallery} from './service-plan.js';
import {locate} from './ring-layout.js';
import {columnFloors,columnLines,north,south,hallHalf,flowOnDeck} from './column-plan.js';
import {shaftRoles} from './shaft-machinery.js';
import {instrumentNames} from './shaft-instruments.js';
import {roomName} from './column-rooms.js';
import {galleryName,galleryPlan} from './lower-gallery.js';

export function columnName(area,p){
  const [x,z]=p,n=area.number;
  if(!flowOnDeck(area,p))return;
  if(area.bulk&&Math.hypot(x,z)>area.end)return bulkGallery.title;
  const label=galleryName(n,p);
  if(label)return label;
  if(z>hallHalf&&Math.abs(x)<6.22)return roomName(n,shaftRoles[n]);
  if(z<north.z&&Math.abs(x)<6.22)return roomName(n,instrumentNames[n]);
  const bank=columnLines.find(l=>l.stops.some(s=>s.level===area.level&&Math.abs(x-s.x)<1.41&&z<-.15&&z>-4.96));
  return bank?bank.name+' access':area.title;
}
function view(level,name,point,target,pitch=-.073){
  return {level,point,name,pitch,yaw:Math.atan2(point[0]-target[0],point[1]-target[1]),section:'Lower Core'};
}
export const columnStarts=columnFloors.flatMap(({number:n,level})=>[
  view(level,roomName(n,shaftRoles[n]),locate(south,0,1.22),locate(south,-1.95,5.88)),
  view(level,roomName(n,instrumentNames[n]),locate(north,0,1.12),locate(north,2.84,2.88),-.122),
  ...(galleryPlan(n)?.rooms??[]).map(({id,pose,views})=>{
    const {point,target,pitch}=views[0];
    return view(level,id,locate(pose,...point),locate(pose,...target),pitch);
  })
]);
export const columnLobbies=columnLines.map((line,i)=>{
  const stop=line.stops[0];
  return view(stop.level,line.name+' access',locate(stop,0,1.77),locate(stop,i?.17:-.17,0));
});
