import {radius,half,atRing} from './ring-layout.js';
import {supportNames} from './support-rooms.js';

// The manual identifies the six auxiliary facilities, but no floor numbers.
// Keep the decks and rotations here separate from each fitted room shell.
export function supportSite(area,theta,r,index){
  const pose=atRing(theta,r-half);
  pose.angle+=Math.PI;
  return {level:area.level,number:area.number,y:area.y,id:supportNames[index],index,theta,pose};
}
// Leave each 9.50 m lab on the straight length before the launch bypass.
export const beltClinic=area=>area.number>=12&&area.number<=14?
  [supportSite(area,77.5+120*(area.number-12),radius,area.number-9)]:[];
export function aidSites(area,r,phase,prefix){
  return Array.from({length:3},(_,i)=>{
    const theta=phase+i*120;
    const id=prefix+' aid '+area.number+'-'+(i+1);
    return {level:area.level,number:area.number,y:area.y,theta,id,pose:atRing(theta,r-half+.125)};
  });
}
export const beltAid=area=>aidSites(area,radius,49,'Habitat');
export function clinicCuts(sites,aid){
  return [...sites.map(({theta})=>({theta,side:-1,half:1.575})),
    ...aid.map(({theta})=>({theta,side:-1,half:1.82,solid:true}))];
}
