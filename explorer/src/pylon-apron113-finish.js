import * as T from 'three';
import {frontApronPNG} from './pylon-apron113-map-data.js';

const gains=new Map([
  ['Titanium',[1.055,1.030,.995]],
  ['Oxidized metal',[2.20,1.99,1.78]],
  ['Pylon / engraved access covers',[.76,.755,.75]]
]);
let atlas;
function texture(){
  if(atlas)return atlas;
  if(typeof document==='undefined'){
    atlas=new T.DataTexture(new Uint8Array([160,128,0,0]),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=2560;
    atlas=new T.Texture(canvas);
    atlas.userData.frontApronReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+frontApronPNG,image=>{
      if(image.width!==768||image.height!==2560)throw Error('Wrong front pylon map dimensions');
      atlas.image=image;atlas.userData.frontApronReady=true;atlas.needsUpdate=true;
    });
  }
  atlas.name='Pylon / measured outer front pigment';
  atlas.colorSpace=T.NoColorSpace;atlas.flipY=true;atlas.premultiplyAlpha=false;
  atlas.wrapS=atlas.wrapT=T.ClampToEdgeWrapping;atlas.generateMipmaps=true;
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;atlas.needsUpdate=true;
  return atlas;
}

function configure(stock,gain){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  const pale=stock.name==='Pylon / engraved access covers';
  material.userData.frontApronFinish=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    shader.uniforms.frontApronAtlas={value:texture()};
    shader.uniforms.frontApronGain={value:new T.Vector3(...gain)};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 frontApronPoint;
        varying vec3 frontApronNormal;
        varying float frontApronPlain;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        frontApronPoint=position;
        frontApronNormal=normal;
        frontApronPlain=${pale?'1.0-step(0.000001,length(uv-vec2(.5)))':'1.0'};`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 frontApronPoint;
        varying vec3 frontApronNormal;
        varying float frontApronPlain;
        uniform sampler2D frontApronAtlas;
        uniform vec3 frontApronGain;
        vec3 frontApronPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float frontApronH=abs(frontApronPoint.y);
        vec2 frontApronUv=vec2(.5-frontApronPoint.z/48.0,(frontApronH-18.0)/160.0);
        vec2 frontApronDX=dFdx(frontApronUv),frontApronDY=dFdy(frontApronUv);
        vec4 frontApronSample=textureGrad(frontApronAtlas,frontApronUv,frontApronDX,frontApronDY);
        float frontApronGate=smoothstep(674.0,676.0,frontApronPoint.x+.225*frontApronH+.232*max(frontApronH-135.0,0.0));
        float frontApronBounds=step(18.0,frontApronH)*step(frontApronH,178.0)*step(abs(frontApronPoint.z),24.0);
        float frontApronMask=frontApronGate*frontApronBounds*frontApronSample.a*frontApronPlain;
        diffuseColor.rgb*=mix(vec3(1.0),frontApronGain*frontApronSample.r*(255.0/160.0),frontApronMask);
        roughnessFactor=clamp(roughnessFactor+frontApronMask*(frontApronSample.g-128.0/255.0),.04,1.0);
`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(frontApronMask>.0){
          vec2 frontApronGradient=.045*frontApronMask*vec2(
            textureGrad(frontApronAtlas,frontApronUv+frontApronDX,frontApronDX,frontApronDY).b-frontApronSample.b,
            textureGrad(frontApronAtlas,frontApronUv+frontApronDY,frontApronDX,frontApronDY).b-frontApronSample.b);
          normal=frontApronPerturb(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,frontApronGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' / measured outer front pigment 113';
  return material;
}

// Apply only to the three existing material batches in each pylon. Pale alloy
// shares the engraved lid draw, where the original plain faces use UV (.5,.5).
export function finishPylonApron113(pylons){
  const variants=new Map();
  for(const axis of pylons.children){
    for(const mesh of axis.children){
      const source=mesh.material,gain=gains.get(source.name);
      if(!gain)continue;
      if(!variants.has(source))variants.set(source,configure(source,gain));
      mesh.material=variants.get(source);
    }
  }
}
