import {Vector3} from 'three';
import {oreSites} from './freight-plan.js';
import {checkDoor,terminals} from './pylon-layout.js';
import {deck,locate,relative} from './ring-layout.js';

export const oreRadius=.51, oreRim=.595;
export const oreLineEvidence={
  documented:'Printed pp. 53-54 show two conveyor chutes flanking the personnel transfer tunnel. The general elevation labels one ore tunnel and a separate lift shaft.',
  fitted:'Two independent enclosed ducts use the ore tunnel as a shared service zone. Their offsets, elbows, tube sizes and individual separator connections follow the installed structure.'
};

// [height above or below the equator, radial X]. The pallet beds occupy
// the old run behind the bay walls. Swing both jackets up to 11 m toward
// the outer edge before the first recess and ease back after the second.
const bladeCourse=[
  [463,360.50],[460,368.20],[452,386.58],[444,414.20],[440,420.43],
  [412,457.50],[375,493.20],[315,534.00],[250,563.56],
  [180,591.35],[100,618.02],[60,625.60],[40,628.80],[30,629.87]
];
const inboard=614.045,outboard=634.03;
const tapY=deck+8.02;

function rootCourse(tip,q,side){
  const upper=tip.sign>0,near=q===-tip.sign;
  const edge=side<0?inboard:outboard,turn=side<0?614.75:633.25;
  const n=-tip.sign, t=n*26.34;
  if(upper){
    const cross=near?[
      [621,24,-18.6],[616,20.7,-25.1],[614.05,17.1,-27.45]
    ]:[
      [629,22,14],[629,18.4,8],[629,18.4,-32.95],[634.03,17,-32.95]
    ];
    return [...cross,[edge,15.55,t],[edge,8.58,t],[turn-side*.16,tapY,t]];
  }
  const cross=near?[
    [620,-24,20.0],[614.045,-14,28.5],[614.045,-13.45,34.1]
  ]:[
    [627,-24,-15],[627,-14,-10],[627,-14,34.1],[631.25,-13.45,34.1]
  ];
  const rise=near?[[edge,15.6,34.1]]:[[631.25,15.6,34.1],[edge,17.65,34.1]];
  return [...cross,...rise,[edge,16.1,t],[edge,8.58,t],[turn-side*.16,tapY,t]];
}

const V=p=>new Vector3(...p);

export function rounded(points){
  const polyline=points.map(V), path=[polyline[0]];
  for(let i=1;i<polyline.length-1;i++){
    const p=polyline[i],a=polyline[i-1],b=polyline[i+1];
    const da=p.distanceTo(a),db=p.distanceTo(b);
    const trim=Math.min(3.6,da*.27,db*.27);
    const lo=p.clone().lerp(a,trim/da),hi=p.clone().lerp(b,trim/db);
    const bend=hi.clone().sub(p).normalize().dot(p.clone().sub(lo).normalize());
    if(bend>.9997){path.push(p);continue;}
    const steps=bend>.97?2:5;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      path.push(lo.clone().lerp(p,t).lerp(p.clone().lerp(hi,t),t));
    }
  }
  path.push(polyline.at(-1));
  return path.map(p=>p.toArray());
}

function line(tip,q){
  const s=tip.sign,worldY=tip.world.y+deck,side=q===-s?-1:1;
  const site=oreSites.find(area=>area.sign===-s&&
    Math.abs(Math.sin((area.spoke.angle-tip.axis.angle)/2))<1e-8);
  const [r]=relative(tip.axis,[tip.world.x,tip.world.z]);
  const mouth=[r-(checkDoor+1.30),worldY+1.10,q*3.953];
  const [wx,wz]=locate(site.pose,side*site.sign*8.71,23.94);
  const [u,t]=relative(tip.axis,[wx,wz]);
  const cast=[u,tapY,t];
  const anchor=[
    mouth,[mouth[0]+1.30,worldY+1.10,q*3.953],
    [334.35,worldY-1.28,q*4.55],[336.60,worldY-1.40,q*7.30],[343.25,worldY-1.55,q*12.0],
    [353.1,s*465.4,q*16.65],
    // The lower gondola still needs a separate bend at the crown.
    // Ease the lower pair inboard before the return on the cheek at Y-456.
    ...bladeCourse.map(([h,x])=>[s<0&&h===452?391.78:x,s*h,q*(
      s<0&&h===460?16.45:h<=452&&h>=315?16.40:16.65)]),
    ...rootCourse(tip,q,side),cast
  ];
  const axisPoints=rounded(anchor);
  const points=axisPoints.map(([u,y,t])=>{
    const [x,z]=locate(tip.axis,u,t);
    return [x,y,z];
  });
  const length=axisPoints.reduce((sum,p,i)=>i?sum+V(p).distanceTo(V(axisPoints[i-1])):sum,0);
  return {id:tip.name+' · '+(q<0?'Port':'Starboard')+' ore duct',tip,site,q,side,axisPoints,points,length,mouth,cast};
}

export const oreLines=terminals.flatMap(tip=>[-1,1].map(q=>line(tip,q)));
