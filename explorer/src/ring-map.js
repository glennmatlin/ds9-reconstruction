import {aboard,insideBay,bayGate,bayOffset,landings} from './hangar-layout.js';
import {housingLines,neighborhoodFor,pads} from './housing-plan.js';
import {aidPosts,clinics,lane,links,lodgings,midFloor,midLines,wards} from './midcore-plan.js';
import {towardCore} from './arrival-plan.js';
import {annexLines} from './annex-lifts.js';
import {annexAt,annexRadius,annexRooms,waterBank} from './annex-plan.js';
import {serviceLines} from './service-plan.js';
import {cargoStations} from './cargo-transport-plan.js';
import {atBridge,atPort,portFour,atInspection,returnPath,inBay,exitOffset} from './port-four-plan.js';
import {workingRooms} from './freight-plan.js';
import {familyPlace} from './family-plan.js';
import {secondaryPorts,secondarySill} from './port-layout.js';
import {goodsLines} from './goods-hoists.js';
import {transitViews} from './transit-plan.js';
import {arc,axis,berthX,doorX,home,locate,ringLevel,spokes,stations} from './ring-layout.js';
import {rescueAt} from './rescue-plan.js';
import {rescueLabels,rescueProfile} from './rescue-map.js';
import {drawTrunkLocator,traceTrunkReturn,trunkReturn} from './trunk-map.js';

const deep='#0c141e',trim='#91a7b0',gold='#f3bc72';
import {coreRadius,dockingRadius,circuits,circuitPath} from './ring-plan.js';
const primaryAngles=spokes.filter(spoke=>spoke.primary).map(spoke=>spoke.theta);
const minorAngles=spokes.filter(spoke=>!spoke.primary).map(spoke=>spoke.theta);
const tau=2*Math.PI;

const rotate=(theta,x,z)=>locate(axis(theta),x,z);
const hallPoint=(theta,name)=>rotate(theta,...transitViews.find(([title])=>title===name)[1]);
const bayDoor=({pose})=>locate(pose,bayGate,bayOffset);
const waypoints=serviceLines.map(({stops,name})=>[stops[0].x,stops[0].z,name]);
const labels=[...waypoints,
  [...atBridge(614),'Bridge 1'],[...atPort(652.3,-16),'Port junction'],[...atPort(portFour.end-4.76),'Port 4'],
  [...returnPath[1],'Gallery'],[...inBay(exitOffset,.35),'Bay 4 exit'],
  [...towardCore(.86),'Arrival lift'],[...towardCore(19.34),'Arrivals'],
  ...[...cargoStations,...workingRooms].map(room=>[...locate(room.pose,0,3.36),room.id]),
  ...goodsLines.map(({name,stops})=>[stops[0].x,stops[0].z,name]),
  [104,4.1,'Core lift'],[272,4.1,'Ring lift'],[652,4.1,'Ring lift'],
  ...primaryAngles.flatMap(theta=>[
    [...rotate(theta,berthX,-9.5),'Lounge'],
    [...hallPoint(theta,'Inspection desk'),'Inspection'],
    [...hallPoint(theta,'Loading gallery'),'Loading'],
    [...hallPoint(theta,'Passenger bridge'),'Bridge'],
    [...rotate(theta,doorX-2,-2.24),'Lock'],
  ]),
  [...locate(home,0,7),'Quarters'],[...familyPlace([0,8]),'Family quarters'],
  [...arc(17.3),'Habitat'],...landings.map(pad=>[...bayDoor(pad),'Bay '+pad.letter]),
  [...insideBay(-6.16,9),'Bridge'],[...aboard(0,-8.51),'Helm'],
  [...aboard(0,7),'Aft'],[...insideBay(1.1,13.4),'Bay'],
  ...secondaryPorts.map(port=>[...arc(port.theta,port.end-5),'Auxiliary lock']),
];
const access=[...waypoints,
  [...atPort(652.3,-16),'Cargo junction'],[...returnPath[2],'Transfer gallery'],[...atInspection(33),'Cargo Bay Four'],
  ...[...cargoStations,...workingRooms].map(room=>[room.pose.x,room.pose.z,room.id]),
  ...stations.slice(1).map(({x,z,name})=>[x,z,name+' lift']),
  ...primaryAngles.flatMap(theta=>[
    [...hallPoint(theta,'Transit hall'),'Transit hall '+(360-theta)%360+'°'],
    [...arc(theta,doorX-20),'Primary lock '+(360-theta)%360+'°'],
    [...rotate(theta,berthX,-9.5),'Lounge '+(360-theta)%360+'°'],
  ]),
  ...secondaryPorts.map(port=>[...arc(port.theta,port.end-5),port.label]),
  ...landings.map(pad=>[...bayDoor(pad),'Bay '+pad.letter+' entrance']),
  [...locate(home,0,.115),'Crew quarters'],
  [...familyPlace([0,.205]),'Family quarters'],
];
const width=370,height=232;

