import {locate,ringLevel,arc} from './ring-layout.js';
import {plants,serviceLines,laboratories,shops,coolerRadius} from './service-plan.js';
import {floorOf} from './column-plan.js';
import {labViews} from './environment-lab.js';
import {workshopViews} from './fabrication.js';

const [computers,labs,generator,works,fuel,air]=plants;
function start(name,place,point,target,pitch=0){
  return {name,section:'Engineering',level:place?.level??ringLevel,point,pitch,
    yaw:Math.atan2(point[0]-target[0],point[1]-target[1])};
}
function local(area,pose,{name,point,target,pitch}){
  return start(name,area,locate(pose,...point),locate(pose,...target),pitch);
}
const lift=line=>start(line.name,null,locate(line.stops[0],0,1.75),locate(line.stops[0],0,0),-.092);

export const serviceStarts=[
  ...serviceLines.map(lift),
  start('Computer cores',computers,arc(90,18.97),arc(60,36),.143),
  start('Distribution blocks',computers,arc(59,21.68),arc(60,36),.158),
  start('Core well',computers,arc(177.5,47.24),arc(180,36),-.249),
  ...labViews.map(view=>local(labs,laboratories[0],view)),
  ...laboratories.slice(1).map(r=>local(labs,r,{...labViews[0],name:r.label})),
  start('Generator hall',generator,arc(90,19.22),arc(60,43.2),.166),
  start('Chamber array',generator,arc(90,43.2),arc(30,43.2),.225),
  start('Fusion casing',generator,arc(31,40.5),arc(60,43.2),-.161),
  local(works,shops[0],workshopViews[0]),
  local(works,shops[1],{...workshopViews[1],name:'Engineering stores'}),
  start('Upper computer mounts',works,arc(270,41.2),arc(300,36),.024),
  start('Bulk storage',floorOf(30),arc(90,18.15),arc(120,34.2),.444),
  start('Surge tanks',fuel,arc(270,20.06),arc(240,23.12),.22),
  start('Air circulation',air,arc(270,18.96),arc(300,coolerRadius),.074),
  start('Return ducts',air,arc(356,17.58),arc(0,coolerRadius),.184)
];
