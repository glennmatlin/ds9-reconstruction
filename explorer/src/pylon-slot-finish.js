// The compact pressure face carries the native 1.20 m dark slot as pigment
// and 10 mm of shallow relief, so an almost coincident sheet cannot flicker.
function apply(stock,seam){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  material.userData.pylonSlotFinish=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    shader.uniforms.pylonSlotRecess={value:seam};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 pylonSlotPoint;
        varying float pylonSlotOutward;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        pylonSlotPoint=position;
        pylonSlotOutward=normal.x;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 pylonSlotPoint;
        varying float pylonSlotOutward;
        uniform vec3 pylonSlotRecess;
        vec3 pylonSlotPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float pylonSlotH=abs(pylonSlotPoint.y);
        float pylonSlotGate=smoothstep(674.0,676.0,pylonSlotPoint.x+.225*pylonSlotH+.232*max(pylonSlotH-135.0,0.0));
        float pylonSlotMask=step(46.5,pylonSlotH)*step(pylonSlotH,146.1)
          *(1.0-smoothstep(.58,.60,abs(pylonSlotPoint.z)))*step(.50,pylonSlotOutward)*pylonSlotGate;
        diffuseColor.rgb=mix(diffuseColor.rgb,pylonSlotRecess,pylonSlotMask);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float pylonSlotDepth=-.01*pylonSlotMask;
        vec2 pylonSlotGradient=vec2(dFdx(pylonSlotDepth),dFdy(pylonSlotDepth));
        if(pylonSlotMask>.0)normal=pylonSlotPerturb(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,pylonSlotGradient,faceDirection);`);
  };
  material.customProgramCacheKey=()=>key+' / measured pylon slot finish';
  return material;
}

export function finishPylonSlot(pylons,palette){
  const variants=new Map();
  for(const axis of pylons.children){
    const mesh=axis.children.find(o=>o.material.name==='Titanium');
    if(!mesh)throw Error('Missing pylon pressure batch');
    const stock=mesh.material;
    if(!variants.has(stock))variants.set(stock,apply(stock,palette.seam.color));
    mesh.material=variants.get(stock);
  }
}
