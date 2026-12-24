import * as T from 'three';
import {traySignature} from './dorsal-tray-finish.js';

export const goldCastingGain={
  'Oxidized metal':[1.42,1.04,.55],
  'Pale alloy':[1,.92,.76]
};
const names=new Set(['Service lines','Manifold and struts','Tie plates','Recessed tie plates']);
const count={'Oxidized metal':6960,'Pale alloy':3360};

export function collectGoldCastings(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert();
  const owners=new Map(Object.keys(count).map(name=>[name,new Set()]));
  for(let section=0;section<12;section++){
    const shell=docking.getObjectByName('Docking ring hull section '+(section+1));
    for(const course of ['Dorsal','Ventral']){
      const recess=shell.getObjectByName(course+' recesses');
      recess.traverse(mesh=>{
        if(!mesh.isMesh||!names.has(mesh.name))return;
        const faces=owners.get(mesh.material.name);
        if(!faces)throw Error('Unexpected internal gold casting '+mesh.name);
        const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
        const ids=g.index.array;
        for(let i=0;i<ids.length;i+=3){
          const key=traySignature(g,Array.from(ids.slice(i,i+3)));
          if(faces.has(key))throw Error('Repeated gold casting triangle');
          faces.add(key);
        }
        g.dispose();
      });
    }
  }
  for(const [name,faces] of owners){
    if(faces.size!==count[name])throw Error('Changed gold casting face inventory '+name+' '+faces.size);
  }
  return owners;
}

function enroll(g,source){
  const remaining=new Set(source),ids=g.index.array;
  const marks=new Int8Array(g.attributes.position.count).fill(-1);
  for(let i=0;i<ids.length;i+=3){
    const corners=Array.from(ids.slice(i,i+3)),key=traySignature(g,corners);
    const active=Number(remaining.delete(key));
    if(!active&&source.has(key))throw Error('Repeated batched gold casting triangle');
    for(const index of corners){
      if(marks[index]>=0&&marks[index]!==active)throw Error('Gold casting mask shares unrelated stock vertex');
      marks[index]=active;
    }
  }
  if(remaining.size)throw Error('Missing gold casting triangles after cuts '+remaining.size);
  const tag=Uint8Array.from(marks,x=>Math.max(0,x));
  g.setAttribute('goldCastingTag',new T.Uint8BufferAttribute(tag,1));
}

function configure(material,kind){
  const before=material.onBeforeCompile.bind(material),cache=material.customProgramCacheKey();
  const strength={value:1},gain=new T.Vector3(...goldCastingGain[kind]);
  material.userData.goldCastingStrength=strength;
  material.onBeforeCompile=(shader,renderer)=>{
    before(shader,renderer);
    shader.uniforms.goldCastingStrength=strength;
    shader.uniforms.goldCastingGain={value:gain};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float goldCastingTag; flat varying float goldCastingMask;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ngoldCastingMask=goldCastingTag;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform vec3 goldCastingGain; uniform float goldCastingStrength; flat varying float goldCastingMask;')
      .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.0),goldCastingGain,goldCastingMask*goldCastingStrength);');
  };
  material.customProgramCacheKey=()=>cache+'|Gold tray casting pigment '+kind+' v1';
}

export function finishGoldCastings(docking,source){
  for(const [kind,faces] of source){
    const mesh=docking.getObjectByName('Docking ring / '+kind);
    if(!mesh||mesh.material.name!==kind)throw Error('Missing actual gold casting batch '+kind);
    enroll(mesh.geometry,faces);
    const material=mesh.material.userData.rimGrilleFinish?mesh.material:mesh.material.clone();
    configure(material,kind);
    mesh.material=material;
  }
}
