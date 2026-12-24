import * as T from 'three';
import {apronMapDimensions,apronMapPNG} from './pylon-apron-map-data.js';
import {platePigment116} from './pylon-plate116-finish.js';

function key(geometry,ids){
  const {position,normal}=geometry.attributes;
  return ids.map(i=>[position.getX(i),position.getY(i),position.getZ(i),
    normal.getX(i),normal.getY(i),normal.getZ(i)].join(',')).join('/');
}

function acceptsFace(geo,ids){
  const p=geo.attributes.position;
  const v=ids.map(id=>new T.Vector3().fromBufferAttribute(p,id));
  const h=v.map(a=>Math.abs(a.y));
  if(Math.max(...h)<19||Math.min(...h)>64)return false;
  const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
  return n.lengthSq()>1e-15&&n.normalize().x>.45;
}

// The precise exposed foot faces alone carry the pattern into the batch.
// The underlying pressure blade, fin, lid and collar remain separate stock.
export function collectPylonCarrier(pylons,accepts){
  pylons.updateWorldMatrix(true,true);
  const result=new Map();
  for(const axis of pylons.children){
    const inverse=axis.matrixWorld.clone().invert();
    const records=new Map();
    axis.traverse(mesh=>{
      if(!mesh.isMesh||mesh.name!=='Flared pylon foot')return;
      if(mesh.material.name!=='Titanium')throw Error('Unexpected apron carrier');
      const geo=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
      const ids=geo.index.array;
      for(let i=0;i<ids.length;i+=3){
        const tri=Array.from(ids.slice(i,i+3));
        if(!accepts(geo,tri))continue;
        const id=key(geo,tri);
        records.set(id,(records.get(id)??0)+1);
      }
      geo.dispose();
    });
    result.set(axis.name,records);
  }
  return result;
}

export function tagPylonCarrier(mesh,records,attribute){
  const {geometry:g}=mesh,ids=g.index.array;
  const remaining=new Map(records),tags=new Uint8Array(g.attributes.position.count).fill(255);
  let count=0;
  for(let i=0;i<ids.length;i+=3){
    const tri=Array.from(ids.slice(i,i+3)),signature=key(g,tri);
    const left=remaining.get(signature)??0;
    if(!left&&records.has(signature))throw Error('Ambiguous apron stock triangle');
    const value=left>0?1:0;
    if(value){
      if(left===1)remaining.delete(signature);
      else remaining.set(signature,left-1);
      count++;
    }
    for(const v of tri){
      if(tags[v]!==255&&tags[v]!==value)throw Error('Apron shares an unselected vertex');
      tags[v]=value;
    }
  }
  if(remaining.size||!count||tags.some(v=>v===255))throw Error('Incomplete apron stock');
  g.setAttribute(attribute,new T.Uint8BufferAttribute(tags,1));
  return count;
}

export function collectPylonApron(pylons){
  return collectPylonCarrier(pylons,acceptsFace);
}

let atlas;
function texture(){
  if(atlas)return atlas;
  if(typeof document==='undefined'){
    atlas=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1,T.RGBAFormat);
  }else{
    const [width,height]=apronMapDimensions;
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(128,128,128)';
    context.fillRect(0,0,width,height);
    atlas=new T.Texture(canvas);
    atlas.userData.pylonApronReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+apronMapPNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Wrong apron map dimensions');
      atlas.image=image;
      atlas.userData.pylonApronReady=true;
      atlas.needsUpdate=true;
    });
  }
  atlas.name='Pylon / measured apron joints';
  atlas.colorSpace=T.NoColorSpace;
  atlas.flipY=true;
  atlas.wrapS=atlas.wrapT=T.ClampToEdgeWrapping;
  atlas.generateMipmaps=true;
  atlas.magFilter=T.LinearFilter;
  atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.needsUpdate=true;
  return atlas;
}

function configure(stock){
  const material=stock.clone(),previous=stock.onBeforeCompile,cache=stock.customProgramCacheKey();
  material.userData.pylonApronFinish=true;
  material.userData.pylonFoot116Finish=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    shader.uniforms.pylonApronAtlas={value:texture()};
    shader.uniforms.pylonFoot116Atlas={value:platePigment116('foot')};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute float pylonApronTag;
        flat varying float apronBody;
        varying vec2 apronUv;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        apronBody=pylonApronTag;
        apronUv=vec2(0.5-position.z/240.0,0.5+position.y/128.0);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        flat varying float apronBody;
        varying vec2 apronUv;
        uniform sampler2D pylonApronAtlas;
        uniform sampler2D pylonFoot116Atlas;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(apronBody>0.5){
          vec3 gain=1.0+(255.0*texture2D(pylonApronAtlas,apronUv).rgb-128.0)/127.0;
          diffuseColor.rgb*=gain;
          diffuseColor.rgb*=1.0+texture2D(pylonFoot116Atlas,apronUv).rgb-128.0/255.0;
        }`);
  };
  material.customProgramCacheKey=()=>cache+' / measured pylon apron v1 / upper foot 116';
  return material;
}

export function finishPylonApron(pylons,carriers){
  const reports={},materials=new Map();
  for(const axis of pylons.children){
    const source=carriers.get(axis.name),mesh=axis.children.find(o=>o.isMesh&&o.material.name==='Titanium');
    if(!source?.size||!mesh)throw Error('Missing pylon apron batch: '+axis.name);
    reports[axis.name]=tagPylonCarrier(mesh,source,'pylonApronTag');
    if(!materials.has(mesh.material))materials.set(mesh.material,configure(mesh.material));
    mesh.material=materials.get(mesh.material);
  }
  return reports;
}
