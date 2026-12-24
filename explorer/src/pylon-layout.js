import {CatmullRomCurve3,Vector3,MathUtils} from 'three';
import {frame} from './transport.js';
import {rad} from './parts.js';
import {deck,locate,relative} from './ring-layout.js';
import {insideEdge,mallPoint} from './promenade-plan.js';

// The printed dorsal plate counts clockwise from +X in screen coordinates.
// The Promenade frame starts at 36 degrees, so each entrance is 6 degrees
// clockwise of its blade. This puts the rails clear of the original lifts.
export const endWall=47.58;
export const checkDoor=17.54;
export const chamberDivider=(checkDoor+endWall)/2;
export const firstTerminal=5;
const groundHeight=frame.deck-deck;
const carDepth=1.42;
const stopRadius=352-carDepth;
const laneHeight=-3.84;
const doorWidth=3.6;
const mouth=Math.asin(doorWidth/2/insideEdge);
const entryRadius=insideEdge*Math.cos(mouth);
const site=(s,world,index)=>{
  const [x,z]=locate(world,0,-carDepth);
  return {...s,index,world,center:{x,z,y:world.y,angle:world.angle}};
};

// Use (distance along the tunnel, transverse offset) for a readable local
// deck map. The cabin, view and lights live in station coordinates.
function design(theta,number,i){
  const bearing=theta===0?330:theta-30;
  const angle=-bearing*rad;
  const [x,z]=mallPoint(bearing,entryRadius);
  const [a,b]=locate({x:0,z:0,angle:frame.angle},x,frame.radius+z);
  const d=mouth/rad;
  const door=site({x,z,angle,level:0,name:'Promenade',bearing,lo:bearing-d,hi:bearing+d},
    {x:a,z:b,angle:frame.angle+angle,y:groundHeight},0);
  const axis={x:0,z:0,angle:-theta*rad,y:-deck};
  const [r,t]=relative(axis,[door.center.x,door.center.z]);
  const [endX,endZ]=locate(axis,stopRadius,0);
  const stops=[door];
  for(const sign of [1,-1]){
    const name=(sign>0?'Upper':'Lower')+' Pylon '+number;
    const level=firstTerminal+i*2+Number(sign<0);
    const y=sign*469.5-1.36;
    // Keep the cabin upright below the station. Choose the nearest yaw
    // equivalent to avoid a full revolution on the return leg.
    const yaw=axis.angle-Math.PI/2+(theta===0?-2*Math.PI:0);
    stops.push(site({x:0,z:0,angle:Math.PI/2,level,name,number,sign,theta,axis},
      {x:endX,z:endZ,y:y-deck,angle:yaw},stops.length));
  }
  const id=number===3?7:number===2?8:9;
  return {door,stops,axis,r,t,theta,number,id,name:'Pylon lift '+id,sign:'LIFT '+id+' / PYLON '+number,
    width:doorWidth,call:'Call pylon lift',choices:[[1,2],[0,2],[0,1]]};
}
export const lines=[[120,3],[240,2],[0,1]].map(([theta,number],i)=>design(theta,number,i));
export const terminals=lines.flatMap(l=>l.stops.slice(1));
export const terminal=level=>terminals[level-firstTerminal];
export function atPylonLift(point){
  return lines.find(({door})=>{
    const [u,d]=relative(door,point);return Math.abs(u)<1.82&&d> -2.87&&d<.4;
  });
}
export const pylonStarts=lines.flatMap(({door,id,stops})=>[
  {name:'Lift '+id,point:locate(door,0,1.83),yaw:door.angle,pitch:.035},
  ...stops.slice(1).map(({name,level})=>({name,level,point:[2.77,-.21],yaw:-Math.PI/2,pitch:-.09}))
]);

// A straight chord to the tip would go through space. The curved shaft
// follows the interior of each blade, then turns inward under the cap.
const spine=[[0,652],[21.6,648],[40,632],[65,627],[102,617.5],[147,605],
  [199,583],[257,560.5],[315,528.5],[367,489],[412,446.5],[444,402.5],
  [452,378],[463,360.5]];
export function pylonRoute(line,from,to,rider){
  const {stops,axis,r,t}=line;
  const pose=(radius,offset,y,angle)=>{
    const [x,z]=locate(axis,radius,offset);return {x,y:y-deck,z,angle};
  };
  const base=pose(652,t,laneHeight,stops[0].center.angle);
  function leg(index,outward){
    const {center,sign}=stops[index];
    const path=index===0?[center,pose(r,t,laneHeight,center.angle),base]:
      [base,...spine.slice(1).map(([h,radius])=>pose(radius,t*(1-MathUtils.smoothstep(h,0,123)),sign*h,base.angle)),center];
    if(!outward)path.reverse();
    const part=(start,end,length,duration,sample)=>({start,end,length,duration,sample});
    const vector=p=>new Vector3(p.x,p.y,p.z);
    if(!index)return path.slice(1).map((end,i)=>{
      const start=path[i],length=vector(end).distanceTo(vector(start));
      return part(start,end,length,1.85+length/41);
    });
    const curve=new CatmullRomCurve3(path.map(vector));
    curve.arcLengthDivisions=850;
    const length=curve.getLength(),start=path[0],end=path.at(-1);
    const sample=f=>{
      const {x,y,z}=curve.getPointAt(f);
      const angle=MathUtils.lerp(start.angle,end.angle,MathUtils.smoothstep(f,.02,.64));
      return {x,y,z,angle};
    };
    return [part(start,end,length,2.74+length/42,sample)];
  }
  const legs=from===to?[]:[...leg(from,from===0),...leg(to,to!==0)];
  return {from,to,rider,legs,t:0,progress:0,arrived:!legs.length,total:legs.reduce((sum,leg)=>sum+leg.length,0)};
}
for(const line of lines)line.route=(from,to,rider)=>pylonRoute(line,from,to,rider);
