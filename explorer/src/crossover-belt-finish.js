import * as T from 'three';
import {beltSkin} from './crossover-belt.js';
import {crossoverBeltMap} from './crossover-belt-map-data.js';
import belt from '../blender/src/exterior-crossover-belt.json' with {type:'json'};

const neutral=new Uint8Array([224,128,255,255]);

function key(g,ids){
  const a=g.attributes.position;
  return ids.map(i=>[a.getX(i),a.getY(i),a.getZ(i)].map(n=>Math.round(n*10000)).join(',')).sort().join('/');
}

function triangles(g,callback){
  for(let i=0;i<g.index.count;i+=3)callback([g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)]);
}

function carriers(){
  const expected=new Map();
  for(const sign of [-1,1])for(const side of [-1,1]){
    const {outer,closed}=beltSkin(sign,side);
    for(const g of [outer,...closed]){
      triangles(g,ids=>{
        const signature=key(g,ids);
        if(expected.has(signature))throw Error('Duplicate crossover flank carrier');
        expected.set(signature,g===outer);
      });
      g.dispose();
    }
  }
  return expected;
}

// After batching, use the exact authored local triangles, preserving every
// other material batch and clearing the older plate mask on the selected
// roll and its return surfaces.
export function attachCrossoverBelt(mesh){
  const g=mesh.geometry,{position,crossoverCoord}=g.attributes;
  if(g.attributes.crossoverBeltCoord)throw Error('Duplicate crossover flank field');
  const expected=carriers(),seen=new Set(),marked=new Map(),unrelated=new Set();
  const data=new Float32Array(position.count*3);
  const report={outer:0,returns:0};
  triangles(g,ids=>{
    const signature=key(g,ids);
    if(!expected.has(signature)){
      for(const id of ids)unrelated.add(id);
      return;
    }
    if(seen.has(signature))throw Error('Duplicate saved crossover flank triangle');
    seen.add(signature);
    const outer=expected.get(signature);
    if(outer)report.outer++;
    else report.returns++;
    for(const id of ids){
      if(marked.has(id)&&marked.get(id)!==outer)throw Error('Shared flank and return shading vertex');
      marked.set(id,outer);
    }
  });
  if(seen.size!==expected.size)throw Error('Missing crossover flank faces: '+seen.size+'/'+expected.size);
  for(const [id,outer] of marked){
    if(unrelated.has(id))throw Error('A flank carrier shares an unrelated shading vertex');
    if(crossoverCoord)crossoverCoord.setZ(id,0);
    if(outer)data.set([(position.getX(id)-belt.span[0])/(belt.span[1]-belt.span[0]),
      (position.getY(id)+18)/36,1],id*3);
  }
  g.setAttribute('crossoverBeltCoord',new T.Float32BufferAttribute(data,3));
  return report;
}

function beltTexture(){
  let texture;
  if(typeof document==='undefined')texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');
    [canvas.width,canvas.height]=belt.size;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(224,128,255)';
    context.fillRect(0,0,canvas.width,canvas.height);
    texture=new T.Texture(canvas);
    texture.userData.crossoverBeltImageReady=false;
    new T.ImageLoader().load(crossoverBeltMap,image=>{
      if(image.width!==belt.size[0]||image.height!==belt.size[1])throw Error('Unexpected crossover flank map dimensions');
      texture.image=image;
      texture.userData.crossoverBeltImageReady=true;
      texture.needsUpdate=true;
    });
  }
  texture.name='Crossover flank pigment and rolled metal';
  texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
  texture.colorSpace=T.NoColorSpace;
  texture.flipY=true;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

function configure(material,atlas){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.userData.crossoverBeltFinish=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.crossoverBeltAtlas={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec3 crossoverBeltCoord;
        varying vec3 crossoverBeltField;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        crossoverBeltField=crossoverBeltCoord;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D crossoverBeltAtlas;
        varying vec3 crossoverBeltField;
        vec3 crossoverBeltSample(vec2 uv,vec2 dx,vec2 dy){
          return textureGrad(crossoverBeltAtlas,uv,dx,dy).rgb;
        }
        vec3 crossoverBeltPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-10)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 beltUv=crossoverBeltField.xy,beltDx=dFdx(beltUv),beltDy=dFdy(beltUv);
        vec3 beltTexel=crossoverBeltSample(beltUv,beltDx,beltDy);
        if(crossoverBeltField.z>.5)diffuseColor.rgb*=beltTexel.r*(255.0/224.0)*beltTexel.b;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 beltPosDx=dFdx(-vViewPosition),beltPosDy=dFdy(-vViewPosition);
        if(crossoverBeltField.z>.5){
          vec2 beltGradient=.105*vec2(
            crossoverBeltSample(beltUv+beltDx,beltDx,beltDy).g-beltTexel.g,
            crossoverBeltSample(beltUv+beltDy,beltDx,beltDy).g-beltTexel.g);
          normal=crossoverBeltPerturb(beltPosDx,beltPosDy,normal,beltGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' + Crossover flank atlas v1';
}

export function finishCrossoverBelts(component,palette){
  const atlas=beltTexture(),variant=palette.crossoverVariants.Titanium;
  if(!variant||variant.userData.crossoverBeltFinish)throw Error('Missing fresh private Titanium variant');
  configure(variant,atlas);
  const report=[];
  for(let i=1;i<=3;i++){
    const mesh=component.getObjectByName('Crossover '+i+' / Titanium');
    if(!mesh?.isMesh||mesh.material.name!=='Titanium')throw Error('Missing long crossover Titanium stock');
    report.push(attachCrossoverBelt(mesh));
    mesh.material=variant;
  }
  return report;
}
