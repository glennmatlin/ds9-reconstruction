import * as T from 'three';
import {serviceGrillePNG} from './pylon-service113-map-data.js';

let atlas;
function texture(){
  if(atlas)return atlas;
  if(typeof document==='undefined')atlas=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1,T.RGBAFormat);
  else{
    atlas=new T.Texture(document.createElement('canvas'));
    atlas.image.width=1024;atlas.image.height=1024;
    atlas.userData.pylonServiceReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+serviceGrillePNG,image=>{
      if(image.width!==1024||image.height!==1024)throw Error('Unexpected service grille atlas');
      atlas.image=image;atlas.userData.pylonServiceReady=true;atlas.needsUpdate=true;
    });
  }
  atlas.name='Pylon / compact service grille field';atlas.colorSpace=T.NoColorSpace;
  atlas.flipY=true;atlas.premultiplyAlpha=false;atlas.generateMipmaps=true;
  atlas.wrapS=atlas.wrapT=T.ClampToEdgeWrapping;
  atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;atlas.needsUpdate=true;
  return atlas;
}

function configure(stock,palette){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  material.userData.pylonServiceFinish=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    shader.uniforms.serviceGrilleMap={value:texture()};
    shader.uniforms.serviceGrilleMetal={value:palette.light.color};
    shader.uniforms.serviceGrilleDark={value:palette.seam.color};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 serviceGrillePoint;
        varying float serviceGrilleNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        serviceGrillePoint=position;
        serviceGrilleNormal=abs(normal.z);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 serviceGrillePoint;
        varying float serviceGrilleNormal;
        uniform sampler2D serviceGrilleMap;
        uniform vec3 serviceGrilleMetal;
        uniform vec3 serviceGrilleDark;
        vec3 serviceGrillePerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        // Unwrap the rotated metric layout on both sides and both heights.
        vec2 serviceDelta=vec2(serviceGrillePoint.x-573.0,abs(serviceGrillePoint.y)-220.56);
        vec2 serviceLocal=mat2(.9612617,-.2756374,.2756374,.9612617)*serviceDelta;
        vec2 serviceUV=vec2((serviceLocal.x+13.0)/26.0,(serviceLocal.y+8.5)/32.0);
        vec2 serviceDX=dFdx(serviceUV),serviceDY=dFdy(serviceUV);
        vec4 serviceTexel=textureGrad(serviceGrilleMap,serviceUV,serviceDX,serviceDY);
        float serviceMask=serviceTexel.a*step(19.55,abs(serviceGrillePoint.z))*step(.60,serviceGrilleNormal)
          *step(0.0,serviceUV.x)*step(serviceUV.x,1.0)*step(0.0,serviceUV.y)*step(serviceUV.y,1.0);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(serviceGrilleDark,serviceGrilleMetal,serviceTexel.r),serviceMask);
        roughnessFactor=mix(roughnessFactor,serviceTexel.b,serviceMask);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(serviceMask>.0){
          vec2 serviceGradient=.42*serviceMask*vec2(
            textureGrad(serviceGrilleMap,serviceUV+serviceDX,serviceDX,serviceDY).g-serviceTexel.g,
            textureGrad(serviceGrilleMap,serviceUV+serviceDY,serviceDX,serviceDY).g-serviceTexel.g);
          normal=serviceGrillePerturb(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,serviceGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' / compact service field 113';
  return material;
}

// Only the existing flank step and its oxidized backing reach the registered
// transverse surface within this projection. Keep the original draw grouping.
export function finishPylonService113(pylons,palette){
  const variants=new Map();
  for(const axis of pylons.children)for(const mesh of axis.children){
    const stock=mesh.material;
    if(!['Titanium','Oxidized metal'].includes(stock.name))continue;
    if(!variants.has(stock))variants.set(stock,configure(stock,palette));
    mesh.material=variants.get(stock);
  }
}
