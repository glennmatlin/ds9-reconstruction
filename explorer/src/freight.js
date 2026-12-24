import {group} from './parts.js';
import {locate,relative} from './ring-layout.js';
import {place} from './express.js';
import {hold} from './hold.js';
import {cargoLink} from './cargo-link-plan.js';
import {cargoFour,cargoHeight,cargoViews,cargoPath} from './cargo-four.js';
import {ventralSites} from './ventral-plan.js';
import {ventralLock} from './ventral-lock.js';
import {oreRoom,oreHeight,oreViews,orePath} from './ore-room.js';
import {inspectionAisle} from './inspection.js';
import {inspectionSite,oreSites,workingRooms,freightAt,roomStart,cargoFourSite,spokeRooms,dockRooms} from './freight-plan.js';

// Template geometry and local partitions are shared by each family. Both
// the visual model and collision segments use the same threshold frame.
export function installFreight(root,m,wall){
  const area=group('Freight and long-term stores'),types=new Map();
  for(const site of workingRooms){
    const {id,pose,kind}=site;
    const opening=site===cargoLink.freight?cargoLink.holdOpening:undefined;
    const key=opening?id:kind;
    if(!types.has(key)){
      const lines=[],add=(...line)=>lines.push(line);
      const shell=kind==='inspection'?inspectionAisle(m,add):kind==='ore'?oreRoom(m,add):kind==='ventral'?ventralLock(m,add):
        kind==='four'?cargoFour(m,add):hold(m,add,kind,opening);
      types.set(key,{shell,lines});
    }
    const {shell,lines}=types.get(key),unit=place(shell.clone(),pose);
    unit.name=id;
    unit.userData.spaceKind=kind;
    unit.userData.metres=[2*site.halfWidth,site.height,site.depth];
    area.add(unit);
    for(const [a,b,c,d,r] of lines)wall(...locate(pose,a,b),...locate(pose,c,d),r);
  }
  root.add(area);
  return area;
}

export function freightHeight(point){
  const site=freightAt(point);
  if(site===cargoFourSite)return cargoHeight(relative(site.pose,point));
  if(site?.kind==='ore')return oreHeight(relative(site.pose,point));
  return 0;
}

export const fourPath=cargoPath.map(p=>locate(cargoFourSite.pose,...p));
export const worksPath=orePath.map(p=>locate(oreSites[0].pose,...p));
export const freightStops=[
  ...cargoViews.map(({point,target,name,pitch})=>roomStart(cargoFourSite,point,target,name,pitch)),
  ...[spokeRooms[5],spokeRooms[19],dockRooms[8]].map(room=>roomStart(room,[0,1.12],[0,17.4],room.id,.08)),
  roomStart(cargoFourSite,[0,-2.4],[0,12],'Freight entrance',.05),
  ...ventralSites.map(site=>roomStart(site,[4.71,3.79],[-3.9,21.0],site.id,-.455)),
  roomStart(ventralSites[0],[-7.1,11.12],[6.526,14.90],'Pod carriage',-.622),
  ...oreViews.map(({point,target,name,pitch})=>roomStart(oreSites[0],point,target,name,pitch)),
  ...oreSites.slice(1).map(site=>roomStart(site,[0,2.42],[0,22.5],site.id,.154)),
  roomStart(oreSites[0],[0,-2.40],[0,12],'Ore works entrance',.07),
  roomStart(inspectionSite,[0,1.6],[0,25]),
  roomStart(cargoFourSite,[-2.55,18.68],[-2.55,26],'Cargo viewport',.174)
].map(s=>({...s,section:'Freight'}));
