import {bladeAt,bladeLine,bladeLocal,bladePoint,fitNames,passageZ} from './blade-plan.js';
import {atControl,controlPlan} from './control-plan.js';
import {atProcessing,processPlan} from './processing-plan.js';
import {checkDoor,endWall,lines} from './pylon-layout.js';
import {deck,locate,relative} from './ring-layout.js';

const ink='#0c141e',gold='#f3bc72',cyan='#9ddedc',pale='#d3e2ea',quiet='#a7bfce';
const profiles=new Map();
const marker=([x,z],name)=>[x,z,name];
const terminalHall=13.6;
const fromLine=tip=>lines.find(line=>line.number===tip.number);
const between=(a,b,t)=>a+(b-a)*t;

function bladeProfile(tip){
  if(!profiles.has(tip)){
    const leg=fromLine(tip).route(0,tip.index,true).legs.at(-1);
    const at=t=>{
      const p=leg.sample(t);
      return [relative(tip.axis,[p.x,p.z])[0],p.y+deck];
    };
    const points=Array.from({length:49},(_,i)=>at(i/48));
    const byHeight=y=>{
      let a=0,b=1;
      for(let i=0;i<25;i++){
        const mid=(a+b)/2;
        if((at(mid)[1]-y)*tip.sign<0)a=mid;
        else b=mid;
      }
      const fraction=(a+b)/2;
      return {point:at(fraction),distance:fraction*leg.length};
    };
    profiles.set(tip,{points,byHeight,length:leg.length});
  }
  return profiles.get(tip);
}

const signed=y=>(y>=0?'+':'−')+Math.abs(y).toFixed(1);

function drawProfile(ctx,tip,number,height,at,current,radius){
  const {points,length}=bladeProfile(tip);
  const radii=points.map(p=>p[0]),r0=Math.min(...radii),r1=Math.max(...radii);
  const X=r=>17+61*(r-r0)/(r1-r0);
  const Y=y=>between(tip.sign>0?214:174,tip.sign>0?174:214,(y-points[0][1])/(points.at(-1)[1]-points[0][1]));
  const dot=([r,y],size,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(X(r),Y(y),size,0,2*Math.PI);ctx.fill();
  };
  ctx.save();
  ctx.fillStyle=ink;ctx.fillRect(0,160,370,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,370,.9);
  ctx.strokeStyle='#526979';ctx.lineWidth=.8;
  ctx.beginPath();ctx.moveTo(12,Y(points[0][1]));ctx.lineTo(84,Y(points[0][1]));ctx.stroke();
  ctx.strokeStyle='#aac2cd';ctx.lineWidth=1.55;ctx.lineCap='round';
  ctx.beginPath();
  points.forEach(([r,y],i)=>i?ctx.lineTo(X(r),Y(y)):ctx.moveTo(X(r),Y(y)));
  ctx.stroke();
  dot(points.at(-1),2.2,cyan);dot(points[0],2.1,quiet);
  dot(at.point,4.1,ink);dot(at.point,2.8,gold);
  ctx.fillStyle=quiet;ctx.font='10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('Blade profile',48,224);
  ctx.textAlign='left';
  ctx.fillStyle=pale;ctx.font='600 12px system-ui';
  ctx.fillText(tip.name+'   ·   Floor '+number+'/42',101,173,260);
  ctx.fillStyle=quiet;ctx.font='11px system-ui';
  ctx.fillText('Y '+signed(height)+' m   ·   R '+radius.toFixed(1)+' m',101,190,260);
  ctx.fillText('Guide '+Math.round(at.distance)+' of '+Math.round(length)+' m from root',101,206,260);
  ctx.fillStyle=gold;
  ctx.fillText('Axis '+String(tip.theta).padStart(3,'0')+'°   ·   '+current,101,222,260);
  ctx.restore();
}

export function bladeMap(level){
  const area=bladeAt(level),{tip}=area;
  const crew=bladeLine(tip,'crew').stops[area.n],cargo=bladeLine(tip,'cargo').stops[area.n];
  const nameFor=kind=>fitNames[area[kind].role];
  const labels=[
    marker(locate(area.crew.pose,-1.64,-1.14),nameFor('crew')),
    marker(locate(area.cargo.pose,1.54,1.15),nameFor('cargo')),
    marker(bladePoint(area,area.bridge,(passageZ[0]+passageZ[1])/2),'Cross passage'),
    marker([crew.x,crew.z],'Deck lift'),marker([cargo.x,cargo.z],'Cargo lift'),
  ];
  const plan=controlPlan(area)??processPlan(area);
  if(plan)labels.push(marker(plan.center,plan.name));
  const at=bladeProfile(tip).byHeight(area.y);
  return {labels,drawLocator:(ctx,point)=>{
    const [,z]=bladeLocal(area,point);
    const current=z<=passageZ[0]?nameFor('crew')+' · Crew':
      z>=passageZ[1]?nameFor('cargo')+' · Cargo':'Cross passage';
    drawProfile(ctx,tip,area.n,area.y,at,atControl(area,point)??atProcessing(area,point)??current,Math.hypot(...point));
  }};
}

function terminalRoom([x]){
  if(x>=endWall-4.35)return 'Outer lock';
  if(x>checkDoor)return 'Transfer tube';
  if(x>terminalHall)return 'Pressure gate';
  return 'Reception';
}
export function terminalMap(tip){
  const crew=bladeLine(tip,'crew').stops[0],cargo=bladeLine(tip,'cargo').stops[0];
  const passenger='Lift '+fromLine(tip).id;
  const labels=[
    [0,0,passenger],[crew.x,crew.z,'Deck lift'],[cargo.x,cargo.z,'Cargo lift'],
    [8.65,0,'Reception'],[(terminalHall+checkDoor)/2,-5.68,'Pressure gate'],
    [29.69,0,'Transfer tube'],[44.78,3.89,'Outer lock'],
  ];
  const height=tip.world.y+deck,at=bladeProfile(tip).byHeight(height);
  const current=point=>{
    if(point[0]>=0)return terminalRoom(point);
    const z=point[1];
    return z>=crew.z/2?'Deck lift':z<=cargo.z/2?'Cargo lift':passenger;
  };
  return {
    labels,title:point=>tip.name+' · '+current(point),
    drawLocator(ctx,point){
      const position=locate(tip.world,...relative(tip,point));
      drawProfile(ctx,tip,42,height,at,current(point),Math.hypot(...position));
    },
  };
}
