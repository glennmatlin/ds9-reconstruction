import {arc,locate} from './ring-layout.js';
import {laboratories,serviceLines,shops,coolerRadius} from './service-plan.js';
import {labPath} from './environment-lab.js';
import {workshopPath} from './fabrication.js';

const move=(point,gaze,pitch=-.054,pace=false)=>({point,gaze,pitch,pace});
const study=(gaze,pitch,hold=1.15)=>({gaze,pitch,hold});
const aisle=(angle,r,target,tilt)=>move(arc(angle,r),target,tilt,true);
const turn=(angle,r)=>[5,10,15,20,25,30].map(x=>arc(angle-x,r));
const cross=(points,gaze)=>points.map((point,i)=>move(point,points[i+1]??gaze,-.056,true));

function engineering(){
  const lab=laboratories[1],window=locate(lab,0,14);
  const corner=turn(90,29),path=labPath.map(p=>locate(lab,...p));
  const core=arc(60,36),unit=arc(60,43.2);
  return [
    [study(core,.192),aisle(79,20.1,core,.157),aisle(68,21.3,core,.127),
      move(arc(60,23.34),core,.14),study(core,.49,1.5),study(core,-.29),
      aisle(68,21.3,arc(120,36),.063),aisle(79,20.1)],
    [aisle(90,29),...cross(corner,path[0]),...path.slice(0,3).map(p=>move(p,window,.087)),
      ...path.slice(3,7).map(p=>move(p,window,.17)),study(window,.208,1.63),
      move(path[7],locate(lab,7.7,3.85)),move(path[8],locate(lab,7.7,3.85),-.073),
      study(locate(lab,7.7,3.85),-.094,.8),move(path[9]),move(path[10]),
      ...cross(corner.toReversed(),arc(90,29)),aisle(90,29)],
    [study(unit,.202),aisle(90,31.5,unit,.226),aisle(90,44.5,unit,.138),
      study(unit,.476,1.54),study(arc(90,58.5),-.086),study(arc(120,43.2),-.23,1.34),
      aisle(90,31,arc(120,43.2),.174)]
  ];
}

function utility(){
  const store=shops[7],shop=shops[6],corner=turn(270,51);
  const path=workshopPath.map(p=>locate(shop,...p));
  const cooler=arc(300,coolerRadius),surge=arc(240,23.12),tank=arc(300,23.12);
  return [
    [aisle(270,35,arc(300,36),.024),aisle(270,51,locate(store,0,7)),
      move(locate(store,0,2.5)),study(locate(store,-5,8),.09),aisle(270,51,corner[0]),
      ...cross(corner,path[0]),...path.slice(0,4).map((p,i)=>move(p,path[i+1])),
      study(locate(shop,1,7),-.06),move(path[4],locate(shop,0,4)),
      move(path[5],locate(shop,0,4)),...cross(path.slice(6),corner.at(-1)),
      ...cross(corner.toReversed(),arc(270,51)),aisle(270,51),aisle(270,35,arc(240,36),.067)],
    [study(surge,.252),move(arc(270,25.7),tank,.068),
      study(tank,.202,1.4),study(arc(240,23.12),-.088),move(arc(270,21),surge,.15)],
    [study(cooler,.076),move(arc(287,19.92),cooler,.09),move(arc(300,19.17),cooler,.122),
      study(cooler,.437,1.29),study(cooler,-.13),move(arc(287,19.92),arc(240,coolerRadius))]
  ];
}

export function serviceVisit(index){
  const line=serviceLines[index];
  const steps=[{use:line.call}];
  const visits=index?utility():engineering();
  line.stops.forEach((from,i)=>{
    const to=line.stops[(i+1)%line.stops.length];
    steps.push(move(locate(from,0,-1.42),locate(from,0,-2.55)),
      {use:to.name,arrival:to.angle+Math.PI},move(locate(to,0,2.4)));
    if(i<visits.length)steps.push(...visits[i],move(locate(to,0,2.4),locate(to,0,0)));
  });
  return {start:97+index,steps};
}
