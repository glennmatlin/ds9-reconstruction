
// Counter returns preserve both routes from the spiral stairs to the service island.
export const barRail=[
  [-2.92612918395574,-8.586080924855493],
  [-2.92612918395574,-6.729091329479769],
  [-1.2372224066390043,-5.06179421965318],
  [1.158668603042877,-5.06179421965318],
  [2.8475753803596127,-6.729091329479769],
  [2.8475753803596127,-8.586080924855493]
];
export const serviceShell=[
  [-1.0604763485477178,-9.624397687861272],
  [-1.256860857538036,-9.105239306358383],
  [-1.256860857538036,-7.70750520231214],
  [-0.5498766251728907,-6.948735260115607],
  [0.39276901798063624,-6.948735260115607],
  [1.1783070539419087,-7.82731098265896],
  [1.1783070539419087,-9.105239306358383],
  [0.8640918395573998,-9.624397687861272]
];
export const serviceNose=[-0.07855380359612725,-6.948735260115607];
export const servingFace=[-0.07855380359612725,-7.188346820809249];
export const servingWing=[-0.039276901798063625,-8.066922543352602];
export const railHalf=.155;
export const lipY=1.056;

// A constant normal offset keeps the five straight faces joined at mitres.
export function offsetLine(path,distance){
  const normal=([x,z],[u,v])=>{
    const k=1/Math.hypot(u-x,v-z);
    return [(z-v)*k,(u-x)*k];
  };
  return path.map(([x,z],i)=>{
    const a=normal(path[Math.max(i-1,0)],path[Math.max(i,1)]);
    const b=normal(path[Math.min(i,path.length-2)],path[Math.min(i+1,path.length-1)]);
    const d=distance/(1+a[0]*b[0]+a[1]*b[1]);
    return [x+(a[0]+b[0])*d,z+(a[1]+b[1])*d];
  });
}

export function railStrip(outward,inward){
  return [...offsetLine(barRail,outward),...offsetLine(barRail,inward).reverse()];
}

// A visitor can get to the working side through either end of the public
// counter. The two back passages meet between the island and the low rail.
export const staffPath=[
  [-3.98,-6.81],[-3.75,-8.67],[-3.41,-9.20],[-2.02,-9.20],
  [-1.97,-7.48],[-1.38,-6.61],[-.72,-6.12],[-.045,-6.12],
  [.68,-6.12],[1.32,-6.61],[1.93,-7.48],[1.94,-9.20],
  [3.36,-9.20],[3.72,-8.67],[3.98,-6.81]
];
