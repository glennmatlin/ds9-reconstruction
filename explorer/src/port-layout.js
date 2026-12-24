const toRadians=Math.PI/180;

// Dorsal and ventral plan registrations put the recessed face close to
// R675. Keep two full 7.94 m modules and a common unscaled 19.55 m lock.
// The lock bulkhead ends .67 m outside its leaf. Allow .05 m for the
// closed backing and 3.30 m of clear sleeve to the visible lip.
const sockets=[30,60,90,150,180,210,270,300,330];
export const secondarySill=640.40;
export const secondaryHalfWidth=2.40;
export const secondaryReferenceRun=2*7.94;
export const secondaryLockSetback=19.55;
export const secondarySeal=secondarySill+secondaryReferenceRun+secondaryLockSetback;
export const socketBacking=secondarySeal+.72;
export const socketFront=socketBacking+3.30;
export const padBranchHalfWidth=1.95;

export function padBranch(){
  return secondarySill+11.92;
}
export const secondaryPorts=sockets.map(bearing=>{
  const theta=(360-bearing)%360;
  return {
    theta,angle:theta*toRadians,x:0,y:0,z:0,end:secondarySeal,
    label:'Auxiliary berth · '+String(bearing).padStart(3,'0')+'°',
  };
});
