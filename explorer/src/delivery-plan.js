import {supplyLines} from './supply-lifts.js';
import {rad} from './parts.js';
import {frame} from './transport.js';
import {areaName,mallLocal,mallPoint,portals} from './promenade-plan.js';
import {half,locate,relative,ringLevel} from './ring-layout.js';
import {deliveryLinks} from './delivery-links.js';
import {holdsAt} from './freight-plan.js';
import {goodsLines,goodsUpperJoins} from './goods-hoists.js';

// The base corridor in the Level 7 description on printed p. 112 is
// continuous. Keep the same slab as the shops for pallet access and
// put it inside the set, above the two Ops transfer rails.
export const deliveryRadius=83;
export const deliveryPoint=t=>mallPoint(t,deliveryRadius);
export const goodsBends=goodsUpperJoins.map(({pose,center,axis},i)=>{
  const point=locate(pose,...center),bearing=mallLocal(point)[0];
  return {axis,line:goodsLines[i],point,bearing,corner:locate(pose,94,center[1]),
    pose:{x:point[0],z:point[1],angle:pose.angle+Math.PI/2},half:1.8};
});

const roomNames={receiving:'Receiving floor',leased:'Merchant cages',chilled:'Chilled store'};
export const receivingSites=goodsBends.flatMap(({bearing},i)=>
  ['receiving','leased','chilled'].map((kind,j)=>{
    const b=(bearing-j*20+360)%360;
    const [x,z]=mallPoint(b,deliveryRadius-half);
    return {kind,id:roomNames[kind]+' '+(i+1),number:i+1,bearing:b,half:1.6,
      pose:{x,z,y:0,angle:Math.PI-b*rad}};
  })).sort((a,b)=>a.bearing-b.bearing);

export const deliveryCuts=[
  ...supplyLines.map(({stops})=>({pose:stops[0],side:-1,half:1.72})),
  ...receivingSites.map(room=>({...room,side:-1})),
  ...[...deliveryLinks,...goodsBends].map(door=>({...door,side:1})),
  ...portals.map(b=>{const [x,z]=deliveryPoint(b);return {
    solid:true,half:.85,pose:{x,z,angle:-b*rad}
  };})
].map(({pose,side,solid,half})=>({
  x:pose.x,z:pose.z+frame.radius,side,width:half,solid,c:Math.cos(pose.angle),s:-Math.sin(pose.angle)
}));

export function goodsLocation(level,p){
  if(level!==0&&level!==ringLevel)return;
  for(const {line,pose} of goodsBends){
    const [u,d]=relative(line.stops[level===0?1:0],p);
    if(Math.abs(u)<1.8&&d>=-2.8&&d<(level===0?6.98:4.78))return line.name;
    if(level===0){
      const [v,k]=relative(pose,p);
      if(Math.abs(v)<=1.80&&k>=0&&k<10.48)return line.name;
    }
  }
}

export function deliveryLocation(p){
  const [b,r]=mallLocal(p);
  if(r>100.835||r<65.70)return;
  if(Math.abs(r-deliveryRadius)<=half)return 'Delivery loop · '+areaName(b);
  for(const link of deliveryLinks){
    const [u,d]=relative(link.pose,p);
    if(Math.abs(u)<link.half+.01&&d>=-.04&&d<link.mouth+.10)return link.name;
  }
  for(const room of receivingSites){
    const [u,d]=relative(room.pose,p);
    if(Math.abs(u)<6.51&&d>-.04&&d<14.65)return room.id;
  }
  for(const line of supplyLines){
    const [x,z]=relative(line.stops[0],p);
    if(Math.abs(x)<1.8&&z> -2.9&&z<.38)return line.name;
  }
  return goodsLocation(0,p);
}

const view=(name,point,target,level=0,pitch=-.064)=>{
  const [x,z]=point;
  return {name,point,level,yaw:Math.atan2(x-target[0],z-target[1]),pitch,section:'Freight delivery'};
};
export const dispatchRoom=holdsAt(goodsBends[2].axis,-1)[0];
export const deliveryStarts=[
  view('Delivery loop',deliveryPoint(17.5),deliveryPoint(20.2)),
  ...receivingSites.map(({id,pose})=>view(id,locate(pose,0,1.12),locate(pose,0,9.42))),
  ...goodsBends.map(({line})=>view(line.name,locate(line.stops[0],0,1.81),locate(line.stops[0],0,0),ringLevel)),
  ...deliveryLinks.map(({pose,name})=>view(name,locate(pose,0,1.55),locate(pose,0,14.24))),
  {...view('Freight dispatch',locate(dispatchRoom.pose,0,1.74),locate(dispatchRoom.pose,0,7.31),ringLevel),section:'Freight'}
];
