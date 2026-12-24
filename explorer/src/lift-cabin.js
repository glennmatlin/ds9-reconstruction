import {CylinderGeometry} from 'three';
import {batch,box,group,put,slab} from './parts.js';

// The Stage 17 ovals give the cross-car width and the straight entry.
// Keep the 1.13 m axis-to-sill offset used by the two Stage 4 landings.
// The longer rear arc accommodates that offset and the control panel.
export const carAxis=-1.13;
const side=[
  [1.104,-.297],[1.206,-.41],[1.286,-.677],[1.319,-.952],
  [1.302,-1.247],[1.232,-1.494],[1.094,-1.723],
  [.890,-1.889],[.632,-1.987],[.327,-2.041]
];
const mirror=([x,z])=>[-x,z];
export const cabinWall=[...side,...side.toReversed().map(mirror)];
const outer=cabinWall.map(([x,z])=>[x*1.052,Math.min(-.236,carAxis+1.071*(z-carAxis))]);
// Carry the deck and canopy beyond both door guides at the front corners.
const pocket=[[1.364,-.128],[1.364,-.362]];
export const cabinFloor=[...pocket,...outer.slice(1,-1),...pocket.toReversed().map(mirror)];

export function cabinShell(cab,m){
  // The floor object's origin is also the station fit datum in the Ops plan.
  const floor=slab(cab,m.charcoal,cabinFloor.map(([x,z])=>[x,z-carAxis]),-.06,.12);
  floor.position.z=carAxis;
  floor.name='Turbolift platform';
  const shell=group('Faceted car lining');
  const skin=[...cabinWall,...outer.toReversed()];
  slab(shell,m.charcoal,skin,1.372,2.76);
  slab(shell,m.metal,cabinFloor,2.81,.15);
  const overhead=(mat,w,d,y,h)=>{
    const drum=put(shell,new CylinderGeometry(1,1,h,48),mat,0,y,carAxis);
    drum.scale.set(w,1,d);
  };
  overhead(m.bronze,1.074,.731,2.726,.054);
  overhead(m.charcoal,1.012,.682,2.699,.029);
  overhead(m.luminous,.943,.631,2.689,.02);
  for(let j=1;j<cabinWall.length;j++){
    const [x,z]=cabinWall[j-1],[u,d]=cabinWall[j];
    const span=Math.hypot(u-x,d-z),angle=Math.atan2(z-d,u-x);
    const face=group('Cabin facet');
    face.position.set((x+u)/2,0,(z+d)/2);
    face.rotation.y=angle;
    shell.add(face);
    // The right-hand chain runs from the doorway around the back. The light
    // and rail sit on each facet's negative Z side, inside the cabin.
    box(face,m.wall,0,1.373,-.006,span-.011,2.49,.023);
    for(const y of [.083,2.639])box(face,m.bronze,0,y,-.023,span+.025,.149,.055);
    box(face,m.metal,0,.445,-.031,span+.011,.314,.035);
    if(j===side.length)continue;
    box(face,m.bronze,span/2,1.362,-.017,.034,2.47,.052);
    box(face,m.luminous,0,2.395,-.032,span-.029,.048,.031);
    if(j<2||j>cabinWall.length-2)continue;
    box(face,m.charcoal,0,.95,-.063,.044,.115,.123);
    box(face,m.brass,0,1.008,-.121,span-.008,.048,.055);
  }
  box(shell,m.metal,0,1.689,-2.022,.592,.866,.05);
  cab.add(batch(shell));
}
