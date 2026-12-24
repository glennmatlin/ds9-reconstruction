// Local metres on the XZ deck plane.
export const opsLiftZ=-.87;

// Snap paired car centres to a 5 cm threshold grid. The threshold lies 1.13 m
// inboard of each car's floor centre, clear of its sliding doors.
export const opsSill=4.95;
// A continuous clear shaft from the cross-core run up through Levels 4, 3 and 2.
// The face of each moving car passes outboard of the fixed sill.
export const opsShafts=[[-9.50,-opsSill],[opsSill,9.50]].map(([a,b])=>[a,-3.12,b,1.32]);
export const opsWall=[[2.15,-4.92],[3.90,-4.36],[opsSill,-3.18],[opsSill,-2.81],
  [opsSill,1.07],[7.4,1.55],[7.5,3.32],[6.22,5.45],[4.58,5.27],[3.07,6.36],[.68,6.36]];
export const pitEdge=[[2.65,0],[2.61,.49],[2.49,.99],[2.32,1.43],[2.10,1.84],[1.83,2.24],
  [1.52,2.59],[1.12,2.91],[.68,3.14]];
export const opsFlights=[[pitEdge.at(-1)[1],4.34,0,.60],[5.16,opsWall.at(-1)[1],.60,1.32]];
export const opsHalf=opsWall.at(-1)[0];

export function pitRadius(z){
  if(z<=0)return pitEdge[0][0];
  for(let i=1;i<pitEdge.length;i++){
    const [x1,z1]=pitEdge[i-1],[x2,z2]=pitEdge[i];
    if(z<=z2)return x1+(x2-x1)*(z-z1)/(z2-z1);
  }
  return opsHalf;
}
