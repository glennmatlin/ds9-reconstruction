import {group} from './parts.js';
import {place,transitCar} from './express.js';
import {shaft} from './stack-lift.js';
import {deck,locate} from './ring-layout.js';
import {columnFloors,columnLines,south,north} from './column-plan.js';
import {buildBulkGallery} from './bulk-gallery.js';
import {columnShell} from './column-shell.js';
import {buildColumnBypass} from './column-bypass.js';
import {bypassLevel} from './column-bypass-plan.js';
import {buildGallery,galleryPlan} from './lower-gallery.js';
import {shaftMachinery,shaftRoles} from './shaft-machinery.js';
import {shaftInstruments,instrumentNames} from './shaft-instruments.js';

export const roomName=(number,label)=>'L'+number+' · '+label;
export function buildColumn(network,m,walls,roomDoors=[]){
  const root=group('Lower Core · central galleries');
  network.add(root);
  const floors=columnFloors.map(area=>{
    const {number:n,level}=area,wall=walls[level];
    const floor=group(area.title);
    floor.position.y=area.y-deck;
    root.add(floor);
    floor.add(columnShell(m,wall,area,[shaftRoles[n],instrumentNames[n]]));
    if(level===bypassLevel)buildColumnBypass(floor,m,wall,roomDoors);
    function unit(pose,kit,label){
      const {path,views,mesh}=kit;
      const id=roomName(n,label);
      mesh.name=id;
      floor.add(place(mesh,pose));
      for(const [x,z,u,d,r] of kit.walls)wall(...locate(pose,x,z),...locate(pose,u,d),r);
      return {id,pose,path,views,mesh};
    }
    const rooms=[unit(south,shaftMachinery(m,n),shaftRoles[n]),unit(north,shaftInstruments(m,n),instrumentNames[n])];
    if(area.bulk)floor.add(buildBulkGallery(m,wall));
    if(area.gallery){
      buildGallery(floor,m,wall,n);
      rooms.push(...galleryPlan(n).rooms);
    }
    return {area,floor,rooms};
  });
  const cars=columnLines.map(line=>{
    root.add(shaft(m,line,columnFloors.slice(0,line.stops.length)));
    return transitCar(root,m,line,s=>walls[s.level]);
  });
  return {root,floors,cars};
}
