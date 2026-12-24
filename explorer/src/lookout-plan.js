import {frame} from './transport.js';
import {rad} from './parts.js';
import {stairHigh,stairLow,stairRadius,stairTread,stairLamps,stairRise,stairHeight} from './lookout-stair.js';
import {sightAngles} from './lookout-band.js';

export const guardRadius=68.18;
export const terminus=3*rad;
export const stairAxis=(stairLow+stairHigh)/2;
export const stairFoot=2.4;
export const bridgeRadius=64.8;
export const around=(a,r=bridgeRadius)=>[r*Math.sin(a),r*Math.cos(a)];
export const onDeck=(a,r)=>{
  const [x,z]=around(a,r);
  return [x,z-frame.radius];
};
export const lookoutPanes=sightAngles.flat().map(a=>{
  const heading=Math.PI/2-frame.angle-a;
  return ((heading%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
}).sort((a,b)=>a-b);

// The main passage runs between the two end bulkheads. Keep both
// stairheads on its level map, with no overlap in plan or change of frame.
export function stairDatum(point){
  const x=Math.abs(point[0]),z=point[1]+frame.radius;
  if(x<stairFoot||x>31.20||z<stairLow||z>stairHigh)return;
  // Straddle each riser. The eye stays within half a rise of the tread.
  return stairHeight(x+stairTread/2);
}

export function lookoutRise(point){
  const rise=stairDatum(point);
  if(rise!==undefined)return rise;
  const x=Math.abs(point[0]),z=point[1]+frame.radius;
  if(z>0&&x<stairFoot)return;
  const r=Math.hypot(x,z);
  if(r>=stairRadius-.24&&r<=guardRadius+.23)return stairRise;
}

export function lookoutName(point){
  const rise=lookoutRise(point);
  if(rise===undefined)return;
  if(stairDatum(point)!==undefined)return point[0]<0?'West observation stair':'East observation stair';
  return 'Observation gallery';
}

export const lightRail=64.58;
export function lookoutLights(levelY){
  const base=levelY-frame.deck;
  const lights=lookoutPanes.map(a=>{
    const [x,z]=onDeck(a,lightRail);
    return [x,base+stairRise+2.73,z,0xffe9c7,24,6.75];
  });
  for(const sign of [-1,1])for(const {x,y,z,side} of stairLamps){
    lights.push([sign*x,base+y-.11,z-side*.235-frame.radius,0xffdeb2,12,4.84]);
  }
  return lights;
}

export const lookoutViews=[
  ['East observation stair',[2.81,stairAxis-frame.radius],[9,stairAxis-frame.radius],.436],
  ['Observation gallery',onDeck(lookoutPanes[2],65.6),onDeck(lookoutPanes[2],71),.005],
  ['Gallery curve',onDeck(lookoutPanes[13],63.27),onDeck(lookoutPanes[15],66.38),-.052],
  ['West observation stair',[-27.80,stairAxis-frame.radius],[-15,stairAxis-frame.radius],-.509],
];
