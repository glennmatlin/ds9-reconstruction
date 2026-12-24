import {rad} from './parts.js';
import {verticalLine,liftRecess} from './stack-lift.js';
import {beltClinic,beltAid,clinicCuts} from './health-plan.js';
import {landings} from './hangar-layout.js';
import {atRing,locate,relative,radius,deck,half,ringLevel} from './ring-layout.js';

// In the manual the two counts describe the original fit. The later party
// wall changes are not enumerated. The larger gap below 13 carries the
// underfloor trams crossing the belt from the Core to the Docking Ring.
export const innerLane=249.52,depth=11.68,clear=3.14;
export const addresses=[
  {number:11,level:18,y:deck+9,large:91,small:46},
  {number:12,level:19,y:deck+4.5,large:91,small:46},
  {number:13,level:ringLevel,y:deck,large:90,small:47},
  {number:14,level:20,y:deck-8.42,large:90,small:46},
  {number:15,level:21,y:deck-12.92,large:90,small:46}
];
export const address=level=>addresses.find(b=>b.level===level);
export const upperHomes=addresses.filter(a=>a.level!==ringLevel);
export const outFront=radius+half,inFront=innerLane-half;
export function facing(theta,r,side){
  const p=atRing(theta,r);
  if(side<0)p.angle+=Math.PI;
  return p;
}
export const landingsByLevel=[13,14,15,11,12].map(n=>addresses[n-11]);
export const liftAngles=Array.from({length:6},(_,i)=>12.28+i*60);
function housingLine(theta,i){
  return verticalLine(theta,10+i,'Habitat lift '+(i+1),'HABITAT '+(i+1),
    atRing(theta,radius-half-liftRecess),landingsByLevel);
}
export const housingLines=liftAngles.map(housingLine);

// Personnel transporters at opposed stations on 12, 13 and 14. Their
// absolute phase is fitted. Each successive pair rotates 60 degrees.
export const pads=addresses.slice(1,4).flatMap(({number,level,y},i)=>
  [9+i*60,189+i*60].map((theta,j)=>({number,level,theta,y,
    id:'Habitat transporter '+(2*i+j+1),pose:facing(theta,radius-half,-1)})));

// Exclude areas buried by crossovers, launch wells and collar bands. The
// recovered three- and five-window apartments retain their own thresholds.
function ranges(side,transfer){
  const out=side===1,blocked=[];
  const mask=(a,low,high=low)=>blocked.push([a-low,a+high]);
  for(let a=0;a<=360;a+=60)mask(a,a%120===0?(out?9.91:11.22):(out?2.22:7.22));
  for(const bay of landings)mask(bay.theta,7.72,8.52);
  for(let a=25;a<360;a+=30)mask(a,.96);
  if(out&&transfer){mask(20,1.72);mask(132.28,2.18);}
  blocked.sort((a,b)=>a[0]-b[0]);
  const width=5.89/rad/(out?outFront:inFront-depth);
  const runs=[];
  let end=0;
  for(const [a,b] of blocked){
    const slots=Math.floor((a-end)/width);
    if(slots>0)runs.push({low:end,high:a,side,slots,width});
    end=Math.max(end,b);
  }
  return runs;
}

