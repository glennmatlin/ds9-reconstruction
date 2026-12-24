import * as T from 'three';
import {shortPaintPNG} from './short-crossover-paint-data.js';

export function shortPaintCoordinates(x,z){
  return [(x-90)/145,(42-z)/84];
}

function map(){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=2048;canvas.height=1024;
    texture=new T.Texture(canvas);
    new T.ImageLoader().load('data:image/png;base64,'+shortPaintPNG,image=>{
      if(image.width!==2048||image.height!==1024)throw Error('Unexpected short link marking map size');
      texture.image=image;texture.needsUpdate=true;
    });
  }
  texture.name='Short crossover casing markings';
  texture.flipY=true;
  texture.colorSpace=T.NoColorSpace;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

export function finishShortLinks(root,palette){
  const metal=palette.hull.clone(),atlas=map();
  const roles=[palette.dark,palette.light,palette.bronze];
  const toRatio=m=>new T.Vector3(m.color.r/metal.color.r,m.color.g/metal.color.g,m.color.b/metal.color.b);
  metal.userData.shortCrossoverPaint=true;
  metal.onBeforeCompile=shader=>{
    shader.uniforms.shortPaint={value:atlas};
    shader.uniforms.shortColors={value:roles.map(toRatio)};
    shader.uniforms.shortRoughness={value:new T.Vector3(...roles.map(m=>m.roughness-metal.roughness))};
    shader.uniforms.shortMetalness={value:new T.Vector3(...roles.map(m=>m.metalness-metal.metalness))};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\n varying vec2 shortPaintUv;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        shortPaintUv=vec2((position.x-90.0)/145.0,(42.0-position.z)/84.0);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec2 shortPaintUv;
        uniform sampler2D shortPaint;
        uniform vec3 shortColors[3];
        uniform vec3 shortRoughness;
        uniform vec3 shortMetalness;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 shortWeights=texture2D(shortPaint,shortPaintUv).rgb;
        diffuseColor.rgb*=vec3(1.0)+shortWeights.r*(shortColors[0]-1.0)+
          shortWeights.g*(shortColors[1]-1.0)+shortWeights.b*(shortColors[2]-1.0);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+dot(shortWeights,shortRoughness),0.0,1.0);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=clamp(metalnessFactor+dot(shortWeights,shortMetalness),0.0,1.0);`);
  };
  metal.customProgramCacheKey=()=> 'Short crossover surface markings v1';
  for(let index=1;index<=3;index++){
    const mesh=root.getObjectByName('Core link '+index+' / Titanium');
    if(!mesh?.isMesh||mesh.material!==palette.hull)throw Error('Missing short casing '+index);
    mesh.material=metal;
  }
}
