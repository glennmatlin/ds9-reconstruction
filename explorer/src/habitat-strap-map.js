// Central division and transverse ribs measured on the hero miniature's
// gold and bronze Habitat straps. One texture repeats along the strap itself.
export const width=128,height=64,pitch=1.65;
export const neutralU=4.5/width,activeU=16.5/width,activeSpan=95/width;
export const reliefDepth=.10;
const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(a,b,x){
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}

export function strapMap(){
  const tone=new Uint8Array(width*height).fill(255);
  const heightField=new Uint8Array(width*height).fill(128);
  for(let j=0;j<height;j++){
    const d=Math.abs((j+.5)/height-.5)*pitch;
    const rib=1-smooth(.038,.175,d);
    const shoulder=Math.max(0,1-smooth(.175,.275,d)-rib);
    for(let i=16;i<=111;i++){
      const u=(i-16)/95;
      const edge=smooth(.014,.065,Math.min(u,1-u));
      const joint=1-smooth(.009,.024,Math.abs(u-.5));
      const face=edge*(1-joint),offset=j*width+i;
      tone[offset]=Math.round(255*(1-.28*face*shoulder-.32*edge*joint));
      heightField[offset]=Math.round(128+78*face*rib-20*face*shoulder-47*edge*joint);
    }
  }
  return {width,height,tone,heightField};
}