function label(ctx,x,y,title,occupied){
  const w=ctx.measureText(title).width+8;
  if(x<w/2||x>width-w/2||y<8||y>152)return;
  const rect=[x-w/2,y-8,x+w/2,y+8];
  if(occupied?.some(([l,t,r,b])=>l<rect[2]+2&&r>rect[0]-2&&t<rect[3]+2&&b>rect[1]-2))return;
  ctx.fillStyle='#0c141edd';ctx.fillRect(x-w/2,y-8,w,16);
  ctx.fillStyle='#f1f0e9';ctx.fillText(title,x,y);
  return rect;
}

const habitatPath=circuitPath(circuits[1]);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const bearing=([x,z])=>(Math.atan2(z,x)*180/Math.PI+360)%360;
const nearest=(point,items)=>items.reduce((a,b)=>distance(point,a)<=distance(point,b)?a:b);
const connections=links.map(theta=>[...arc(theta,lane),'Core ring passage']);
const healthSites=[
  ...clinics.map(s=>({...s,mapDepth:3.85})),
  ...wards.map(s=>({...s,mapDepth:5.70})),
  ...aidPosts.map(s=>({...s,mapDepth:.87})),
];

function coreOverview(ctx,point,area,facilities,lifts,laneRadius=lane){
  const stock=!!supplyAt(area.level),lower=area.level>=35&&annexAt(area.level);
  const transfer=area.level===ringLevel,radius=Math.hypot(...point);
  const onCoreRing=transfer&&radius>=(coreRadius+lane)/2;
  const track=onCoreRing?coreRadius:laneRadius;
  ctx.save();
  ctx.fillStyle=deep;ctx.fillRect(0,160,width,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,width,.9);
  const [cx,cy,k]=[50,196,.356];
  ctx.strokeStyle='#637582';ctx.lineWidth=1.05;
  if(transfer){
    ctx.beginPath();ctx.arc(cx,cy,coreRadius*k,0,tau);ctx.stroke();
    for(const theta of links){
      const [x,z]=arc(theta,lane),[u,v]=arc(theta,coreRadius);
      ctx.beginPath();ctx.moveTo(cx+x*k,cy+z*k);ctx.lineTo(cx+u*k,cy+v*k);ctx.stroke();
    }
  }
  ctx.strokeStyle='#b0c3cc';ctx.lineWidth=1.45;
  ctx.beginPath();ctx.arc(cx,cy,laneRadius*k,0,tau);ctx.stroke();
  const mark=([x,z],r,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(cx+x*k,cy+z*k,r,0,tau);ctx.fill();
  };
  for(const lift of lifts)mark(lift,1.7,'#9bdede');
  const access=nearest(point,[...facilities,...lifts]);
  const direction=nearest(point,transfer?connections:lifts);
  const angle=(bearing(direction)-bearing(point)+540)%360-180;
  const meters=Math.round(Math.abs(angle)*Math.PI/180*track);
  const route=onCoreRing?'Mid-Core passage':direction[2];
  const tip=meters<4?route+' at '+(Math.round(bearing(direction))%360)+'°':
    route+' · '+meters+' m '+(angle>0?'clockwise':'counterclockwise');
  if(transfer)mark(direction,1.65,gold);
  mark(access,2.6,'#d0e4ec');mark(point,4.1,deep);mark(point,2.85,gold);
  const title=lower?'Annex Level '+area.number:stock?'Supplies Level '+area.number:onCoreRing?'Core Ring':'Mid-Core Level '+area.number;
  const degrees=Math.round(bearing(point))%360;
  ctx.textAlign='left';ctx.textBaseline='middle';ctx.font='600 12px system-ui';ctx.fillStyle='#eeeae4';
  ctx.fillText(title+'   ·   '+degrees+'°   ·   R '+Math.round(radius)+' m',101,174);
  ctx.font='11px system-ui';ctx.fillStyle='#a7bfce';
  ctx.fillText('Nearest · '+access[2],101,193,260);
  ctx.fillStyle=gold;ctx.fillText(tip,101,209,260);
  ctx.fillStyle='#a7bfce';ctx.fillText(meters<4?'Access on the marked bearing':'Distance along the R'+track+' corridor',101,223);
  ctx.restore();
}

