import {atRing,radius,relative,locate,deck} from './ring-layout.js';

import {padAngles} from './habitat.js';

export const landings=padAngles.map((bearing,i)=>{
  const theta=360-bearing;
  return {theta,letter:'ABCDEF'[i],pose:atRing(theta,260.56)};
});
export const bay=landings[0].pose;
export function bayAt(point){
  return landings.find(({pose})=>{
    const [u,d]=relative(pose,point);
    return u>=bayGate&&u<=32.50&&d>=-16.23&&d<=(u>18.75?8:16.23);
  });
}
export const parked={...bay,angle:bay.angle+Math.PI/2};
export const bayGate=-18.75;
export const bayOffset=Math.sqrt(radius**2-bayGate**2)-260.56;
export const insideBay=(x,z)=>locate(bay,x,z);
export const aboard=(x,z)=>locate(parked,x,z);
export const top=24.55;
export const ascent=top-deck+1.35;
export const clearY=112;
export const coverName=letter=>'Bay '+letter+' pressure covers';
export const roofName=coverName('A');
export function bayLocation(point){
  const landing=bayAt(point);
  if(!landing)return '';
  if(landing.letter!=='A')return 'Launch bay '+landing.letter;
  const [u,d]=relative(bay,point);
  if(d>2.59&&d<11&&u> -6.93&&u< -5.39)return 'Boarding bridge';
  if(Math.abs(d)>(u< -3.6?2.55:3.2)||Math.abs(u)>11.2)return 'Launch bay';
  if(u>4.21)return 'Aft cabin';
  if(u> -4.15)return 'Runabout passage';
  return 'Runabout cockpit';
}
export function nearHelm(point,berth=parked){
  const [x,z]=relative(berth,point);
  return x<0.62&&x> -1.49&&z< -6.5&&z> -8.41;
}
