// Original authored sections for the Habitat straps.
// The active lanes share one linear, repeating map. Neutral pixels are exact.
export const width=512,height=128,pitch=1.65,capPitch=1.85,reliefDepth=.24;
export const neutralU=4.5/width;
export const lanes=Object.freeze({
  wall:{start:56,end:163},cap:{start:184,end:291},
  knee:{start:312,end:390}
});
export function laneU(name,fraction){
  const {start,end}=lanes[name];
  return (start+.5+(end-start)*Math.min(1,Math.max(0,fraction)))/width;
}
const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(a,b,x){
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
export function exteriorRibMap(){
  const tone=new Uint8Array(width*height).fill(255),heightField=new Uint8Array(width*height).fill(128);
  for(let j=0;j<height;j++){
    const t=(j+.5)/height;
    for(const [name,{start,end}] of Object.entries(lanes)){
      for(let i=start;i<=end;i++){
        const u=(i-start)/(end-start);
        const edge=smooth(.008,.047,Math.min(u,1-u));
        const margin=(1-smooth(.012,.036,Math.min(u,1-u)))*edge;
        const center=(1-smooth(.012,.029,Math.abs(u-.5)))*edge;
        let pigment,depth;
        const groove=1-smooth(.038,.145,Math.min(t,1-t));
        const shoulder=1-smooth(.145,.235,Math.min(t,1-t));
        const folded=name==='knee'?0:1;
        const amount=name==='cap'?.47:.61;
        pigment=1-edge*(amount*groove*folded+.09*shoulder*folded)-.50*center-.27*margin;
        depth=128+edge*40*folded-106*edge*groove*folded-58*center-35*margin;
        const at=j*width+i;
        tone[at]=Math.round(255*clamp(pigment));
        heightField[at]=Math.round(Math.max(0,Math.min(255,depth)));
      }
    }
  }
  return {width,height,tone,heightField};
}
