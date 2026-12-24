import {bayAt,landings} from './hangar-layout.js';
import {relative,ringLevel} from './ring-layout.js';
import {columnFloors} from './column-plan.js';

export const upperY=6.27;
export const bayUpper=1+Math.max(...columnFloors.map(f=>f.level));
export const serviceBay=point=>bayAt(point);
export const bayType=letter=>1+'ABCDEF'.indexOf(letter)%2;
export const docked=letter=>'ABD'.includes(letter);
export const markers=landings.filter(({letter})=>docked(letter));
export const stair={x:20.20,top:30.28,z:-1.24,half:.92};
const split=(stair.x+stair.top)*.5;
function onStair(point){
  const entrance=serviceBay(point);
  if(entrance){
    const [u,d]=relative(entrance.pose,point);
    if(Math.abs(d-stair.z)<stair.half&&u>=stair.x&&u<=stair.top)return u;
  }
}
export function bayHeight(level,p){
  const u=onStair(p);
  if(u!==undefined)return (u-stair.x)/(stair.top-stair.x)*upperY;
  return level===bayUpper?upperY:0;
}
export function bayFloor(level,p){
  if(level!==ringLevel&&level!==bayUpper)return level;
  const u=onStair(p);
  return u===undefined?level:u<split?ringLevel:bayUpper;
}
export function shopLocation(level,p){
  if(level!==ringLevel&&level!==bayUpper)return;
  const bay=serviceBay(p);
  if(!bay)return;
  const {letter,pose}=bay;
  const [x,z]=relative(pose,p);
  const prefix='Bay '+letter+' · ';
  if(onStair(p)!==undefined)return prefix+'Service stairs';
  if(level===bayUpper)return prefix+(x>18.75?'Mezzanine':'Upper gallery');
  if(x>=18.75)return prefix+(z<=-7.75?'Shuttle position 1':z>=0?'Shuttle position 2':'Module shop');
  if(letter!=='A'&&docked(letter)){
    if(z>3.06&&z<11&&x> -6.96&&x< -5.36)return prefix+'Boarding bridge';
    if(Math.abs(z)<=3.2&&Math.abs(x)<=11.2)return prefix+
      (x>4.21?'Aft cabin':x> -4.15?'Runabout passage':'Cockpit');
  }
}
