import {MathUtils} from 'three';
import {opsAccessDepth} from './ops-access-plan.js';
import {opsWall,opsLiftZ,opsSill,opsHalf,opsFlights,pitRadius} from './ops-fit.js';

// The Stage 4 plan fixes the horizontal geometry. Rises and the station
// elevation are fitted to the surrounding floor stack.
export const ops={base:105.6,wing:opsFlights[0][3],office:opsFlights[1][3],liftX:-opsSill,liftZ:opsLiftZ};
const ramp=t=>MathUtils.clamp(t,0,1);

export function opsHeight([x,z]){
  if(opsAccessDepth([x,z])>=0)return ops.wing;
  const r=Math.abs(x);
  const [outer,low]=opsWall[8],[inner,high]=opsWall[9];
  if(z>=high||(r>inner&&r<=outer&&z>high+(low-high)*(r-inner)/(outer-inner))||
      (r>outer&&z>low+(r-outer)*(opsWall[7][1]-low)/(opsWall[7][0]-outer)))return ops.office;
  if(r<opsHalf){
    for(let i=opsFlights.length-1;i>=0;i--){
      const [a,b,from,to]=opsFlights[i];
      if(z>=a)return from+(to-from)*ramp((z-a)/(b-a));
    }
  }
  if(z>=opsFlights[0][0])return ops.wing;
  if(z>=-1.74&&z<=0)return ops.wing*ramp((r-2.65)/1.2);
  return r>pitRadius(z)?ops.wing:0;
}
export function opsName([x,z]){
  const y=opsHeight([x,z]);
  if(y===ops.office)return 'Commander’s office';
  if(z>=opsFlights[1][0]&&Math.abs(x)<opsHalf)return 'Office stairs';
  return y<ops.wing?'Ops pit':'Ops';
}
