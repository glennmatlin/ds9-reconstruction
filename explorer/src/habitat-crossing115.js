import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import layout from './habitat-crossing115-profile.json' with {type:'json'};
import {habitatCrossing115PNG} from './habitat-crossing115-map-data.js';

const neutral=new Uint8Array([204,128,128,255]);
const width=1536,height=1024;

export function crossingTexture(){
  let texture;
  if(typeof document==='undefined')texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(204,128,128)';context.fillRect(0,0,width,height);
    texture=new T.Texture(canvas);
    texture.userData.crossingImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+habitatCrossing115PNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Unexpected crossing field dimensions');
      texture.image=image;texture.userData.crossingImageReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Habitat crossing relief and pigment';
  texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function crossingGeometry(attributes={}){
  const g=new T.BufferGeometry(),positions=[],coords=[];
  for(const [i,triangle] of layout.triangles.entries()){
    const active=Number(layout.outward.includes(i));
    for(const index of triangle){
      const [x,y,z]=layout.positions[index];
      positions.push(x,y,z);
      coords.push((x-201)/108,(36-z)/72,active);
    }
  }
  const count=positions.length/3;
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(Array.from({length:count},(_,i)=>i));
  g.computeVertexNormals();
  for(const [name,attribute] of Object.entries(attributes)){
    if(name==='position'||name==='normal'||name==='habitatCrossingCoord')continue;
    const array=new attribute.array.constructor(count*attribute.itemSize);
    g.setAttribute(name,new T.BufferAttribute(array,attribute.itemSize,attribute.normalized));
  }
  g.setAttribute('habitatCrossingCoord',new T.Float32BufferAttribute(coords,3));
  return g;
}

function configure(stock,atlas){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  material.userData={...stock.userData,habitatCrossingFinish:true};
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(stock,shader,renderer);
    shader.uniforms.habitatCrossingAtlas={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec3 habitatCrossingCoord;
        varying vec3 habitatCrossingField;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        habitatCrossingField=habitatCrossingCoord;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D habitatCrossingAtlas;
        varying vec3 habitatCrossingField;
        vec2 crossingSample(vec2 uv,vec2 dx,vec2 dy){
          return textureGrad(habitatCrossingAtlas,uv,dx,dy).rg;
        }
        vec3 crossingNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 crossingUv=habitatCrossingField.xy;
        vec2 crossingDx=dFdx(crossingUv),crossingDy=dFdy(crossingUv);
        vec2 crossingTexel=crossingSample(crossingUv,crossingDx,crossingDy);
        if(habitatCrossingField.z>.5)diffuseColor.rgb*=crossingTexel.r*(255.0/204.0);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 crossingPosDx=dFdx(-vViewPosition),crossingPosDy=dFdy(-vViewPosition);
        if(habitatCrossingField.z>.5){
          vec2 crossingGradient=.36*vec2(
            crossingSample(crossingUv+crossingDx,crossingDx,crossingDy).g-crossingTexel.g,
            crossingSample(crossingUv+crossingDy,crossingDx,crossingDy).g-crossingTexel.g);
          normal=crossingNormal(crossingPosDx,crossingPosDy,normal,crossingGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' + Habitat crossing field 115';
  return material;
}

// The measured crossing profile is in the already placed station datum,
// so it joins the graded long-arm batch directly. Its original seats and
// neighbors stay in their exact existing coordinate and finish streams.
export function addHabitatCrossings(component){
  const atlas=crossingTexture(),variants=new Map();
  for(let i=1;i<=3;i++){
    const mesh=component.getObjectByName('Crossover '+i+' / Titanium');
    if(!mesh?.isMesh||mesh.geometry.attributes.habitatCrossingCoord)throw Error('Missing fresh crossing carrier batch');
    const source=mesh.geometry,count=source.attributes.position.count;
    source.setAttribute('habitatCrossingCoord',new T.Float32BufferAttribute(new Float32Array(count*3),3));
    const casting=crossingGeometry(source.attributes);
    const merged=mergeGeometries([source,casting]);
    if(!merged)throw Error('Cannot join Habitat crossing to existing Titanium');
    merged.computeBoundingBox();merged.computeBoundingSphere();
    mesh.geometry=merged;
    const stock=mesh.material;
    if(!variants.has(stock))variants.set(stock,configure(stock,atlas));
    mesh.material=variants.get(stock);
  }
}
