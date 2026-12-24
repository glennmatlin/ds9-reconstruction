import {elevation} from './elevations.js';
import {columnAt,columnFloors,columnLines,mouthRadius,north,south} from './column-plan.js';
import {bypassLevel,bypassRoute} from './column-bypass-plan.js';
import {columnName} from './column-stops.js';
import {galleryPlan} from './lower-gallery.js';
import {arc,locate} from './ring-layout.js';
import {instrumentNames} from './shaft-instruments.js';
import {shaftRoles} from './shaft-machinery.js';

const deep='#0c141e',gold='#f3bc72',cyan='#9ddedc',pale='#d3e2ea',quiet='#a7bfce';
const first=columnFloors[0],last=columnFloors.at(-1);
const marker=([x,z],name)=>[x,z,name];
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const signed=y=>(y>=0?'+':'−')+Math.abs(y).toFixed(2);

function locator(ctx,area,point,lifts){
  const Y=y=>171+44*(first.y-y)/(first.y-last.y);
  ctx.save();
  ctx.fillStyle=deep;ctx.fillRect(0,160,370,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,370,.9);
  ctx.strokeStyle='#50616f';ctx.lineWidth=.75;ctx.beginPath();
  for(const {y} of columnFloors){ctx.moveTo(29,Y(y));ctx.lineTo(75,Y(y));}
  ctx.stroke();
  for(const [i,line] of columnLines.entries()){
    const x=i?61:43;
    const end=columnAt(line.stops.at(-1).level);
    ctx.strokeStyle=i?cyan:'#9aabb7';ctx.lineWidth=1.65;
    ctx.beginPath();ctx.moveTo(x,Y(first.y));ctx.lineTo(x,Y(end.y));ctx.stroke();
  }
  const y=Y(area.y);
  ctx.strokeStyle=gold;ctx.lineWidth=1.45;ctx.beginPath();
  ctx.moveTo(28,y);ctx.lineTo(76,y);ctx.stroke();
  for(const {number,level,depth} of [{number:first.number,level:first.level,depth:first.y},
    {number:last.number,level:last.level,depth:last.y}]){
    ctx.textAlign='right';ctx.textBaseline='middle';ctx.font='10px system-ui';
    ctx.fillStyle=level===area.level?gold:quiet;
    ctx.fillText(String(number),23,Y(depth));
  }
  ctx.textAlign='center';ctx.fillStyle=quiet;
  ctx.fillText('Lift shafts',51,225);

  const current=(columnName(area,point)??area.plant?.title??area.title).replace(/^L\d+ · /,'');
  const near=lifts.reduce((a,b)=>distance(point,a)<=distance(point,b)?a:b);
  ctx.textAlign='left';ctx.font='600 12px system-ui';ctx.fillStyle=pale;
  ctx.fillText('Lower Core   ·   Level '+area.number,101,173,260);
  ctx.font='11px system-ui';ctx.fillStyle=quiet;
  ctx.fillText('Y '+signed(area.y+elevation.core)+' m   ·   R '+Math.hypot(...point).toFixed(1)+' m',101,190,260);
  ctx.fillStyle=gold;ctx.fillText(current,101,206,260);
  ctx.fillStyle=quiet;ctx.fillText(near[2]+'   ·   '+distance(point,near).toFixed(1)+' m in plan',101,222,260);
  ctx.restore();
}

export function columnMap(level){
  const area=columnAt(level),n=area.number,gallery=galleryPlan(n);
  const lifts=columnLines.flatMap(line=>{
    const stop=line.stops.find(s=>s.level===level);
    return stop?[[stop.x,stop.z,line.name]]:[];
  });
  const labels=[
    ...(level===bypassLevel?[marker(bypassRoute[3],'Bypass')]:[]),
    ...lifts,
    marker(locate(north,4.90,2.60),instrumentNames[n]),
    marker(locate(south,-2.35,4.30),shaftRoles[n]),
    [0,0,'Central spine'],
  ];
  if(gallery){
    const passage=(mouthRadius+gallery.radius)/2;
    labels.push([-passage,0,'West passage'],[passage,0,'East passage'],
      marker(arc(90,gallery.radius),'Service ring'),marker(arc(270,gallery.radius),'Service ring'));
    for(const {id,pose} of gallery.rooms)labels.push(marker(locate(pose,2.75,6.24),id));
  }else if(area.bulk){
    for(const sign of [-1,1])labels.push([sign*18,0,'Bulk tanks'],[0,sign*19.4,'Surge wells']);
  }else if(area.plant){
    for(const side of [-1,1])labels.push([side*(area.end-2.04),0,area.plant.title]);
  }
  return {labels,drawLocator:(ctx,point)=>locator(ctx,area,point,lifts)};
}