function neighborhood(area){
  const transfer=area.level===ringLevel;
  const regions=[...ranges(1,transfer),...ranges(-1,transfer)];
  const big=area.large-Number(transfer),small=area.small-Number(transfer);
  let excess=regions.reduce((a,b)=>a+b.slots,0)-2*big-small;
  if(excess<0)throw Error('Not enough usable frontage on '+area.number);
  // Drop isolated half-units first. Spread the remaining flex space across
  // the longest runs without breaking a unit over a housing band.
  for(const region of regions)if(excess&&region.slots===1){region.slots=0;excess--;}
  while(excess-->0)regions.reduce((a,b)=>a.slots>=b.slots?a:b).slots--;
  let pairs=regions.reduce((n,r)=>n+Math.floor(r.slots/2),0);
  if(pairs<big)throw Error('Not enough wide plots on '+area.number);
  let wide=big;
  const plots=[],inner=[];
  for(const [index,region] of regions.entries()){
    const {low,high,slots,width,side}=region;
    if(!slots)continue;
    const available=Math.floor(slots/2),count=pairs?Math.round(available*wide/pairs):0;
    pairs-=available;wide-=count;
    const units=slots-count,start=(low+high-width*slots)/2;
    let k=0;
    for(let j=0;j<units;j++){
      const large=Math.floor((j+1)*count/units)>Math.floor(j*count/units);
      const span=width*(large?2:1),theta=start+k+span/2;
      const pose=facing(theta,side>0?outFront:inFront,side);
      plots.push({level:area.level,y:area.y,number:area.number,theta,large,side,pose,
        wing:index,halfWidth:large?5.74:2.83});
      k+=span;
    }
    if(side<0){
      const angle=(low+high)/2;
      const taken=[...liftAngles.map(t=>[t,1.04]),...pads.filter(p=>p.level===area.level).map(p=>[p.theta,1.86])];
      const ends=[start+.51,start+width*slots-.51];
      const candidates=Array.from({length:81},(_,i)=>ends[0]+(ends[1]-ends[0])*i/80);
      const theta=candidates.filter(a=>taken.every(([t,d])=>Math.abs(t-a)>d)).sort((a,b)=>Math.abs(a-angle)-Math.abs(b-angle))[0];
      if(theta===undefined)throw Error('Blocked court '+area.number+' at '+angle);
      inner.push({wing:index,number:area.number,level:area.level,y:area.y,theta,lo:start,hi:start+width*slots,
        pose:facing(theta,radius-half,-1)});
    }
  }
  plots.sort((a,b)=>a.theta-b.theta||a.side-b.side);
  for(const [j,p] of plots.entries()){
    p.id='Quarters '+area.number+'-'+String(j+1).padStart(3,'0');
    if(p.side<0)p.court=inner.find(c=>c.wing===p.wing);
  }
  return {plots,inner};
}
export const floors=addresses.map(area=>({...area,...neighborhood(area)}));
export const plots=floors.flatMap(x=>x.plots);
// Keep the two window-bedroom counts when the launch wells move. Start
// at the center of each former 14° to 22° strip, then take the nearest
// eligible addresses. Ties keep their floor and directory order.
function closestHomes(large,count){
  const offset=p=>Math.round(Math.abs(p.theta%60-18)*1e6);
  return plots.filter(p=>p.number<15&&p.large===large)
    .sort((a,b)=>offset(a)-offset(b)).slice(0,count).map(p=>p.id);
}
const windowUnits=new Set([...closestHomes(true,109),...closestHomes(false,36)]);
export const windowBedrooms=p=>windowUnits.has(p.id);
export const planIndex=p=>Number(p.large)+(windowBedrooms(p)?2:0);
export const courts=floors.flatMap(x=>x.inner);
export const panes=plots.flatMap(room=>{
  const {pose,y,side}=room;
  return (room.large?[-4.2,-1.4,1.4,4.2]:[-1.4,1.4]).map(u=>{
    const [x,z]=locate(pose,u,depth);
    const theta=Math.atan2(-z,x)/rad;
    return {side,theta:theta<0?theta+360:theta,y:y+1.64,room,u,old:false};
  });
});
const byArea=new Map(floors.map(f=>[f.level,f]));
export const neighborhoodFor=level=>byArea.get(level);
export const dwellingGate=room=>locate(room.pose,0,-half);
export const housingLinks=level=>[
  ...clinicCuts(beltClinic(address(level)),beltAid(address(level))),
  ...neighborhoodFor(level).plots.filter(p=>p.side>0).map(p=>({theta:p.theta,half:1.28,side:1})),
  ...neighborhoodFor(level).inner.map(c=>({theta:c.theta,half:1.97,side:-1})),
  ...pads.filter(p=>p.level===level).map(p=>({theta:p.theta,half:1.51,side:-1})),
  ...housingLines.map(line=>({theta:line.theta,half:1.72,side:-1,car:true}))
];
export function locateHousing(level,point){
  const area=byArea.get(level);
  if(!area)return undefined;
  const theta=(Math.atan2(-point[1],point[0])/rad+360)%360;
  const r=Math.hypot(...point);
  if(r<230||r>291)return undefined;
  for(const unit of area.plots){
    if(Math.abs(theta-unit.theta)>1.5)continue;
    const [x,z]=relative(unit.pose,point);
    if(Math.abs(x)<unit.halfWidth&&z>=0&&z<=depth+.12)return unit;
  }
  for(const site of pads)if(site.level===level){
    const [x,z]=relative(site.pose,point);
    if(Math.abs(x)<5.8&&z>0&&z<=14.2)return site;
  }
  if(r<radius-half-.1&&area.inner.some(c=>theta>c.lo&&theta<c.hi&&
    (Math.abs(r-innerLane)<half+.04||r>innerLane&&Math.abs(relative(c.pose,point)[0])<2)))return {id:'Inner gallery '+area.number};
  if(level!==ringLevel)return {id:'Habitat Level '+area.number};
}