function stationOverview(ctx,point,level=ringLevel,care=[]){
  const homes=neighborhoodFor(level);
  ctx.save();
  ctx.fillStyle=deep;ctx.fillRect(0,160,width,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,width,.9);
  const cx=50,cy=196,scale=.044;
  const px=x=>cx+x*scale,py=z=>cy+z*scale;
  const trace=path=>{
    ctx.beginPath();
    ctx.moveTo(px(path[0][0]),py(path[0][1]));
    for(let i=1;i<path.length;i++)ctx.lineTo(px(path[i][0]),py(path[i][1]));
    ctx.stroke();
  };
  const mark=(x,z,r,color)=>{
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(px(x),py(z),r,0,tau);ctx.fill();
  };

  ctx.lineCap='round';ctx.lineWidth=.95;ctx.strokeStyle='#637582';
  for(const r of [coreRadius,dockingRadius]){
    ctx.beginPath();ctx.arc(cx,cy,r*scale,0,tau);ctx.stroke();
  }
  ctx.strokeStyle='#b0c3cc';ctx.lineWidth=1.45;
  trace(habitatPath);
  for(const theta of primaryAngles)trace([arc(theta,77.6),arc(theta,doorX-20)]);
  ctx.lineWidth=.9;ctx.strokeStyle='#788f9d';
  for(const theta of minorAngles)trace([arc(theta,77.6),arc(theta,274.4)]);

  ctx.strokeStyle='#db9c63';ctx.lineWidth=1.05;
  for(const theta of primaryAngles)trace([arc(theta,doorX-20),arc(theta,doorX)]);
  for(const port of secondaryPorts)trace([arc(port.theta,secondarySill),arc(port.theta,port.end)]);
  for(const pad of landings)mark(...bayDoor(pad),1.15,'#68b8b9');
  for(const [x,z] of waypoints)mark(x,z,1.45,'#9bdede');
  for(const stop of stations.slice(1))mark(stop.x,stop.z,1.45,'#9bdede');

  const [x,z]=point;
  const choices=[...(level===ringLevel?access:[]),...residentialAccess(level),...care];
  const nearby=nearest(point,choices);
  mark(nearby[0],nearby[1],2.35,'#d0e4ec');
  mark(x,z,4.1,deep);
  mark(x,z,2.85,gold);

  const bearing=Math.round((Math.atan2(z,x)*180/Math.PI+360)%360)%360;
  ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.font='600 12px system-ui';ctx.fillStyle='#eeeae4';
  const title=level===ringLevel?'Ring transit':'Habitat '+homes.number;
  ctx.fillText(title+'   ·   '+bearing+'°   ·   Radius '+Math.round(Math.hypot(x,z))+' m',101,174);
  ctx.font='11px system-ui';ctx.fillStyle='#a7bfce';
  ctx.fillText('Station X '+Math.round(x)+' m   /   Z '+Math.round(z)+' m',101,192);
  ctx.fillStyle=gold;
  ctx.fillText('Nearest access   ·   '+nearby[2],101,209);
  ctx.fillStyle='#a7bfce';
  ctx.fillText(Math.round(distance(point,nearby))+' m on plan',101,223);
  ctx.restore();
}

