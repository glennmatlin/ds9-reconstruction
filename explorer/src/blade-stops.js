import {bladeFloors,bladeLocal,bladeStacks,fitNames,passageZ} from './blade-plan.js';
import {locate} from './ring-layout.js';
import {atControl} from './control-plan.js';
import {atProcessing} from './processing-plan.js';
import {bladeCrewRoute} from './blade-crew.js';
import {bladeCargoRoute} from './blade-cargo.js';

export function bladeLocation(area,point){
  const room=atControl(area,point)??atProcessing(area,point);
  if(room)return room;
  const [,d]=bladeLocal(area,point);
  if(d<=passageZ[0])return area.crew.id;
  if(d>=passageZ[1])return area.cargo.id;
  return area.id+' · Passage';
}
export function stationView(area,kind,detail=false){
  const room=area[kind];
  const route=(kind==='crew'?bladeCrewRoute:bladeCargoRoute)(room.role);
  const sample=route.views[detail?1:0];
  const point=locate(room.pose,...(detail?sample.point:route.path[0]));
  const target=locate(room.pose,...sample.target);
  const yaw=Math.atan2(point[0]-target[0],point[1]-target[1]);
  return {name:room.id,point,level:room.level,yaw,pitch:detail?sample.pitch:-.072,
    section:'Pylon decks',blade:area.tip.name,station:area.n,role:fitNames[room.role]};
}

export const bladeStarts=bladeStacks.flatMap(({decks},i)=>[
  stationView(decks[0],'crew'),stationView(decks[40],'cargo'),
  stationView(decks[12+i],'crew',true),stationView(decks[20+(i%5)],'cargo',true)
]);
export const bladeDirectory=bladeFloors.flatMap(area=>['crew','cargo'].map(kind=>stationView(area,kind)));
