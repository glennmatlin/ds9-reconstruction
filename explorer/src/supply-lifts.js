import {group} from './parts.js';
import {atRing,locate} from './ring-layout.js';
import {frame} from './transport.js';
import {liftRecess,shaft,verticalLine} from './stack-lift.js';
import {transitCar} from './express.js';

export const supplyFloors=[
  {level:0,number:7,y:frame.deck},
  {level:31,number:8,y:36.18},
  {level:32,number:9,y:31.82},
  {level:33,number:10,y:21.98},
  {level:34,number:11,y:10.56}
];

const faceRadius=80.6-liftRecess;
const stage={x:0,z:-frame.radius,angle:-frame.angle};

export const supplyLines=[90,210,330].map((theta,i)=>{
  const title='Supply lift '+(i+1);
  const line=verticalLine(theta,23+i,title,title.toUpperCase(),
    atRing(theta,faceRadius),supplyFloors);
  const [upper]=line.stops;
  // Only the visitor enters Level 7 in Stage 17 coordinates. The shaft,
  // car and fixed landing use the world station frame on every level.
  const [x,z]=locate(stage,upper.world.x,upper.world.z);
  Object.assign(upper,{x,z,angle:upper.world.angle+stage.angle});
  return line;
});

export function supplyLifts(networkRoot,m,walls){
  const root=group('Supply lift shafts and landings');
  networkRoot.add(root);
  return supplyLines.map(line=>{
    root.add(shaft(m,line,supplyFloors));
    return transitCar(root,m,line,s=>walls[s.level]);
  });
}
