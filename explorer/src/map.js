import {bayMap} from './bay-map.js';
import {bayUpper,serviceBay,shopLocation} from './bay-plan.js';
import {bladeFloors,bladeAt} from './blade-plan.js';
import {bladeMap,terminalMap} from './blade-map.js';
import {columnAt,columnFloors,flowOnDeck} from './column-plan.js';
import {columnMap} from './column-map.js';
import {lowerLoops,annexRadius,annexAt} from './annex-plan.js';
import {supplyDecks,supplyAt,distributionRadius} from './supply-plan.js';
import {deliveryLocation,receivingSites,goodsBends,deliveryRadius} from './delivery-plan.js';
import {deliveryLinks} from './delivery-links.js';
import {tableCenter} from './wardroom-plan.js';
import {wardLevel,wardDeckName} from './transport.js';
import {upperHomes,address} from './housing-plan.js';
import {crownFloors,crownGate,isMall} from './upper-plan.js';
import {lane,midFloor,midFloors} from './midcore-plan.js';
import {plants,staffMap} from './service-plan.js';
import {deckGrid} from './deck-grid.js';
import {arc,locate,ringLevel} from './ring-layout.js';
import {atPylonLift,lines,terminals} from './pylon-layout.js';
import {areaName,mainRadius,halls,hallFor,streetHeight,mallLocal,mallPoint,school,tailor,shops,publicPads,west,east,onConcourse,portals} from './promenade-plan.js';
import {spiralHub} from './spiral-plan.js';
import {ringMap} from './ring-map.js';
import {commercialMap,crownLabels} from './upper-map.js';
import {westShopView} from './west-shop-plan.js';
import {spawn,visitorRadius} from './walk.js';

const decks=[
  {title:'Promenade',bounds:[-29,-12,35.5,9.5],start:spawn,labels:[
    [28.64,-3.2,'Holding'],[3.81,5.82,'Exchange'],
    [-25.38,-2.26,'Arrival lift'],[-25.83,3.43,'Lab'],[-20.46,5.23,'Surgery'],[-16.2,1.45,'Airlock'],[16.23,-1.69,'Gate'],[19.9,1.1,'Ring lift'],[...publicPads[0].center,'Pad 1'],[-11.5,5.47,'Infirmary'],[14.1,4.48,'Security'],[...westShopView.point,westShopView.name],[-8.4,-7.45,'Lift A'],[6.1,-7.9,'Lift B'],[13.1,-9.6,'Replimat'],[-2.2,6.35,'Temple'],[0,-7.3,'Quark’s'],[spiralHub(-1)[0],-10.05,'Stairs'],[spiralHub(1)[0],-10.05,'Stairs'],[6.2,1.15,'Promenade']]},
  {title:'Upper gallery',bounds:[-15,-23,15,7.5],start:[0,3.86],labels:[
    [-4.95,-5.3,'Lift A'],[-7,0.35,'Bridge'],[6.7,1.1,'Windows'],
    [...spiralHub(-1),'Spiral'],[...spiralHub(1),'Spiral'],[0,-9.91,'Bar'],[.6,-18.06,'Holosuite'],
    [-9.31,-8.05,'Ramp'],[-3.12,-12.26,'Arcade']]},
  null,
  {title:'Operations center',bounds:[-15,-7,12.4,13],start:[0,4.74],labels:[
    [-6.08,-3.1,'Lift A'],[6.08,-3.1,'Lift B'],[0,-2.7,'Command pit'],[4.97,3.46,'Pads'],[9.83,3.42,'Access'],[0,9.22,'Office']]},
  {title:'Ring transit',bounds:[95,-170,722,12],start:[104,0],labels:[]}
];
// Two names track the bar stairs and lift controls on one connected plan.
decks[2]={...decks[1],title:'Upper gallery',start:[0,-9.89]};
for(const stop of terminals)decks[stop.level]={
  title:stop.name,bounds:[-4.6,-10.9,49.6,10.9],start:[2.71,0],terminal:terminalMap(stop)
};
decks[wardLevel]={
  title:wardDeckName+' · Wardroom',bounds:[-14,-9,14,31],start:[0,16.1],
  labels:[[6.86,-5.39,'Lift B'],[-4.68,14.72,wardDeckName],[0,tableCenter,'Wardroom']]
};
for(const area of plants)decks[area.level]=staffMap(area);
for(const {level,number} of upperHomes)decks[level]={
  title:'Habitat Level '+number,bounds:[-291,-291,291,291],start:arc(12.28),labels:[]
};
const midExtent=lane+16;
for(const {level,number} of midFloors)if(level!==ringLevel)decks[level]={
  title:'Mid-Core Level '+number,bounds:[-midExtent,-midExtent,midExtent,midExtent],
  start:arc(30,lane),labels:[]
};
for(const area of supplyDecks)decks[area.level]={
  title:area.name,bounds:[-105,-105,105,105],start:arc(93,distributionRadius),labels:[]
};
for(const area of lowerLoops)decks[area.level]={
  title:'Annex '+area.number,bounds:[-102,-102,102,102],start:arc(149,annexRadius),labels:[]
};
for(const area of bladeFloors)decks[area.level]={
  title:area.id,bounds:[-720,-720,720,720],start:locate(area.crew.pose,3,2),labels:[]
};
for(const area of columnFloors)if(!area.plant)decks[area.level]={
  title:area.title,start:[0,0],labels:[]
};
const sparseDeck=level=>bladeAt(level)||address(level)||midFloor(level)||supplyAt(level)||annexAt(level);
for(const {number,level,name} of crownFloors){
  const r=number===3?21:25;
  decks[level]={title:name,bounds:isMall(level)?[-122,-234,122,10]:[-r,-r,r,r],
    start:crownGate(level),labels:isMall(level)?[]:crownLabels(level)};
}
decks[3].labels.push(...crownLabels(3));
const unit=0.10;

