import * as T from 'three';
import {crossoverPNG} from './crossover113-map-data.js';

export const crossoverTags=Object.freeze(['Titanium','Pale alloy','Oxidized metal','Bronze','Recess','Service band']);
const WIDTH=2048,HEIGHT=2048;
const NEUTRAL=new Uint8Array([255,128,0,255]);
export const crossoverRelief=.095;

function grade(x){
  if(x<121)return 20.5;
  if(x<214)return 20.5+14.5*(x-121)/93;
  if(x<293)return 35;
  if(x<544)return 35*(544-x)/251;
  return 0;
}
function clamp(x){return T.MathUtils.clamp(x,0,1);}

// Coordinates are in the individual crossover's local frame.
// Existing geometry and indices never change.
export function crossoverCoordinates(x,y,z,normalY,graded=false){
  const h=graded?y-grade(x):y,mag=Math.abs(h);
  const u=(x-315)/178,v=1-((z+76)/152+Number(h<0))/2;
  const flat=clamp((Math.abs(normalY)-.50)/.33);
  const level=clamp((mag-14.7)/.45)*clamp((22.2-mag)/.45);
  const mask=normalY*h>0?flat*level:0;
  return [u,v,mask];
}

export function attachCrossoverCoordinates(mesh){
  const geometry=mesh.geometry,{position,normal}=geometry.attributes;
  if(geometry.attributes.crossoverCoord)throw Error('Duplicate crossover plate field');
  const data=new Float32Array(position.count*3);
  for(let i=0;i<position.count;i++)data.set(crossoverCoordinates(
    position.getX(i),position.getY(i),position.getZ(i),normal.getY(i)),i*3);
  geometry.setAttribute('crossoverCoord',new T.Float32BufferAttribute(data,3));
}

export function crossoverTexture(){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(NEUTRAL.slice(),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=WIDTH;canvas.height=HEIGHT;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(255,128,0)';
    context.fillRect(0,0,WIDTH,HEIGHT);
    texture=new T.Texture(canvas);
    texture.userData.crossoverImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+crossoverPNG,image=>{
      if(image.width!==WIDTH||image.height!==HEIGHT)throw Error('Crossover atlas dimensions changed');
      texture.image=image;texture.userData.crossoverImageReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Crossover armor pigment and shallow seams';
  texture.wrapS=T.ClampToEdgeWrapping;
  texture.wrapT=T.ClampToEdgeWrapping;
  texture.colorSpace=T.NoColorSpace;
  texture.flipY=true;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

function configure(material,stock,target,atlas){
  const ratio=new T.Vector3(target.color.r/stock.color.r,target.color.g/stock.color.g,target.color.b/stock.color.b);
  material.userData.crossoverPlateFinish=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.crossoverAtlas={value:atlas};
    shader.uniforms.crossoverEnamelRatio={value:ratio};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec3 crossoverCoord;
        varying vec3 crossoverPlate;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        crossoverPlate=crossoverCoord;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D crossoverAtlas;
        uniform vec3 crossoverEnamelRatio;
        varying vec3 crossoverPlate;
        vec3 crossoverSample(vec2 uv, vec2 dx, vec2 dy){
          return textureGrad(crossoverAtlas,uv,dx,dy).rgb;
        }
        vec3 crossoverNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 crossoverUv=crossoverPlate.xy;
        vec2 crossoverDx=dFdx(crossoverUv),crossoverDy=dFdy(crossoverUv);
        vec3 crossoverTexel=crossoverSample(crossoverUv,crossoverDx,crossoverDy);
        float crossoverMask=clamp(crossoverPlate.z,0.0,1.0);
        diffuseColor.rgb*=mix(vec3(1.0),crossoverEnamelRatio,0.85*crossoverTexel.b*crossoverMask);
        diffuseColor.rgb*=mix(1.0,crossoverTexel.r,crossoverMask);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 crossoverPosDx=dFdx(-vViewPosition),crossoverPosDy=dFdy(-vViewPosition);
        if(crossoverMask>0.0){
          vec2 crossoverGradient=0.095*crossoverMask*vec2(
            crossoverSample(crossoverUv+crossoverDx,crossoverDx,crossoverDy).g-crossoverTexel.g,
            crossoverSample(crossoverUv+crossoverDy,crossoverDx,crossoverDy).g-crossoverTexel.g);
          normal=crossoverNormal(crossoverPosDx,crossoverPosDy,normal,crossoverGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=> 'Crossover plate atlas v1';
}

export function finishCrossoverPlates(component,palette){
  const atlas=crossoverTexture();
  for(const tag of crossoverTags){
    const variant=palette.crossoverVariants[tag];
    for(let index=1;index<=3;index++){
      const mesh=component.getObjectByName('Crossover '+index+' / '+tag);
      if(!mesh?.isMesh||mesh.material.name!==tag||!variant)
        throw Error('Unexpected crossover stock '+tag);
      if(index===1)configure(variant,mesh.material,palette.hull,atlas);
      attachCrossoverCoordinates(mesh);
      mesh.material=variant;
    }
  }
}
