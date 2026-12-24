// Combine the evaluated exterior with the interactive cabin and hatch.
import * as T from 'three';
import {hatchSurface,installSlider} from './runabout-slider.js';
import {applyPanel} from './panel-texture.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {group,put} from './parts.js';
import {cockpitGlass} from './runabout-bow.js';
import {runabout as flightShip} from './runabout.js';

const RUNTIME=['Danube runabout cockpit furnishings','Danube aft crew living cabin','Port cabin hatch'];

function decode(text,Type,size){
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0));
  const values=new Type(bytes.buffer,bytes.byteOffset,bytes.byteLength/Type.BYTES_PER_ELEMENT);
  if(size!==undefined&&values.length!==size)throw Error('Unexpected surface array length');
  return values;
}

function paint(layer,channels,color){
  const {width,height}=layer;
  const n=width*height,ink=new Uint8Array(n*4);
  const pigments={r:[.009,.008,.011],g:[.009,.008,.011],b:[.36,.017,.011]};
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++)ink[i*4+k]=Math.round(color[k]*255);
    ink[i*4+3]=255;
  }
  for(const channel of channels){
    const mask=layer.channels[channel];
    const lengths=decode(mask.lengths,Uint32Array);
    const values=decode(mask.values,Uint8Array,lengths.length);
    let start=0;
    for(let i=0;i<lengths.length;i++){
      const end=start+lengths[i];
      if(end>n)throw Error('Paint mask exceeds its texture');
      if(values[i])for(let j=start;j<end;j++)for(let k=0;k<3;k++){
        const q=4*j+k;
        ink[q]=Math.round(T.MathUtils.lerp(ink[q],pigments[channel][k]*255,values[i]/255));
      }
      start=end;
    }
    if(start!==n)throw Error('Incomplete paint mask');
  }
  // Blender and WebGL data textures both start at the lower left.
  const map=new T.DataTexture(ink,width,height,T.RGBAFormat);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

function coating(name,def,layer,glass){
  if(name.startsWith('Runabout flight glass')||name==='Courier • smoked stern glazing')return glass;
  const {roughness,metalness,color,emission,strength}=def;
  const blue=name==='Runabout   /   blue nacelle lens';
  const mat=new T.MeshStandardMaterial({
    name:blue?'Runabout nacelle blue':name,
    color:new T.Color(...color),roughness,metalness,side:T.DoubleSide,
    emissive:new T.Color(...emission),emissiveIntensity:strength
  });
  if(def.panel){
    applyPanel(mat,def);
  }else if(def.paint){
    mat.map=paint(layer,def.paint,color);
    mat.color.setScalar(1);mat.userData.batchAttributes=['uv'];
  }
  return mat;
}

function geometry(piece){
  const {vertices,triangles}=piece;
  const data=new T.BufferGeometry();
  data.setAttribute('position',new T.BufferAttribute(decode(piece.points,Float32Array,vertices*3),3));
  const normal=Float32Array.from(decode(piece.normals,Int16Array,vertices*3),x=>x/32767);
  data.setAttribute('normal',new T.BufferAttribute(normal,3));
  if(piece.uv)data.setAttribute('uv',new T.BufferAttribute(decode(piece.uv,Float32Array,vertices*2),2));
  const indices=decode(piece.indices,vertices<=65535?Uint16Array:Uint32Array,triangles*3);
  if(indices.some(i=>i>=vertices))throw Error('Bad Danube triangle index');
  data.setIndex(new T.BufferAttribute(indices,1));
  return data;
}

export function surfaces(payload,coatings=new Map()){
  if(payload.format!=='danube-surface-1'||payload.parts.length!==payload.meshes)throw Error('Unknown Danube exterior');
  const root=group('Danube measured exterior'),glass=cockpitGlass();
  const names=new Set();
  let triangles=0;
  for(const {name,batches} of payload.parts){
    if(names.has(name)||RUNTIME.some(role=>name.startsWith(role+' / ')))throw Error('Duplicate '+name);
    names.add(name);
    const part=group(name);
    root.add(part);
    for(const piece of batches){
      const key=piece.material;
      if(!coatings.has(key))coatings.set(key,coating(key,payload.materials[key],payload.stencil,glass));
      if(payload.materials[key].panel&&!piece.uv)throw Error('Missing panel UV: '+name+' / '+key);
      const mesh=put(part,geometry(piece),coatings.get(key));
      mesh.name=key;
      triangles+=piece.triangles;
    }
  }
  if(triangles!==payload.triangles)throw Error('Missing Danube surface');
  return root;
}

function joinSurfaces(model){
  // Coordinates are already ship-local. Preserve the evaluated triangle
  // order per material, including every original seam and hard normal.
  const parts=new Map(),shell=group(model.name);
  model.traverse(o=>{
    if(!o.isMesh)return;
    if(!parts.has(o.material))parts.set(o.material,[]);
    parts.get(o.material).push(o.geometry);
  });
  for(const [mat,geos] of parts){
    const mesh=put(shell,mergeGeometries(geos),mat);
    mesh.name=model.name+' / '+mat.name;
    mesh.receiveShadow=true;mesh.castShadow=!mat.transparent;
  }
  return shell;
}

export function studyBuilder(payload){
  // All docked ships share the same evaluated exterior buffers.
  const coatings=new Map(),shell=joinSurfaces(surfaces(payload,coatings)),source=payload.source_sha256;
  const slider=hatchSurface(payload);
  const hatchModel=slider?surfaces(slider,coatings):null;
  return (palette,wall)=>{
    // Run the flight generator to keep its controls, collision callback order
    // and door animation. Discard all exterior groups before adding the import.
    const ship=flightShip(palette,wall);
    // The installed bow plate slopes below standing height between the front seats.
    // Keep the standing visitor aft of this strip while allowing the seated pilot pose.
    wall(-.24,-8.51,.24,-8.51,.02);
    const body=ship.body;
    for(const child of body.children.slice())if(!RUNTIME.includes(child.name))body.remove(child);
    if(body.children.length!==RUNTIME.length)throw Error('Missing flight cabin or door');
    const outside=shell.clone();
    for(const part of outside.children)if(part.material.transparent)part.material=cockpitGlass();
    body.add(outside);
    if(hatchModel)installSlider(ship,hatchModel);
    // The offline camera check requests the exact displayed WebGL scene.
    if(typeof globalThis.danubeRegistration==='function'){
      const anchor=outside.children[0];
      anchor.onAfterRender=(renderer,scene,camera)=>{
        globalThis.danubeRegistration(renderer,scene,camera,body);
        delete anchor.onAfterRender;
      };
    }
    body.userData.danubeSource=source;
    return ship;
  };
}
