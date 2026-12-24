import {rad} from './parts.js';
import {frame} from './transport.js';
import {locate,relative} from './ring-layout.js';
import {mallLocal,mallPoint} from './promenade-plan.js';

// The six otherwise blind bays keep the miniature fit's five-pane rhythm.
// Only the Level 6 use is documented (manual p. 112). The paired approaches
// clear the upper offices, goods lifts, sector gates and earlier bridges.
export const panePitch=.087;
export const tangent=Math.tan(panePitch/2);
export const bayHalf=d=>(frame.radius+d)*tangent;
export const passageHalf=1.19,bridgeDeck=3.50,bridgeHead=6.17;
export const innerSill=85.4-frame.radius;
const crossings=[
  [36,[-1,1]], [108,[-2,2]], [144,[0,2]],
  [216,[0,2]], [252,[-2,0]], [324,[0,2]],
];
export const fanGalleries=crossings.map(([bearing,entries])=>{
  const sector=(1+bearing/36)%10;
  const name='Ring gallery '+(bearing/36+1);
  const bays=[-2,-1,0,1,2].map(index=>{
    const heading=bearing+index*panePitch/rad;
    const [x,z]=mallPoint(heading,frame.radius);
    const pose={x,y:0,z,angle:-heading*rad};
    const point=(u,d)=>locate(pose,u,d);
    const path=[83,85.4,97,104,109.4,112,114.40].map(r=>point(0,r-frame.radius));
    const entry=entries.includes(index);
    return {index,slot:index+2,sector,name,bearing:heading,pose,point,path,entry,
      end:point(0,4.10),center:path.at(-1),target:point(0,10)};
  });
  return {bearing,name,sector,bays,doors:bays.filter(b=>b.entry)};
});
export const galleryBays=fanGalleries.flatMap(g=>g.bays);
export const galleryDoors=fanGalleries.flatMap(g=>g.doors);
export const galleryEntries=galleryDoors.map(({pose})=>{
  const [x,z]=locate(pose,0,innerSill);
  return {pose:{x,z,angle:pose.angle},side:1,half:passageHalf};
});

export function galleryName(point){
  const [bearing,r]=mallLocal(point);
  if(r<85.34||r>119)return;
  for(const gallery of fanGalleries)if(Math.abs(bearing-gallery.bearing)<12.5){
    for(const {pose,entry,name} of gallery.bays){
      const [x,d]=relative(pose,point);
      if(d>=0&&Math.abs(x)<=bayHalf(d)+.01)return name;
      if(entry&&d>=innerSill-.04&&Math.abs(x)<=passageHalf+.02)return name+' bridge';
    }
  }
}
