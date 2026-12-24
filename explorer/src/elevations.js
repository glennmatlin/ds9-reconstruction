// Nominal decks share a datum in the component drawings. Publish them in
// one station frame, with the Docking Ring axis at zero. The two oblique
// views bracket the Habitat rise. The antenna and exhaust fix the Core.
export const elevation=Object.freeze({docking:0,core:20.5,habitat:35});
export const innerGrade=[[121,elevation.core],[214,elevation.habitat]];
export const outerGrade=[[293,elevation.habitat],[544,elevation.docking]];
export const hullGrade=[...innerGrade,...outerGrade];

// A passenger can turn across a level sill into any store. Keep the
// cabins and pressure skin on the continuous grade below and around it.
export const storeStations=Array.from({length:18},(_,i)=>303+i*13.8);
const sill=2.19;
export const walkGrade=[...innerGrade,outerGrade[0],...storeStations.flatMap(u=>{
  const y=heightAt(outerGrade,u);
  return [[u-sill,y],[u+sill,y]];
}),outerGrade[1]];

export function heightAt(points,u){
  if(u<=points[0][0])return points[0][1];
  for(let i=1;i<points.length;i++){
    const [right,hi]=points[i];
    if(u<=right){
      const [left,lo]=points[i-1];
      return lo+(hi-lo)*(u-left)/(right-left);
    }
  }
  return points.at(-1)[1];
}

const sin60=Math.sqrt(3)/2;
// Project on the centerline of the nearest of the three major arms.
// Use the unsigned coordinate to include the three shorter links.
export function axial(x,z){
  return Math.max(Math.abs(x),.5*Math.abs(x)+sin60*Math.abs(z));
}

export function armHeight(x,z,profile=hullGrade){
  const r=Math.hypot(x,z);
  if(r<121)return elevation.core;
  if(r>=630)return elevation.docking;
  if(r>=236&&r<293)return elevation.habitat;
  return heightAt(profile,axial(x,z));
}