// Flood from an actual walking start. A plan shows the avatar's reachable
// region when the lift is present and open, rather than the scenery bounds.
export function floorGrid(floor,walls){
  const {bounds,start}=decks[floor];
  if(columnAt(floor)||sparseDeck(floor)||isMall(floor))return deckGrid(walls,start,visitorRadius);
  const [left,top,right,bottom]=floor===0?[-123,-237,123,10]:bounds;
  const width=Math.round((right-left)/unit),height=Math.round((bottom-top)/unit);
  const cells=new Uint8Array(width*height);
  const column=x=>Math.round((x-left)/unit),row=z=>Math.round((z-top)/unit);
  const index=([x,z])=>row(z)*width+column(x);
  for(const {x1,z1,x2,z2,r} of walls){
    const dx=x2-x1,dz=z2-z1,length2=dx*dx+dz*dz||1;
    const radius=r+visitorRadius;
    const x0=Math.max(0,column(Math.min(x1,x2)-radius)),x3=Math.min(width-1,column(Math.max(x1,x2)+radius));
    const z0=Math.max(0,row(Math.min(z1,z2)-radius)),z3=Math.min(height-1,row(Math.max(z1,z2)+radius));
    for(let j=z0;j<=z3;j++)for(let i=x0;i<=x3;i++){
      const ax=i*unit+left-x1,az=j*unit+top-z1;
      const t=Math.max(0,Math.min(1,(ax*dx+az*dz)/length2));
      if((ax-t*dx)**2+(az-t*dz)**2<radius**2)cells[j*width+i]=1;
    }
  }
  const first=index(start),pending=[first];
  cells[first]=2;
  let leak=false;
  for(let k=0;k<pending.length;k++){
    const p=pending[k];
    if(p<width||p>=width*(height-1)||p%width===0||p%width===width-1){leak=true;continue;}
    for(const adjacent of [p+width,p-width,p+1,p-1]){
      if(cells[adjacent]===0){cells[adjacent]=2;pending.push(adjacent);}
    }
  }
  const position=i=>[left+(i%width)*unit,top+Math.floor(i/width)*unit];
  return {pending,position,index,cells,leak};
}
const ink='#0c141e',amber='#f3bc72';
// When the visitor leaves the filmed fragment keep the tiled map at the
// same scale as the other long passages. Only the top panel is metric.
const streetLabels=[
  ...receivingSites.map(site=>[...locate(site.pose,0,6.81),site.id]),
  ...goodsBends.map(({line,corner})=>[...corner,line.name]),
  ...deliveryLinks.map(({pose,name})=>[...locate(pose,0,5.67),name]),
  [...mallPoint(200,106.1),'Jumja kiosk'],
  ...shops.map(p=>[...locate(p,0,4.2),p.name]),
  ...halls.map(h=>[...locate(h,0,3),h.name]),
  ...lines.map(l=>[...locate(l.door,0,-1.72),'Lift '+l.id]),
  [...locate(school,0,6.2),'School'],[...locate(tailor,0,6.2),'Garak’s'],
  [...westShopView.point,westShopView.name],[-15,-1.5,'Airlock'],[13.3,-9.23,'Replimat'],[19.9,1.1,'Ring lift'],
  ...publicPads.map(p=>[...p.center,'Transporter '+p.number]),
  [27.48,-3.1,'Holding'],...portals.map((t,i)=>[...mallPoint(t,99),'Gate '+(i+1)])
];
function overview(ctx,point){
  const [angle]=mallLocal(point),a=(angle+90)*Math.PI/180;
  const [x,y,r]=[55,196,25];
  ctx.save();
  ctx.fillStyle=ink;ctx.fillRect(0,160,370,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,370,.9);
  ctx.lineWidth=3.2;
  for(const [i,t] of portals.entries()){
    const end=portals[i+1]??portals[0]+360;
    ctx.strokeStyle=['#9ddedc','#b1b4ea','#ebb279'][i];
    ctx.beginPath();ctx.arc(x,y,r,(t+92)*Math.PI/180,(end+88)*Math.PI/180);
    ctx.stroke();
  }
  ctx.fillStyle='#d3dee8';ctx.font='600 11px system-ui';ctx.textAlign='center';
  ctx.fillText('Core',x,y);ctx.textAlign='left';ctx.font='600 13px system-ui';
  if(deliveryLocation(point)){
    const focus=[...goodsBends,...deliveryLinks].map(site=>{
      const delta=(site.bearing-angle+540)%360-180;
      return {name:site.name??site.line.name,meters:Math.round(Math.abs(delta)*Math.PI/180*deliveryRadius)};
    }).sort((a,b)=>a.meters-b.meters)[0];
    ctx.strokeStyle=amber;ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,y,r-6,0,Math.PI*2);ctx.stroke();
    ctx.fillText(areaName(angle)+'   /   Delivery loop',103,181);
    ctx.font='12px system-ui';ctx.fillStyle='#a7bfce';
    ctx.fillText(focus.name+'  ·  '+focus.meters+' m along the loop',103,201);
    ctx.fillStyle=amber;ctx.fillText('Shift + L   Visit the receiving floor',103,218);
    ctx.restore();return;
  }
  ctx.fillText(areaName(angle)+'   /   Promenade',103,181);
  const spots=[school,...halls,tailor,...shops,...publicPads,...lines.map(l=>({...l.door,name:'Lift '+l.id}))];
  const near=spots.reduce((a,b)=>Math.abs(angle-a.bearing)<Math.abs(angle-b.bearing)?a:b);
  const name=near===school?'the school':near===tailor?'Garak’s':near.name;
  const meters=Math.round(Math.abs(angle-near.bearing)*Math.PI/180*mainRadius);
  const h=hallFor(point),height=streetHeight(point);
  ctx.font='12px system-ui';ctx.fillStyle='#a7bfce';
  const principal=angle<west||angle>east;
  const pad=publicPads.find(p=>Math.hypot(point[0]-p.center[0],point[1]-p.center[1])<2.87);
  const approach=pad?pad.name+' · Level 7':principal?'Passage to the main concourse':meters<4?'Near '+name:meters+' m along the arc to '+name;
  const balcony=height>=3.4?(h===halls[2]?'Bay A through the center window':'Overlooking the Habitat Ring'):
    height>0?'On stairs · '+height.toFixed(1)+' m above the street':'20 steps to the windows';
  ctx.fillText(h?balcony:approach,103,201);
  ctx.fillStyle=amber;ctx.fillText(pad?'Shift + C   Visit all three':'Z   Walk the circuit',103,218);
  ctx.beginPath();ctx.arc(x+r*Math.cos(a),y+r*Math.sin(a),5.6,0,2*Math.PI);
  ctx.fillStyle=amber;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1.7;ctx.stroke();
  ctx.restore();
}
function baseMap(i,walls,grid=floorGrid(i,walls)){
  const {bounds:[left,top,right,bottom]}=decks[i];
  const width=370,scale=width/(right-left),height=Math.round((bottom-top)*scale);
  const canvas=document.createElement('canvas');
  canvas.width=width*2;canvas.height=height*2;
  const ctx=canvas.getContext('2d');
  const X=x=>(x-left)*scale,Y=z=>(z-top)*scale;
  ctx.scale(2,2);
  ctx.fillStyle=ink;ctx.fillRect(0,0,width,height);
  const {pending,position}=grid;
  ctx.fillStyle='#274253';
  for(const p of pending){
    const [x,z]=position(p);
    if(x<left||x>right||z<top||z>bottom)continue;
    ctx.fillRect(X(x-unit/2),Y(z-unit/2),unit*scale+0.25,unit*scale+0.25);
  }
  ctx.strokeStyle='#425a684f';ctx.lineWidth=0.6;
  ctx.beginPath();
  for(let x=left;x<right;x+=2){ctx.moveTo(X(x),0);ctx.lineTo(X(x),height);}
  for(let z=top;z<bottom;z+=2){ctx.moveTo(0,Y(z));ctx.lineTo(width,Y(z));}
  ctx.stroke();
  ctx.lineCap='round';ctx.strokeStyle='#9cabb0';
  for(const {x1,z1,x2,z2,r} of walls){
    ctx.lineWidth=Math.max(1.3,2*r*scale);
    if(x1===x2&&z1===z2){
      ctx.fillStyle=ctx.strokeStyle;
      ctx.beginPath();ctx.arc(X(x1),Y(z1),Math.max(1,r*scale),0,2*Math.PI);ctx.fill();
    }else{
      ctx.beginPath();ctx.moveTo(X(x1),Y(z1));ctx.lineTo(X(x2),Y(z2));ctx.stroke();
    }
  }
  const x=width-11-2*scale,y=height-9;
  ctx.strokeStyle=amber;ctx.lineWidth=1.2;ctx.beginPath();
  ctx.moveTo(x,y-4);ctx.lineTo(x,y);ctx.lineTo(x+2*scale,y);ctx.lineTo(x+2*scale,y-4);ctx.stroke();
  ctx.fillStyle=amber;ctx.textAlign='right';ctx.font='11px system-ui';ctx.fillText('2 m',x-5,y-3);
  return {canvas,X,Y,scale};
}

