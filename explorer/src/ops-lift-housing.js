import {group,slab} from './parts.js';
import {opsSill} from './ops-fit.js';
import {ops} from './ops-layout.js';

const thickness=.095,ceiling=5.48;

// The Stage 4 perimeter wraps around each cabin oval. These points are
// outward distance from the sill and offset along the opening. The two
// forward cheeks flare to clear the blades when they park beside the door.
// The rear shoulders sit just outside the vertical car clearance box.
const liner=[
  [-.03,-1.825],[.28,-1.825],[.46,-1.615],[1.55,-1.615],
  [1.86,-1.585],[2.015,-1.515],[2.180,-1.405],[2.204,-1.11],
  [2.214,-.77],[2.22,-.38],[2.23,0],[2.225,.41],[2.218,.77],
  [2.204,1.15],[2.180,1.405],[2.045,1.57],[1.91,1.715],
  [1.68,1.82],[1.37,1.83],[-.03,1.83],
];

function normal([x,z],[u,v]){
  const length=Math.hypot(u-x,v-z);
  return [(v-z)/length,(x-u)/length];
}

const outside=liner.map(([x,z],i)=>{
  const first=Math.max(0,i-1),last=Math.min(liner.length-2,i);
  const a=normal(liner[first],liner[first+1]),b=normal(liner[last],liner[last+1]);
  const offset=thickness/(1+a[0]*b[0]+a[1]*b[1]);
  return [x+offset*(a[0]+b[0]),z+offset*(a[1]+b[1])];
});

export function opsLiftHousings(room,m,wall){
  for(const side of [-1,1]){
    const shell=group(side<0?'West Ops lift housing':'East Ops lift housing');
    const at=([x,z])=>[side*(opsSill+x),ops.liftZ+z];
    const returnWall=[...outside,...liner.toReversed()].map(at);
    slab(shell,m.wall,returnWall,(ops.wing+ceiling)/2,ceiling-ops.wing).name='Curved shaft liner';
    slab(shell,m.charcoal,returnWall,ops.wing-.10,.20).name='Open shaft footing';
    slab(shell,m.charcoal,outside.map(at),ceiling+.09,.18).name='Housing roof';
    room.add(shell);
    const edges=liner.map(([x,z],i)=>at([(x+outside[i][0])/2,(z+outside[i][1])/2]));
    for(let i=1;i<edges.length;i++)wall(...edges[i-1],...edges[i],thickness/2);
  }
}
