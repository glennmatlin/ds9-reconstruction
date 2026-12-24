import * as T from 'three';
import {hoodPNG} from './grille-hood115-map-data.js';
import {housingTriangleSignature} from './grille-housing-faces.js';

const counts={'Titanium':1512,'Pale alloy':1296,'Oxidized metal':1512};
const neutral=[255,128,0,255];
const same=(a,b)=>a.every((x,i)=>x===b[i]);

export function housingAtlas(){
  let texture;
  if(typeof document==='undefined')texture=new T.DataTexture(Uint8Array.from(neutral),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(255,128,0)';context.fillRect(0,0,1,1);
    texture=new T.Texture(canvas);texture.userData.housingImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+hoodPNG,image=>{
      if(image.width!==1024||image.height!==1024)throw Error('Changed housing atlas dimensions');
      texture.image=image;texture.userData.housingImageReady=true;texture.userData.housingReady.value=1;texture.needsUpdate=true;
    });
  }
  texture.name='Grille housing lid and return alloy';
  texture.userData.housingReady={value:0};
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;
  texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function enroll(geometry,source){
  const p=geometry.attributes.position,remaining=new Map(source),ids=geometry.index.array;
  const coordinates=new Array(p.count),split=new Map(),copies=[];
  const replacement=Uint32Array.from(ids);
  for(let i=0;i<ids.length;i+=3){
    const corners=Array.from(ids.slice(i,i+3)),key=housingTriangleSignature(geometry,corners);
    const values=remaining.get(key);
    if(values)remaining.delete(key);
    else if(source.has(key))throw Error('Repeated housing roof triangle');
    for(const [j,vertex] of corners.entries()){
      const uv=values?values[j]:[0,0,0];
      if(!coordinates[vertex])coordinates[vertex]=uv;
      else if(!same(coordinates[vertex],uv)){
        const name=vertex+'/'+uv.join(',');
        if(!split.has(name)){
          split.set(name,p.count+copies.length);
          copies.push({vertex,uv});
        }
        replacement[i+j]=split.get(name);
      }
    }
  }
  if(remaining.size)throw Error('Missing batched housing faces '+remaining.size);
  const count=p.count+copies.length;
  if(copies.length){
    for(const [name,attribute] of Object.entries(geometry.attributes)){
      const size=attribute.itemSize,array=new attribute.array.constructor(count*size);
      array.set(attribute.array);
      for(const [i,{vertex}] of copies.entries())
        array.set(attribute.array.slice(vertex*size,(vertex+1)*size),(p.count+i)*size);
      const copy=new T.BufferAttribute(array,size,attribute.normalized);
      copy.name=attribute.name;copy.setUsage(attribute.usage);
      geometry.setAttribute(name,copy);
    }
    geometry.setIndex(new T.BufferAttribute(count<65535?Uint16Array.from(replacement):replacement,1));
  }
  const field=new Float32Array(count*3);
  for(let i=0;i<p.count;i++)field.set(coordinates[i]??[0,0,0],i*3);
  for(const [i,{uv}] of copies.entries())field.set(uv,(p.count+i)*3);
  geometry.setAttribute('housingRoofUv',new T.Float32BufferAttribute(field,3));
}

function configure(stock,atlas){
  const material=stock.clone(),prior=stock.onBeforeCompile.bind(stock),cache=stock.customProgramCacheKey();
  const strength={value:1};
  material.userData={...stock.userData,housingRoofStrength:strength};
  material.onBeforeCompile=(shader,renderer)=>{
    prior(shader,renderer);
    shader.uniforms.housingRoofAtlas={value:atlas};
    shader.uniforms.housingRoofStrength=strength;
    shader.uniforms.housingRoofReady=atlas.userData.housingReady;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 housingRoofUv; varying vec3 housingRoofCoord;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nhousingRoofCoord=housingRoofUv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 housingRoofCoord;
        uniform sampler2D housingRoofAtlas;
        uniform float housingRoofStrength;
        uniform float housingRoofReady;
        vec3 housingBump(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <roughnessmap_fragment>',`
        vec2 housingDx=dFdx(housingRoofCoord.xy),housingDy=dFdy(housingRoofCoord.xy);
        float housingHeight=0.0;
        if(housingRoofCoord.z>0.5){
          vec4 sampleHousing=textureGrad(housingRoofAtlas,housingRoofCoord.xy,housingDx,housingDy);
          if(housingRoofCoord.z>1.5){
            float alloy=sampleHousing.r*3.0;
            vec3 gasket=vec3(.016807,.013702,.016807);
            vec3 oxide=vec3(.088656,.078187,.080220);
            vec3 titanium=vec3(.318547,.270498,.230740);
            vec3 pale=vec3(.520996,.473531,.386429);
            vec3 hoodColor=mix(gasket,oxide,clamp(alloy,0.0,1.0));
            hoodColor=mix(hoodColor,titanium,clamp(alloy-1.0,0.0,1.0));
            hoodColor=mix(hoodColor,pale,clamp(alloy-2.0,0.0,1.0));
            diffuseColor.rgb=mix(diffuseColor.rgb,hoodColor,sampleHousing.b*housingRoofStrength*housingRoofReady);
            housingHeight=1.2*(sampleHousing.g-.5)*housingRoofStrength*housingRoofReady;
          }else{
            diffuseColor.rgb*=mix(1.0,sampleHousing.r,housingRoofStrength);
            housingHeight=.32*(sampleHousing.g-.5)*housingRoofStrength;
          }
        }
        #include <roughnessmap_fragment>`)
      .replace('#include <clearcoat_normal_fragment_begin>',`
        vec2 housingGradient=vec2(dFdx(housingHeight),dFdy(housingHeight));
        if(housingRoofCoord.z>0.5&&housingRoofStrength>0.0)normal=housingBump(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,housingGradient,faceDirection);
        #include <clearcoat_normal_fragment_begin>`);
  };
  material.customProgramCacheKey=()=>cache+' / grille housing relief v2';
  return material;
}

export function finishGrilleHousings(docking,source){
  const atlas=housingAtlas();
  for(const [kind,faces] of source){
    const mesh=docking.getObjectByName('Docking ring / '+kind);
    if(faces.size!==counts[kind]||!mesh||mesh.material.name!==kind||mesh.geometry.attributes.housingRoofUv)
      throw Error('Changed grille housing carrier '+kind);
    enroll(mesh.geometry,faces);
    mesh.material=configure(mesh.material,atlas);
  }
}