// The deck grid emits a compressed flood of inclusive horizontal cell ranges.
// The small Promenade grid still uses its original materialized point list.
function mapRows(grid){
  const rows=new Map();
  if(typeof grid.spans==='function'){
    for(const [z,lo,hi] of grid.spans()){
      if(!rows.has(z))rows.set(z,[]);
      rows.get(z).push([lo,hi]);
    }
    return rows;
  }
  for(const i of grid.pending){
    const [x,z]=grid.position(i),k=Math.round(z*10);
    if(!rows.has(k))rows.set(k,[]);
    rows.get(k).push(Math.round(x*10));
  }
  for(const [k,list] of rows){
    const spans=[];
    for(const n of list.sort((a,b)=>a-b)){
      const span=spans.at(-1);
      if(span&&span[1]===n-1)span[1]=n;
      else spans.push([n,n]);
    }
    rows.set(k,spans);
  }
  return rows;
}

// A local metric view stays legible over a full station deck. Store
// intervals, not a full-size backing canvas for each position along the walk.
function residentialAccess(level){
  return [
    ...housingLines.map(l=>[l.stops[0].x,l.stops[0].z,l.name]),
    ...pads.filter(p=>p.level===level).map(s=>[s.pose.x,s.pose.z,s.id]),
  ];
}
import {supplyAt,supplyRooms,supplyDoors,supplyVessels,distributionRadius} from './supply-plan.js';
import {supplyLines} from './supply-lifts.js';

