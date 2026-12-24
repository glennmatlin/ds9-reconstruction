import {rad} from './parts.js';
import {deck} from './ring-layout.js';
import {branches,edgeOffset,throat,trunkAxes,trunkDatum,trunkEnd,trunkHalf,trunkHeight,trunks} from './trunk-plan.js';

// Allow the lining outside the clear opening and a small fitting seam.
const half=trunkHalf+.15, bottom=.15, top=trunkHeight+.15, overlap=.025;
const around=y=>[y-bottom,y+top];
// The first root hood noses into the main crossover near R549.
const bladeStart=540;

function ring(area,box){
  const span=rad/2;
  const rlo=(area.r-half)*Math.cos(span)-overlap;
  const rhi=area.r+half+overlap;
  const t=rhi*Math.sin(span)+overlap;
  return Array.from({length:360},(_,i)=>box(i+.5,rlo,rhi,around(area.loopY),-t,t));
}

export function trunkHullCuts(envelope){
  const box=(theta,a,b,y,t0=-half,t1=half)=>[theta,
    envelope([a,b,...y,t0,t1],{x:0,y:-deck,z:0,angle:theta*rad})];
  const loops=trunks.flatMap(area=>ring(area,box));
  const habitat=[],bridges=[],docking=[],pylons=[];
  for(const area of trunks){
    const feeds=area.feeds.map(({theta})=>box(theta,area.r-overlap,trunkEnd+overlap,around(area.loopY)));
    bridges.push(...feeds);
    docking.push(...feeds);
    for(const theta of trunkAxes){
      // Only the strip covered by the principal crossover intersects the
      // Habitat pressure skin. Leave the entire circumference beside it.
      habitat.push(box(theta,287,292,around(area.y)));
      const stations=area.y===area.loopY?[throat,area.r]:[throat,318,348,area.r];
      for(let i=1;i<stations.length;i++){
        const a=stations[i-1],b=stations[i];
        const ya=trunkDatum(area,a),yb=trunkDatum(area,b);
        bridges.push(box(theta,a-overlap,b+overlap,[ya-bottom,yb+top]));
      }
      // The docking ring's R630 inner face is buried inside the crossover
      // here. All other R630 faces stay intact, including behind the feeds.
      docking.push(box(theta,626,area.r+overlap,around(area.loopY)));
      pylons.push(box(theta,bladeStart,area.r+overlap,around(area.loopY)));
      if(!area.feeds.length)continue;
      for(const at of branches){
        const branch=box(theta,at-half,at+half,around(area.loopY),-edgeOffset-half,edgeOffset+half);
        bridges.push(branch);
        if(at+half>bladeStart)pylons.push(branch);
      }
      for(const side of [-edgeOffset,edgeOffset]){
        const bypass=(start)=>box(theta,start,branches.at(-1)+half,around(area.loopY),side-half,side+half);
        bridges.push(bypass(branches[0]-half));
        pylons.push(bypass(bladeStart));
      }
    }
  }
  return {habitat,bridges:[...bridges,...loops],docking:[...docking,...loops],pylons:[...pylons,...docking,...loops]};
}