function terminalLabels(ctx,labels,X,Y,point,height){
  const [x,z]=point,p=X(x),q=Y(z);
  const used=[[p-11,q-14,p+11,q+12],[325,height-25,370,height]];
  for(const [u,v,name] of labels){
    const w=ctx.measureText(name).width+8;
    const cx=Math.max(w/2+2,Math.min(368-w/2,X(u)));
    for(const dy of [0,-18,18,-36,36,-54,54]){
      const cy=Y(v)+dy,left=cx-w/2,right=cx+w/2,top=cy-8,bottom=cy+8;
      if(top<1||bottom>height-1||used.some(([a,b,c,d])=>a<right+2&&c>left-2&&b<bottom+2&&d>top-2))continue;
      used.push([left,top,right,bottom]);
      ctx.fillStyle='#0c141ee8';ctx.fillRect(left,top,w,16);
      ctx.fillStyle='#f1f0e9';ctx.fillText(name,cx,cy);
      break;
    }
  }
}

export function deckMap(canvas,title,geometry,walk){
  const cache=[],bays=new Map(),columns=new Map(),columnGrids=new Map();
  function columnGrid(level){
    if(!columnGrids.has(level))columnGrids.set(level,floorGrid(level,geometry.walls[level]));
    return columnGrids.get(level);
  }
  return ()=>{
    const level=walk.floor;
    const inBay=level===ringLevel||level===bayUpper?serviceBay(walk.point):undefined;
    if(inBay){
      const key=inBay.letter+'-'+level;
      if(!bays.has(key))bays.set(key,bayMap(inBay,geometry.walls[level],level===bayUpper));
      title.textContent=shopLocation(level,walk.point)??'Bay '+inBay.letter+' · Ground deck';
      bays.get(key)(canvas,walk);return;
    }
    if(level===bayUpper)return;
    if(level===0&&(deliveryLocation(walk.point)||onConcourse(walk.point)||atPylonLift(walk.point))){
      if(!cache.street)cache.street=ringMap(geometry.walls[0],floorGrid(0,geometry.walls[0]),streetLabels,overview);
      title.textContent=walk.place;cache.street(canvas,walk);return;
    }
    const area=columnAt(level);
    if(area&&flowOnDeck(area,walk.point)){
      if(!columns.has(level)){
        const {labels,drawLocator}=columnMap(level);
        columns.set(level,ringMap(geometry.walls[level],columnGrid(level),labels,drawLocator,level));
      }
      title.textContent=walk.place;
      columns.get(level)(canvas,walk);return;
    }
    if(sparseDeck(level)||isMall(level)){
      if(!cache[level]){
        const {labels,drawLocator}=bladeAt(level)?bladeMap(level):isMall(level)?commercialMap(level):{};
        cache[level]=ringMap(geometry.walls[level],floorGrid(level,geometry.walls[level]),labels,drawLocator,level);
      }
      title.textContent=walk.place;
      cache[level](canvas,walk);return;
    }
    if(!cache[level])cache[level]=baseMap(level,level===2?walk.balconyWalls:geometry.walls[level],
      area?columnGrid(level):undefined);
    const {canvas:base,X,Y,scale}=cache[level];
    const terminal=decks[level].terminal,plotHeight=base.height/2;
    const fullHeight=base.height+(terminal?144:0);
    if(canvas.height!==fullHeight||canvas.width!==base.width){
      canvas.width=base.width;canvas.height=fullHeight;
    }
    canvas.dataset.plotHeight=String(base.height);
    canvas.dataset.pixelsPerMeter=String(2*scale);
    const ctx=canvas.getContext('2d');
    ctx.drawImage(base,0,0);
    title.textContent=terminal?terminal.title(walk.point):
      level===2||crownFloors.some(deck=>deck.level===level)?walk.place:decks[level].title;
    const [x,z]=walk.point;
    ctx.save();ctx.scale(2,2);
    ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    if(terminal){
      terminalLabels(ctx,terminal.labels,X,Y,walk.point,plotHeight);
      ctx.save();ctx.translate(0,plotHeight-160);
      terminal.drawLocator(ctx,walk.point);ctx.restore();
    }
    for(const [u,v,name] of decks[level].labels??[]){
      const w=ctx.measureText(name).width+7;
      const cx=Math.max(w/2+1,Math.min(369-w/2,X(u))),cy=Y(v);
      if(Math.abs(X(x)-cx)<w/2+8&&Math.abs(Y(z)-cy)<16)continue;
      ctx.fillStyle='#0c141ee8';ctx.fillRect(cx-w/2,cy-7.5,w,15);
      ctx.fillStyle='#f1f0e9';ctx.fillText(name,cx,cy);
    }
    ctx.translate(X(x),Y(z));ctx.rotate(-walk.heading);
    ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,8);ctx.lineTo(0,5);ctx.lineTo(-7,8);ctx.closePath();
    ctx.lineWidth=3;ctx.strokeStyle=ink;ctx.stroke();ctx.fillStyle=amber;ctx.fill();
    ctx.restore();
  };
}
