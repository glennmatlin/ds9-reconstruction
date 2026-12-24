import {secondaryPorts,secondarySill,secondaryLockSetback,secondaryHalfWidth} from './port-layout.js';
import {transit} from './transit-plan.js';
import {frame} from './transport.js';
import {midpoint,secondAirlock} from './stage.js';
import {rad} from './parts.js';

// The passenger lane shares the belt's existing window datum. Station X,Z
// are also walking coordinates on this deck. Y in the meshes is deck-relative.
export const deck=2.2-1.64;
export const ringLevel=4;
export const radius=272, half=2.4;
export const berthX=652, doorX=transit.door;
export const paneCenters=[-3.84,0,3.84];
export const pi=Math.PI;
export const axis=theta=>({x:0,y:0,z:0,theta,angle:theta*rad});
export const spokes=Array.from({length:6},(_,i)=>({...axis(i*60),primary:i%2===0}));

export function locate(p,u,d){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  return [p.x+c*u+s*d,p.z-s*u+c*d];
}
export function relative(p,[x,z]){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  return [c*(x-p.x)-s*(z-p.z),s*(x-p.x)+c*(z-p.z)];
}
export function atRing(degrees,r=radius){
  const a=degrees*rad;
  return {x:r*Math.cos(a),z:-r*Math.sin(a),angle:pi/2+a,y:0};
}
export const home=atRing(20,radius+half),family=atRing(132.28,radius+half);
export function arc(degrees,r=radius){
  const {x,z}=atRing(degrees,r);
  return [x,z];
}

// Keep the lateral face free for the Stage 17 transporter. The car now
// continues straight ahead through the opposite end of the drawn airlock.
const a=secondAirlock[3],b=secondAirlock[2];
const [x,z]=midpoint(a,b);
const gate={x,z,angle:Math.atan2(a[1]-b[1],b[0]-a[0]),level:0,name:'Promenade',gateWidth:Math.hypot(a[0]-b[0],a[1]-b[1])};
const [wx,wz]=locate({x:0,z:0,angle:frame.angle},x,frame.radius+z);
const entries=[gate,...[104,radius,berthX].map((x,i)=>({
  x,z:half,angle:pi,level:ringLevel,name:['Core','Habitat','Docking'][i]
}))];
export const stations=entries.map((entry,i)=>{
  const world=i?{...entry,y:0}:{x:wx,z:wz,y:frame.deck-deck,angle:gate.angle+frame.angle};
  const [x,z]=locate(world,0,-1.42);
  return {...entry,index:i,world,center:{x,z,y:world.y,angle:world.angle}};
});

export const choices=[[2,3,1],[2,3,0],[3,0,1],[2,0,1]];
export const rail=-4.4;
export function expressRoute(from,to,rider){
  const a=stations[from].center,b=stations[to].center;
  const start={...a,y:rail},end={...b,y:rail};
  const pivot={...stations[1].center,y:rail};
  const via=from===0&&to>1||to===0&&from>1?[pivot]:[];
  const path=from===to?[a]:[a,start,...via,end,b];
  const legs=path.slice(1).map((end,i)=>{
    const start=path[i];
    const length=Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z);
    const duration=start.y!==end.y?Math.max(1,Math.sqrt(length)*0.5):2.05+length/37;
    return {start,end,duration,length};
  });
  return {from,to,rider,legs,t:0,progress:from===to?1:0,arrived:from===to,
    total:legs.reduce((n,leg)=>n+leg.length,0)};
}

const primary=spokes.filter(s=>s.primary);
export function location(point){
  const [x,z]=point,r=Math.hypot(x,z);
  if(r>622){
    for(const pose of primary){
      const [u,d]=relative(pose,point);
      if(u>640&&u<664&&d< -half&&d>=-15)return 'Passenger lounge';
      const {left,right,near,far,pit,bridge}=transit.hall;
      if(u>=left&&u<=right&&d>near&&d<far){
        if(u>=pit[0]&&u<=pit[1]&&d>=bridge[0]&&d<=bridge[1])return 'Passenger bridge';
        if(d>=pit[2]&&d<=pit[3])return 'Loading gallery';
        return 'Transit hall';
      }
      if(u>=transit.bridge&&Math.abs(d)<3)return 'Docking lock';
    }
    for(const port of secondaryPorts){
      const [u,d]=relative(port,point);
      if(u>=secondarySill&&u<=port.end&&Math.abs(d)<=secondaryHalfWidth)
        return u>=port.end-secondaryLockSetback?'Auxiliary lock':'Auxiliary berth';
    }
    return 'Docking Ring';
  }
  if(r<116)return r<84?'Core circuit':'Core transfer';
  if(r>=232&&r<=290){
    for(const [pose,w,label] of [[home,7.68,'Crew quarters'],[family,8.20,'Family quarters']]){
      const [u,d]=relative(pose,point);
      if(d>0&&d<(pose===family?13.50:13)&&Math.abs(u)<=w)return label;
    }
    return spokes.some(p=>Math.abs(relative(p,point)[1])<=half+.01)?'Habitat junction':'Habitat Ring';
  }
  return 'Crossover';
}
