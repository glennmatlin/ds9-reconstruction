import {stairApproach} from './spiral-plan.js';
import {galleryHeight} from './transport.js';

export const barHeight=3.60;
export const center=[.60,-18.06],suiteFace=center[1]+4.2;
export const opening=-3.665,halfGap=.935;
export const join=-10.70;
export const foot=-6.36;
export const rampX=-9.31;
// Walk around the measured gallery jamb before turning up the ramp.
export const upperPath=[[-7.28,-1.79],[-7.82,-2.92],[-8.63,-3.79],[-9.48,-4.35],
  [-9.62,-4.985],[-9.31,-5.735],
  [rampX,-7.22],[rampX,-10.32],[-9.02,-11.88],[-7.81,-12.26],
  [opening,-12.26]];
export const barPass=[[opening,-11.51],[opening,-9.90]];
export const suitePass=[[-1.62,-12.26],[.6,-12.48],[.6,suiteFace],[.6,-16.13],[.6,-18.63]];
export const spiralApproach=stairApproach(1);
export function upperHeight([x,z]){
  if(x> -7.75)return z< -8?barHeight:galleryHeight;
  const u=Math.max(0,Math.min(1,(z-foot)/(join-foot)));
  return galleryHeight+u*(barHeight-galleryHeight);
}
export function arcadeLocation([x,z]){
  if(z<suiteFace)return 'Holosuite';
  if(z<join)return 'Holosuite arcade';
  if(x< -7.75&&z< -6.20)return 'Gallery ramp';
  return z< -8?'Quark’s balcony':'Upper gallery';
}
