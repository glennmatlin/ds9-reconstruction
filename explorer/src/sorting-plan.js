import {bladeLocal,bladePoint} from './blade-plan.js';

export const sortingExtent={depth:23.40,half:15.55,roof:4.22,opening:2.40};
export const sortingEntry=-10.05;
const collar={x:-12.45,y:3.17,insideRadius:.29};
export const sortingTypes={
  2:'Manual ore sorting',
  3:'Separator inspection',
  4:'Grading and discharge',
};
const onDeck=area=>!!sortingTypes[area?.n];
export const sortingSeam=area=>area.crew.station-12.20;
export const sortingPoint=(area,x,z)=>bladePoint(area,sortingSeam(area)+x,z);

export function sortingCollars(area){
  if(!onDeck(area))return [];
  const {x,y,insideRadius}=collar,u=sortingSeam(area)+x;
  return [-1,1].map(side=>{
    const t=side*sortingExtent.half;
    return {side,x,u,t,height:y,y:area.y+y,point:sortingPoint(area,x,t),insideRadius};
  });
}

export function atSorting(area,point){
  if(!onDeck(area))return;
  const [u,t]=bladeLocal(area,point),x=u-sortingSeam(area);
  if(x<.04&&x> -sortingExtent.depth&&Math.abs(t)<sortingExtent.half)return sortingTypes[area.n];
}

export function sortingPlan(area){
  if(!onDeck(area))return;
  const point=([x,z])=>sortingPoint(area,x,z);
  const path=[
    [0,sortingEntry],[-3.0,sortingEntry],[-8.30,-9.55],[-14.58,-9.55],[-18.4,-9.55],
    [-21.68,-9.55],[-21.68,-2.8],[-21.68,7.75],[-19.54,10.25],
    [-14.58,10.25],[-8.30,10.25],[-2.65,10.05],[-2.65,7.50],
    [-2.65,-4.70],[-2.65,sortingEntry],[0,sortingEntry],
  ];
  const scenes={
    2:[['Sorting table and screens',[-8.30,-9.55],[-10.60,-3.04],.04],
      ['Sorting deck discharge',[-21.68,-2.80],[-11.22,-2.35],.014],
      ['Grade sample benches',[-14.58,10.25],[-14.56,13.78],-.13]],
    3:[['Stationary separator',[-8.30,-9.55],[-8.62,-.08],.08],
      ['Separator inspection gangway',[-21.68,-2.80],[-16.16,.80],.10],
      ['Feeder flange and instruments',[-14.58,10.25],[-12.45,5.30],.19]],
    4:[['Ore grading banks',[-8.30,-9.55],[-8.45,-2.13],.08],
      ['Discharge housings',[-21.68,-2.80],[-17.52,-2.20],-.04],
      ['Chute controls',[-14.58,10.25],[-15.6,13.63],-.12]],
  };
  const name=sortingTypes[area.n];
  return {name,center:point([-8.30,-9.55]),path:path.map(point),views:scenes[area.n].map(
    ([name,eye,target,pitch])=>({name,point:point(eye),target:point(target),pitch}))};
}
