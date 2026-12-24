import * as T from 'three';
import source from '../blender/src/exterior-habitat-repositioned-bands.json' with {type:'json'};
import {fieldTexture} from './habitat-cladding.js';
import {exteriorRibMap,reliefDepth} from './exterior-rib-map.js';

const prefix='Habitat ring / ';
export const ribbonGold=new T.Color(0xd8b665);
export const capBandName='Habitat / repositioned cap ribbons';

function removeOriginalCaps(ring){
  const expected={'Service band':504,'Bronze':543};
  for(const [tag,count] of Object.entries(expected)){
    const mesh=ring.getObjectByName(prefix+tag),g=mesh.geometry;
    const p=g.attributes.position,uv=g.attributes[mesh.material.map.channel===1?'uv1':'uv'];
    const ids=g.index.array,kept=[];
    let removed=0,wall=0;
    for(let i=0;i<ids.length;i+=3){
      const face=[ids[i],ids[i+1],ids[i+2]];
      const active=face.every(v=>uv.getX(v)>.08);
      if(active&&face.some(v=>Math.abs(p.getY(v))>13.2))removed++;
      else{
        kept.push(...face);
        if(active)wall++;
      }
    }
    if(removed!==count||wall!==1704)throw Error('Unexpected original Habitat cap coverage '+tag);
    g.setIndex(new T.BufferAttribute(new ids.constructor(kept),1));
  }
}

function ribbonMaterial(palette){
  const {width,height,tone,heightField}=exteriorRibMap();
  const material=new T.MeshStandardMaterial({
    name:capBandName,color:0xffffff,vertexColors:true,side:T.DoubleSide,
    metalness:1,roughness:1,
    map:fieldTexture(tone,width,height,'Exterior Habitat rib pigment',true,true,0),
    bumpMap:fieldTexture(heightField,width,height,'Exterior Habitat rib relief',false,true,0),
    bumpScale:reliefDepth
  });
  // One batch retains both measured coating roughness and metal response.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float strapGold;\nvarying float strapGoldColor;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstrapGoldColor=strapGold;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying float strapGoldColor;')
      .replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= mix('+palette.light.roughness+','+palette.gold.roughness+',strapGoldColor);')
      .replace('#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor *= mix('+palette.light.metalness+','+palette.gold.metalness+',strapGoldColor);');
  };
  material.customProgramCacheKey=()=> 'Habitat repositioned band surface v1';
  return material;
}

export function relocateHabitatCapBands(ring,palette){
  removeOriginalCaps(ring);
  const points=[],uv=[],colors=[],gold=[];
  for(const part of source.parts){
    const isGold=part.material==='Service band';
    const color=isGold?ribbonGold:palette.light.color;
    for(const [i,tri] of part.triangles.entries()){
      for(const [j,v] of tri.entries()){
        const [x,y,z]=part.vertices[v];
        points.push(x,z,-y);
        uv.push(...part.uv[i][j]);
        colors.push(color.r,color.g,color.b);
        gold.push(Number(isGold));
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('strapGold',new T.Float32BufferAttribute(gold,1));
  geometry.setIndex(Array.from({length:points.length/3},(_,i)=>i));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,ribbonMaterial(palette));
  mesh.name=capBandName;
  ring.add(mesh);
}
