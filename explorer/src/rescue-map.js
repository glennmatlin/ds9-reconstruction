import {armHeight} from './elevations.js';
import {locate,relative} from './ring-layout.js';
import {rescueBanks,rescueY} from './rescue-plan.js';
import {escapePath} from './rescue-visit.js';

export function rescueLabels(level){
  return rescueBanks.filter(b=>b.level===level).flatMap(b=>[
    [...locate(b.pose,.85,0),b.name],
    ...b.boats.map(p=>[...locate(b.pose,b.podX,p.t),p.name.split(' ').at(-1)])
  ]);
}

// The main chart keeps the visitor at its center. This lower strip unfolds
// all stair runs so equal-height return landings occupy a shared station.
export function rescueProfile(ctx,visit){
  const {bank:b,x,z}=visit;
  const y=rescueY(visit),top=Math.max(b.entryY,b.boardY);
  const berth=b.boats.reduce((best,boat,i)=>Math.abs(boat.t-z)<Math.abs(b.boats[best].t-z)?i:best,0);
  const coords=escapePath(b,berth);
  const heights=[b.entryY];
  const length=[0];
  const project=(p,i)=>{
    const [localX,localZ]=relative(b.pose,p);
    if(i){
      heights.push(rescueY({bank:b,x:localX,z:localZ}));
      length.push(length[i-1]+Math.hypot(p[0]-coords[i-1][0],p[1]-coords[i-1][1]));
    }
    return [localX,localZ];
  };
  const path=coords.map(project);
  let nearest=Infinity,here=0;
  for(let i=1;i<path.length;i++){
    const [a,c]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-c;
    const k=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz)));
    const d=Math.hypot(a+k*dx-x,c+k*dz-z);
    if(d<nearest){nearest=d;here=length[i-1]+k*(length[i]-length[i-1]);}
  }
  const X=d=>14+d/length.at(-1)*116;
  const Y=h=>183+Math.min(1,(top-h)/Math.max(1,Math.abs(b.boardY-b.entryY)))*25;
  const rise=armHeight(b.pose.x,b.pose.z);
  const signed=h=>(h+rise<0?'−':'+')+Math.abs(h+rise).toFixed(2)+' m';
  ctx.save();
  ctx.fillStyle='#0c141e';ctx.fillRect(0,160,370,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,370,1);
  ctx.strokeStyle='#9ddedc';ctx.lineWidth=1.8;ctx.beginPath();
  length.forEach((d,i)=>i?ctx.lineTo(X(d),Y(heights[i])):ctx.moveTo(X(d),Y(heights[i])));
  ctx.stroke();
  ctx.fillStyle='#f3bc72';ctx.beginPath();ctx.arc(X(here),Y(y),3.44,0,2*Math.PI);ctx.fill();
  ctx.textBaseline='middle';ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillStyle='#a7bfce';
  ctx.fillText('Corridor',12,173);ctx.textAlign='right';ctx.fillText('Boarding',132,221);
  ctx.textAlign='left';ctx.font='600 12px system-ui';ctx.fillStyle='#d3e2ea';
  ctx.fillText(b.name,149,176,210);
  ctx.font='11px system-ui';ctx.fillStyle='#f3bc72';ctx.fillText('Floor   '+signed(y),149,196);
  ctx.fillStyle='#abc4cb';ctx.fillText('Board at '+signed(b.boardY)+'   ·   '+b.boats.length+' craft',149,215,211);
  ctx.restore();
}
