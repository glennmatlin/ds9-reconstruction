// Neutral studio illumination. The bias limits self-shadow stippling.
export const bodyStudio={
  name:'neutral-body-09',
  exposure:.78,
  environment:.18,
  hemisphere:.19,
  directional:[
    [0xffffff,2.25,[-22,17,-8],true],
    [0xffffff,.24,[16,12,7],false],
    [0xffffff,.52,[3,8,23],false],
    [0xffffff,.25,[3,-16,-8],false]
  ],
  shadow:{size:2048,bias:-.0005,normalBias:.035,radius:1}
};

export const bodyGrazing={environment:.14,hemisphere:.12,fill:.05,key:3.1};

// The orbit light's frustum follows the current inspection extent. Scale
// the offset with metres per shadow texel, so a small close-up does not
// inherit the larger meter-scale offset needed to show the entire ship.
export function orbitShadow(diameter,depth){
  const scale=diameter/34;
  return {bias:bodyStudio.shadow.bias*scale*(64.9/depth),
    normalBias:bodyStudio.shadow.normalBias*scale};
}