export function ringMap(walls,grid,places=labels,locator=stationOverview,level=ringLevel){
  let additions=[],drawLocator=locator;
  const supplies=supplyAt(level);
  const annex=annexAt(level);
  const transfer=annexLines.flatMap(line=>{
    const p=line.stops.find(s=>s.level===level);
    return p?[[p.x,p.z,line.name]]:[];
  });
  const storage=annexRooms.filter(s=>s.level===level).map(s=>[...locate(s.pose,0,2.71),s.id]);
  const tanks=waterBank.filter(s=>s.level===level).map(s=>[s.pose.x,s.pose.z,s.id]);
  if(annex&&level>=35){
    places=[...storage,...transfer];
    drawLocator=(ctx,point)=>coreOverview(ctx,point,annex,storage,transfer,annexRadius);
  }else if(supplies){
    const lifts=supplyLines.map(l=>[l.stops[1].x,l.stops[1].z,l.name]);
    const sites=supplyRooms.filter(s=>s.level===level).map(s=>[...locate(s.pose,0,2.50),s.id]);
    if(supplies.height)sites.push(...supplyDoors.map(s=>[...locate(s.pose,0,1.05),'Gallery']));
    const vessels=supplyVessels.filter(s=>s.level===level).map(s=>[s.pose.x,s.pose.z,s.id]);
    lifts.push(...transfer);
    places=[...sites,...lifts,...vessels];
    drawLocator=(ctx,point)=>coreOverview(ctx,point,supplies,sites,lifts,distributionRadius);
  }else if(locator===stationOverview){
    const homes=neighborhoodFor(level),mid=midFloor(level);
    const facilities=healthSites.filter(s=>s.level===level);
    const siteAccess=s=>[s.pose.x,s.pose.z,s.id];
    const coreFacilities=facilities.filter(s=>Math.hypot(s.pose.x,s.pose.z)<coreRadius).map(siteAccess);
    if(level===ringLevel)coreFacilities.push(...access.filter(([x,z])=>Math.hypot(x,z)<coreRadius+8));
    const beltFacilities=facilities.filter(s=>Math.hypot(s.pose.x,s.pose.z)>coreRadius).map(siteAccess);
    const lifts=midLines.flatMap(l=>{
      const stop=l.stops.find(s=>s.level===level);
      return stop?[[stop.x,stop.z,l.name]]:[];
    });
    lifts.push(...transfer);
    coreFacilities.push(...storage);
    places=[
      ...(level===ringLevel?places:[]),...(homes?residentialAccess(level):[]),
      ...(homes?.plots??[]).map(p=>[...locate(p.pose,0,2.18),p.id.slice(-6)])
    ];
    additions=[...storage,...tanks,
      ...facilities.map(s=>[...locate(s.pose,0,s.mapDepth),s.id]),...lifts,
      ...(level===ringLevel?connections:[]),
      ...lodgings.filter(room=>room.level===level).map(p=>[...locate(p.pose,0,2.55),p.id.slice(8)])
    ];
    drawLocator=(ctx,point)=>{
      if(mid&&(!homes||Math.hypot(...point)<coreRadius+8))coreOverview(ctx,point,mid,coreFacilities,lifts);
      else stationOverview(ctx,point,level,beltFacilities);
    };
  }
  const pods=rescueLabels(level);
  const rows=mapRows(grid);
  return (canvas,walk)=>{
    if(canvas.width!==width*2||canvas.height!==height*2){canvas.width=width*2;canvas.height=height*2;}
    const ctx=canvas.getContext('2d');
    const [u,v]=walk.point,returnRoute=trunkReturn(level,walk.point);
    const scale=9.6,X=x=>(x-u)*scale+185,Y=z=>(z-v)*scale+80;
    canvas.dataset.pixelsPerMeter=String(scale*2);
    canvas.dataset.plotHeight='320';
    ctx.save();ctx.scale(2,2);ctx.fillStyle=deep;ctx.fillRect(0,0,width,height);
    ctx.fillStyle='#274253';
    for(let j=Math.round(v*10)-85;j<Math.round(v*10)+86;j++){
      for(const [a,b] of rows.get(j)||[])ctx.fillRect(X(a/10-.05),Y(j/10-.05),scale*(b-a+1)/10+0.3,scale/10+0.38);
    }
    ctx.strokeStyle='#435b6740';ctx.lineWidth=0.55;ctx.beginPath();
    for(let j=Math.floor(u/2)-10;j<=Math.ceil(u/2)+10;j++){ctx.moveTo(X(j*2),0);ctx.lineTo(X(j*2),160);}
    for(let j=Math.floor(v/2)-4;j<=Math.ceil(v/2)+4;j++){ctx.moveTo(0,Y(j*2));ctx.lineTo(width,Y(j*2));}
    ctx.stroke();ctx.strokeStyle=trim;ctx.lineCap='round';
    for(const {x1,z1,x2,z2,r} of walls){
      if(Math.min(x1,x2)>u+21||Math.max(x1,x2)<u-21||Math.min(z1,z2)>v+10||Math.max(z1,z2)<v-10)continue;
      ctx.lineWidth=Math.max(1.23,scale*r*1.65);
      ctx.beginPath();ctx.moveTo(X(x1),Y(z1));ctx.lineTo(X(x2),Y(z2));ctx.stroke();
    }
    if(returnRoute){
      ctx.save();ctx.beginPath();ctx.rect(0,0,width,160);ctx.clip();
      ctx.strokeStyle=gold;ctx.lineWidth=1.8;
      traceTrunkReturn(ctx,returnRoute,X,Y,scale);
      ctx.restore();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 11px system-ui';
    const occupied=[[279,137,365,158]];
    const paint=(items,avoid)=>{
      for(const [x,z,title] of items){
        if(Math.abs(u-x)>=20||Math.abs(v-z)>=10||Math.hypot(u-x,v-z)<=1.72)continue;
        const bounds=label(ctx,X(x),Y(z),title,avoid);
        if(bounds)occupied.push(bounds);
      }
    };
    paint(pods,occupied);paint(places,occupied);paint(additions,occupied);
    ctx.fillStyle=gold;ctx.fillRect(311,147,scale*5,1.5);ctx.fillText('5 m',295,148);
    const visit=rescueAt(level,walk.point);
    if(visit)rescueProfile(ctx,visit);
    else if(returnRoute)drawTrunkLocator(ctx,level,walk.point,returnRoute);
    else drawLocator(ctx,walk.point,level);
    ctx.translate(185,80);ctx.rotate(-walk.heading);
    ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,8);ctx.lineTo(0,5);ctx.lineTo(-7,8);ctx.closePath();
    ctx.lineWidth=3;ctx.strokeStyle=deep;ctx.stroke();ctx.fillStyle=gold;ctx.fill();
    ctx.restore();
  };
}
