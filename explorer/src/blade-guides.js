import {MathUtils} from 'three';
import {bladeLines,intermediate} from './blade-plan.js';

const lerp=(a,b,t)=>a+(b-a)*t;
const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),
  y:lerp(a.y,b.y,t),angle:lerp(a.angle,b.angle,t)});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y);
const derivative=(a,b)=>a*b>0?2*a*b/(a+b):0;
const indexOf=n=>n===0?intermediate+1:n;
const samples=32;

function guide(line){
  const stations=[...line.stops.slice(1),line.stops[0]].map(s=>s.center);
  // A monotone cubic in height prevents guide overshoot. All destinations
  // reuse the same arc-length curve both ways, even when a car is empty.
  const slope=(i,key)=>i===0?stations[1][key]-stations[0][key]:i===intermediate?
    stations[i][key]-stations[i-1][key]:
    derivative(stations[i][key]-stations[i-1][key],stations[i+1][key]-stations[i][key]);
  function pose(i,t){
    const a=stations[i],b=stations[i+1];
    const p=mix(a,b,t);
    for(const k of ['x','z']){
      p[k]=a[k]+(b[k]-a[k])*t*t*(3-2*t)+
        t*(1-t)*((1-t)*slope(i,k)-t*slope(i+1,k));
    }
    // In the tight bends the transverse passage needs a short upright
    // section at each landing. Do the radial transfer in the plenum.
    if(i>=33||i===5&&line.type==='cargo'){
      const weight=MathUtils.smoothstep(t,.288,.712);
      p.x=lerp(a.x,b.x,weight);p.z=lerp(a.z,b.z,weight);
    }
    if(i===intermediate-1)p.angle=lerp(a.angle,b.angle,MathUtils.smoothstep(t,.40,.60));
    return p;
  }
  const path=[stations[0]],meter=[0];
  for(let i=0;i<intermediate;i++)for(let step=1;step<=samples;step++){
    const p=step===samples?stations[i+1]:pose(i,step/samples);
    meter.push(meter.at(-1)+distance(path.at(-1),p));path.push(p);
  }
  function sample(d){
    if(d<=0)return path[0];
    if(d>=meter.at(-1))return path.at(-1);
    let lo=0,hi=meter.length-1;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(meter[mid]<=d)lo=mid;else hi=mid;
    }
    return mix(path[lo],path[hi],(d-meter[lo])/(meter[hi]-meter[lo]));
  }
  function route(from,to,rider){
    const a=meter[(indexOf(from)-1)*samples],b=meter[(indexOf(to)-1)*samples];
    const total=Math.abs(a-b);
    const legs=from===to?[]:[{start:line.stops[from].center,end:line.stops[to].center,
      length:total,duration:Math.max(1.47,Math.sqrt(total)*.95,total*1.5/17),
      sample:t=>sample(lerp(a,b,t))}];
    return {from,to,rider,legs,t:0,arrived:from===to,progress:from===to?1:0,total};
  }
  return {path,meter,samples,sample,route};
}
for(const line of bladeLines)Object.assign(line,guide(line));
export {bladeLines};
