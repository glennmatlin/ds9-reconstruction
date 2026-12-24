import {batch,box,group} from './parts.js';
import {deck} from './ring-layout.js';
import {ventralSites} from './ventral-plan.js';

// Pair the inner pressure doors with a second leaf on the vacuum side.
// A continuous trunk bridges the sloped skin and the bottom of the well.
export function ventralHull(m){
  const root=group('Pod transfer trunks');
  for(const {pose,id} of ventralSites){
    const port=group(id);
    port.position.set(pose.x,deck,pose.z);
    port.rotation.y=pose.angle;
    root.add(port);
    const mid=14.90;
    const rim=(inside,half,y0,y1,r,material)=>{
      const w=inside+r/2,h=(y0+y1)/2;
      for(const s of [-1,1]){
        box(port,material,s*w,h,mid,r,y1-y0,2*half+2*r);
        box(port,material,0,h,mid+s*(half+r/2),2*inside,y1-y0,r);
      }
    };
    rim(6.89,10.84,-30.49,-18.70,.52,m.dark);
    rim(6.65,10.6,-30.62,-27.56,.25,m.bronze);
    rim(6.76,10.71,-30.80,-30.53,.86,m.light);
    rim(7.39,11.34,-30.51,-29.81,.45,m.hull);
    // The closed leaves meet at the central bridge, behind the interior
    // face and outside the clear transfer envelope.
    box(port,m.seam,0,-27.94,mid,13.30,.24,21.20);
    for(const s of [-1,1]){
      box(port,m.dark,s*3.33,-28.155,mid,6.37,.19,20.90);
      box(port,m.bronze,s*3.35,-28.34,mid,5.81,.19,20.41);
      box(port,m.hull,s*3.35,-28.51,mid,5.45,.17,19.99);
      box(port,m.dark,s*.56,-28.65,mid,.20,.26,20.32);
      for(const step of [-2,-1,0,1,2]){
        const z=mid+step*4.05;
        box(port,m.dark,s*3.48,-28.626,z,5.52,.18,.44);
        box(port,m.light,s*3.48,-28.781,z,4.71,.13,.22);
        box(port,m.bronze,s*6.51,-29.45,z,.28,2.12,.86);
        box(port,m.dark,s*7.18,-30.66,z,.62,.58,1.31);
      }
    }
  }
  return batch(root);
}
