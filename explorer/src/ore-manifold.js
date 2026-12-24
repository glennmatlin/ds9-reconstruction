import {CylinderGeometry,Vector3} from 'three';
import {bladeFloors,bladePoint} from './blade-plan.js';
import {oreLines,rounded} from './ore-line-plan.js';
import {oreJacket} from './ore-lines.js';
import {batch,group,put} from './parts.js';
import {processorSplice} from './processor-plan.js';
import {deck} from './ring-layout.js';
import {sortingCollars} from './sorting-plan.js';

export const feedRadius=.24,feedRim=.27;
const v=p=>new Vector3(...p);

// Intersect the installed (already rounded) trunk, including the difference
// between the two blades at the same absolute height.
function pickUp(area,side,y){
  const line=oreLines.find(l=>l.tip===area.tip&&l.q===side);
  const p=line.axisPoints;
  const i=p.findIndex(a=>area.tip.sign*(a[1]-y)<0);
  const a=p[i-1],b=p[i];
  return v(a).lerp(v(b),(y-a[1])/(b[1]-a[1])).toArray();
}

function branch(area,kind,{side,u,y}){
  const origin=pickUp(area,side,y);
  const end=kind==='manual'?side*15.00:1.35+side*2.30;
  const axisPoints=rounded([origin,[u,y,origin[2]],[u,y,end]]);
  const points=axisPoints.map(([u,h,t])=>{
    const [x,z]=bladePoint(area,u,t);
    return [x,h,z];
  });
  const length=points.reduce((sum,p,i)=>i?sum+v(p).distanceTo(v(points[i-1])):sum,0);
  return {area,kind,side,axisPoints,points,length,tip:area.tip,id:area.id+' feed '+side};
}

export const oreManifolds=bladeFloors.flatMap(area=>{
  const tap=processorSplice(area);
  if(tap)return [-1,1].map(side=>branch(area,'automated',{...tap,side}));
  return sortingCollars(area).map(p=>branch(area,'manual',p));
});

const up=new Vector3(0,1,0);
const ferrule=new CylinderGeometry(feedRim,feedRim,.112,12,1,true);

export function buildManifolds(network,m){
  const g=group('Ore branch connections');
  for(const line of oreManifolds){
    const path=line.points.map(([x,y,z])=>new Vector3(x,y-deck,z));
    oreJacket(g,m.metal,path,feedRadius);
    const band=(a,b,d)=>{
      const dir=b.clone().sub(a).normalize();
      const ring=put(g,ferrule,m.bronze,...a.clone().addScaledVector(dir,d));
      ring.quaternion.setFromUnitVectors(up,dir);
    };
    band(path[0],path[1],.80);
    band(path.at(-1),path.at(-2),.18);
  }
  const fitted=batch(g);
  network.root.add(fitted);
  return fitted;
}
