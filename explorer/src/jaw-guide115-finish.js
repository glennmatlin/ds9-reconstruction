import * as T from 'three';
import {traySignature} from './dorsal-tray-finish.js';

const named=new Set(['Recessed triangular jaw shoulder','Jaw guide rail','Jaw seat frame']);
const alloys=['Recess','Bronze','Oxidized metal'];

export function collectJawGuides(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert();
  const sources=new Map(alloys.map(name=>[name,new Map()]));
  const counts={};
  docking.traverse(mesh=>{
    if(!mesh.isMesh||!named.has(mesh.name))return;
    const source=sources.get(mesh.material.name);
    if(!source)throw Error('Unexpected jaw guide carrier alloy');
    counts[mesh.name]=(counts[mesh.name]??0)+1;
    const local=mesh.geometry.attributes.position;
    const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const ids=g.index?.array??Array.from({length:local.count},(_,i)=>i);
    for(let i=0;i<ids.length;i+=3){
      const tri=Array.from(ids.slice(i,i+3)),key=traySignature(g,tri);
      if(source.has(key))throw Error('Duplicate jaw guide carrier');
      source.set(key,tri.map(id=>[Math.abs(local.getZ(id)),local.getY(id),1]));
    }
    g.dispose();
  });
  if(counts['Recessed triangular jaw shoulder']!==6||counts['Jaw guide rail']!==12||counts['Jaw seat frame']!==12)
    throw Error('Changed jaw guide carrier inventory');
  return sources;
}

function attach(g,source){
  const remaining=new Map(source),ids=g.index.array;
  const owners=new Int8Array(g.attributes.position.count).fill(-1),data=new Float32Array(owners.length*3);
  for(let i=0;i<ids.length;i+=3){
    const tri=Array.from(ids.slice(i,i+3)),key=traySignature(g,tri),values=remaining.get(key);
    const selected=Number(!!values);
    if(values)remaining.delete(key);
    else if(source.has(key))throw Error('Duplicate installed jaw guide face');
    for(const [j,id] of tri.entries()){
      if(owners[id]!==-1&&owners[id]!==selected)throw Error('Guide relief shares unrelated material vertices');
      owners[id]=selected;
      if(values)data.set(values[j],id*3);
    }
  }
  if(remaining.size)throw Error('Missing installed jaw guide triangles '+remaining.size);
  g.setAttribute('jawGuideCoord',new T.Float32BufferAttribute(data,3));
}

function configure(stock,palette){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  material.userData={...stock.userData,jawGuideFinish:true};
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(stock,shader,renderer);
    shader.uniforms.jawGuideAlloy={value:palette.hull.color};
    shader.uniforms.jawGuideRecess={value:palette.seam.color};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec3 jawGuideCoord;
        varying vec3 jawGuideField;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        jawGuideField=jawGuideCoord;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform vec3 jawGuideAlloy;
        uniform vec3 jawGuideRecess;
        varying vec3 jawGuideField;
        vec3 jawGuideNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }
        float guideSlotEdge(float u,float h,float a,float b){
          return max(max(a-u,u-b),abs(h)-.38);
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float guideU=jawGuideField.x;
        float guideH=abs(jawGuideField.y)-(33.55-guideU)*.402;
        float guideOuter=max(max(25.86-guideU,guideU-30.82),abs(guideH)-.635);
        float guideAA=clamp(max(fwidth(guideU),fwidth(guideH))*.5,.02,.18);
        float guideBody=1.0-smoothstep(-guideAA,guideAA,guideOuter);
        float guideSlotDistance=min(guideSlotEdge(guideU,guideH,26.12,27.37),
          min(guideSlotEdge(guideU,guideH,27.62,28.87),guideSlotEdge(guideU,guideH,29.12,30.37)));
        float guideSlot=1.0-smoothstep(-guideAA,guideAA,guideSlotDistance);
        float guideMask=guideBody*step(.5,jawGuideField.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(jawGuideAlloy,jawGuideRecess,guideSlot),guideMask);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float guideDepth=.24*guideMask*(1.0-guideSlot);
        vec2 guideGradient=vec2(dFdx(guideDepth),dFdy(guideDepth));
        if(guideMask>0.0)normal=jawGuideNormal(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,guideGradient,faceDirection);`);
  };
  material.customProgramCacheKey=()=>key+' / measured compact jaw guide field';
  return material;
}

export function finishJawGuides(docking,sources,palette){
  for(const [alloy,source] of sources){
    const mesh=docking.getObjectByName('Docking ring / '+alloy);
    if(!mesh||mesh.material.name!==alloy)throw Error('Missing compact jaw guide batch '+alloy);
    attach(mesh.geometry,source);
    mesh.material=configure(mesh.material,palette);
  }
}
