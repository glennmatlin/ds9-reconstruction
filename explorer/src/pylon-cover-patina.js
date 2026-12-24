import * as T from 'three';
import {coverPatinaPNG,coverPatinaDimensions} from './pylon-cover-patina-data.js';
import {platePigment116} from './pylon-plate116-finish.js';

const neutral=new Uint8Array([128,128,128,255]);

export function coverPatinaAtlas(){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  }else{
    const [width,height]=coverPatinaDimensions;
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(128,128,128)';
    context.fillRect(0,0,width,height);
    texture=new T.Texture(canvas);
    texture.userData.coverPatinaReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+coverPatinaPNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Cover patina dimensions changed');
      texture.image=image;
      texture.userData.coverPatinaReady=true;
      texture.needsUpdate=true;
    });
  }
  texture.name='Engraved access cover pigment';
  texture.colorSpace=T.NoColorSpace;
  texture.flipY=true;
  texture.premultiplyAlpha=false;
  texture.wrapS=T.ClampToEdgeWrapping;
  texture.wrapT=T.ClampToEdgeWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

let atlas;
export function finishCoverPatina(material,upperPigment=false){
  if(!material.map||material.name!=='Pylon / engraved access covers')throw Error('Unexpected engraved cover finish');
  atlas??=coverPatinaAtlas();
  const previous=material.onBeforeCompile.bind(material);
  material.userData.coverPatina=true;
  if(upperPigment)material.userData.coverPlate116Finish=true;
  material.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer);
    shader.uniforms.coverPatinaAtlas={value:atlas};
    if(upperPigment)shader.uniforms.coverPlate116Atlas={value:platePigment116('cover')};
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D coverPatinaAtlas;
        ${upperPigment?'uniform sampler2D coverPlate116Atlas;':''}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 coverGain=1.0+0.5*(texture2D(coverPatinaAtlas,vMapUv).rgb-128.0/255.0);
        diffuseColor.rgb*=coverGain;
        ${upperPigment?`diffuseColor.rgb*=1.0+texture2D(coverPlate116Atlas,vMapUv).rgb-128.0/255.0;`:''}`);
  };
  material.customProgramCacheKey=()=> 'Engraved access cover registered pigment v1'+(upperPigment?' / upper plate 116':'');
}
