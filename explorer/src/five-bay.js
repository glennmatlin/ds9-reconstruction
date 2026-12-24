// The Wardroom and five-window quarters used the same stage walls.
// Work in metres on the five straight chords seen in the plan. The
// pressure faces on each side of the station follow their own hull.
export const bayPitch=3.26,frontHalf=8.20;
export const bayCenters=[-2,-1,0,1,2].map(i=>i*bayPitch);
export const bayEdges=[-frontHalf,-1.5*bayPitch,-.5*bayPitch,.5*bayPitch,1.5*bayPitch,frontHalf];
const arc=x=>Math.sqrt(54**2-x*x)-Math.sqrt(54**2-(bayPitch/2)**2);
export function bayFront(x){
  const r=Math.abs(x);
  if(r<=bayPitch/2)return 29.45;
  const lo=r<bayPitch*1.5?bayPitch/2:bayPitch*1.5;
  const hi=r<bayPitch*1.5?bayPitch*1.5:frontHalf;
  return 29.45+arc(lo)+(arc(hi)-arc(lo))*(r-lo)/(hi-lo);
}
