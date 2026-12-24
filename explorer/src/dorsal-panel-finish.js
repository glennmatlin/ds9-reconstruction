import * as T from 'three';
import {dorsalPNG} from './dorsal-panel-map-data.js';

export const dorsalSections=[1,2,5,6,9,10];
const reversed=new Set([6,10]);
const width=4096,height=512;
const neutral=new Uint8Array([255,128,0,255]);
const top=26.2535,span=16.352;

export function dorsalPanelUV(x,y,z,section){
  const bearing=(T.MathUtils.radToDeg(Math.atan2(z,x))+360)%360;
  const f=(bearing-(section*30+2.55))/23.96;
  const t=reversed.has(section)?f:1-f;
  return [T.MathUtils.clamp(t,0,1),T.MathUtils.clamp((top-y)/span,0,1)];
}

function key(geometry,ids){
  const {position,normal}=geometry.attributes;
  return ids.map(i=>[position.getX(i),position.getY(i),position.getZ(i),
    normal.getX(i),normal.getY(i),normal.getZ(i)].join(',')).join('/');
}

// Collect the actual named skin triangles before material batching and the
// passage cutters. Their exact oriented position/normal signatures must
// exist afterwards. The neighboring four-pocket spans are distinct meshes.
export function collectDorsalPanels(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert(),faces=new Map();
  for(const section of dorsalSections){
    const shell=docking.getObjectByName('Docking ring hull section '+(section+1));
    const skin=shell?.getObjectByName('Dorsal bevel skin');
    if(!skin?.isMesh||skin.material.name!=='Titanium')throw Error('Missing dorsal bevel skin '+section);
    const g=skin.geometry.clone().applyMatrix4(inverse.clone().multiply(skin.matrixWorld));
    const ids=g.index.array;
    for(let i=0;i<ids.length;i+=3){
      const signature=key(g,[ids[i],ids[i+1],ids[i+2]]);
      if(faces.has(signature))throw Error('Ambiguous original dorsal bevel face '+section);
      faces.set(signature,section);
    }
    g.dispose();
  }
  return faces;
}

function applyUv(g,source){
  const remaining=new Map(source),{position}=g.attributes,ids=g.index.array;
  const owners=new Int8Array(position.count).fill(-2);
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]],signature=key(g,tri);
    const section=remaining.get(signature)??-1;
    if(section===-1&&source.has(signature))throw Error('Ambiguous batched dorsal bevel face');
    if(section!==-1)remaining.delete(signature);
    for(const id of tri){
      if(owners[id]!==-2&&owners[id]!==section)throw Error('Dorsal bevel vertex overlaps unrelated stock');
      owners[id]=section;
    }
  }
  if(remaining.size)throw Error('Lost dorsal bevel faces after cutting');
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<owners.length;i++){
    const section=owners[i];
    if(section<0){uv[i*2]=-2;continue;}
    uv.set(dorsalPanelUV(position.getX(i),position.getY(i),position.getZ(i),section),i*2);
  }
  g.setAttribute('dorsalPanelUv',new T.Float32BufferAttribute(uv,2));
}

export function dorsalAtlasTexture(){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(255,128,0)';
    context.fillRect(0,0,width,height);
    texture=new T.Texture(canvas);
    texture.userData.dorsalImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+dorsalPNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Dorsal panel atlas dimensions changed');
      texture.image=image;texture.userData.dorsalImageReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Dorsal docking slope plate atlas';
  texture.wrapS=T.ClampToEdgeWrapping;texture.wrapT=T.ClampToEdgeWrapping;
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function configure(material,atlas){
  material.userData.dorsalPanelFinish=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.dorsalAtlas={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 dorsalPanelUv;
        varying vec2 dorsalCoord;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        dorsalCoord = dorsalPanelUv;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D dorsalAtlas;
        varying vec2 dorsalCoord;
        vec3 dorsalSample(vec2 uv, vec2 dx, vec2 dy){
          return textureGrad(dorsalAtlas,uv,dx,dy).rgb;
        }
        vec3 dorsalNormal(vec3 dx, vec3 dy, vec3 n, vec2 gradient, float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8) return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 dorsalDx=dFdx(dorsalCoord),dorsalDy=dFdy(dorsalCoord);
        vec3 dorsalTexel=vec3(1.0,128.0/255.0,0.0);
        if(dorsalCoord.x>=0.0){
          dorsalTexel=dorsalSample(dorsalCoord,dorsalDx,dorsalDy);
          diffuseColor.rgb*=dorsalTexel.r;
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 dorsalPosDx=dFdx(-vViewPosition),dorsalPosDy=dFdy(-vViewPosition);
        if(dorsalCoord.x>=0.0){
          vec2 dorsalGradient=0.10*vec2(
            dorsalSample(dorsalCoord+dorsalDx,dorsalDx,dorsalDy).g-dorsalTexel.g,
            dorsalSample(dorsalCoord+dorsalDy,dorsalDx,dorsalDy).g-dorsalTexel.g);
          normal=dorsalNormal(dorsalPosDx,dorsalPosDy,normal,dorsalGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=> 'Dorsal bevel atlas v1';
}

export function finishDorsalPanels(docking,source,material){
  const mesh=docking.getObjectByName('Docking ring / Titanium');
  if(!mesh||mesh.material.name!=='Titanium'||!material||mesh.geometry.attributes.dorsalPanelUv)
    throw Error('Unexpected docking ring Titanium batch');
  applyUv(mesh.geometry,source);
  configure(material,dorsalAtlasTexture());
  mesh.material=material;
}
