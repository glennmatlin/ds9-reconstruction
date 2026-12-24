import * as T from 'three';
import {collectPylonCarrier,tagPylonCarrier} from './pylon-apron-finish.js';
import {hatchDimensions,hatchPNG} from './pylon-hatch-map-data.js';

function accepts(geo,ids){
  const p=geo.attributes.position;
  const v=ids.map(id=>new T.Vector3().fromBufferAttribute(p,id));
  if(Math.max(...v.map(a=>a.y))<41||Math.min(...v.map(a=>a.y))>129)return false;
  const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
  return n.lengthSq()>1e-15&&n.normalize().x>.45;
}

export function collectPylonHatch(pylons){
  return collectPylonCarrier(pylons,accepts);
}

let field;
function texture(){
  if(field)return field;
  if(typeof document==='undefined'){
    field=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);
  }else{
    const [width,height]=hatchDimensions;
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(0,0,0)';context.fillRect(0,0,width,height);
    field=new T.Texture(canvas);
    field.userData.pylonHatchReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+hatchPNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Wrong etched land map dimensions');
      field.image=image;
      field.userData.pylonHatchReady=true;
      field.needsUpdate=true;
    });
  }
  field.name='Pylon / bordered etched land';
  field.colorSpace=T.NoColorSpace;
  field.flipY=true;
  field.wrapS=field.wrapT=T.ClampToEdgeWrapping;
  field.generateMipmaps=true;
  field.magFilter=T.LinearFilter;
  field.minFilter=T.LinearMipmapLinearFilter;
  field.needsUpdate=true;
  return field;
}

function configure(stock){
  const mat=stock.clone(),previous=stock.onBeforeCompile,cache=stock.customProgramCacheKey();
  mat.userData.pylonHatchFinish=true;
  mat.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    shader.uniforms.pylonHatchAtlas={value:texture()};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute float pylonHatchTag;
        flat varying float hatchBody;
        varying vec2 hatchUv;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        hatchBody=pylonHatchTag;
        hatchUv=vec2(0.5-position.z/160.0,position.y/140.0);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        flat varying float hatchBody;
        varying vec2 hatchUv;
        uniform sampler2D pylonHatchAtlas;
        vec3 hatchPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 hatchDx=dFdx(hatchUv),hatchDy=dFdy(hatchUv);
        float hatchValue=textureGrad(pylonHatchAtlas,hatchUv,hatchDx,hatchDy).r;
        if(hatchBody>0.5)diffuseColor.rgb*=mix(vec3(1.0),vec3(0.061/0.294,0.048/0.267,0.037/0.235),hatchValue);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 hatchPosDx=dFdx(-vViewPosition),hatchPosDy=dFdy(-vViewPosition);
        if(hatchBody>0.5){
          vec2 hatchGradient=-0.045*0.68*vec2(
            textureGrad(pylonHatchAtlas,hatchUv+hatchDx,hatchDx,hatchDy).r-hatchValue,
            textureGrad(pylonHatchAtlas,hatchUv+hatchDy,hatchDx,hatchDy).r-hatchValue);
          normal=hatchPerturb(hatchPosDx,hatchPosDy,normal,hatchGradient,faceDirection);
        }`);
  };
  mat.customProgramCacheKey=()=>cache+' / upper pylon etched land v1';
  return mat;
}

export function finishPylonHatch(pylons,carriers){
  const reports={},materials=new Map();
  for(const axis of pylons.children){
    const source=carriers.get(axis.name),mesh=axis.children.find(o=>o.isMesh&&o.material.name==='Titanium');
    if(!source?.size||!mesh)throw Error('Missing upper pylon land batch '+axis.name);
    reports[axis.name]=tagPylonCarrier(mesh,source,'pylonHatchTag');
    if(!materials.has(mesh.material))materials.set(mesh.material,configure(mesh.material));
    mesh.material=materials.get(mesh.material);
  }
  return reports;
}
