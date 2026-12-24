import * as T from 'three';
import table from '../blender/src/s1a-belt-surfaces.json' with {type:'json'};
import {beltPNG} from './belt-edge-map-data.js';

const neutral=new Uint8Array([255,128,0,255]);
const [width,height]=table.size,[tileWidth,tileHeight]=table.tile,pad=table.pad;
export const beltParts=table.parts;

export function beltUV(x,y,z,section,course){
  const theta=(T.MathUtils.radToDeg(Math.atan2(z,x))+360)%360;
  const lo=30*section+(section%4===0?1.78:2.55);
  const hi=30*(section+1)-(section%4===3?1.78:3.49);
  const [r0,r1]=table.ranges[course];
  const t=T.MathUtils.clamp((theta-lo)/(hi-lo),0,1);
  const v=(Math.hypot(x,z)-r0)/(r1-r0);
  const col=course==='Dorsal'?0:1;
  return [(col*tileWidth+pad+t*(tileWidth-2*pad-1)+.5)/width,
    1-(section*tileHeight+pad+v*(tileHeight-2*pad-1)+.5)/height,1];
}

function signature(g,ids){
  const p=g.attributes.position,n=g.attributes.normal;
  return ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',')).join('/');
}

export function collectBeltEdges(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert(),faces=new Map();
  const point=new T.Vector3(),expected=new T.Vector3();
  for(const part of table.parts){
    const {section,course}=part;
    const hull=docking.getObjectByName('Docking ring hull section '+(section+1));
    const margin=part.part.startsWith('Bevel margin ');
    const mesh=margin?hull.children[0]:hull.getObjectByName(course+' bevel skin');
    if(!mesh?.isMesh||mesh.material.name!=='Titanium')throw Error('Missing outer belt carrier');
    const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const p=g.attributes.position;
    let ids=Array.from(g.index.array),vertices;
    if(margin){
      const strip=Number(part.part.split(' ').at(-1));
      ids=ids.slice(strip*144,(strip+1)*144);
      vertices=[...new Set(ids)].sort((a,b)=>a-b);
    }else vertices=Array.from({length:p.count},(_,i)=>i);
    if(ids.length!==part.triangles.length*3||vertices.length!==part.vertices.length)
      throw Error('Changed outer belt carrier topology');
    for(const k of part.kept){
      const corners=ids.slice(3*k,3*k+3);
      for(const [j,id] of corners.entries()){
        const canonical=part.triangles[k][j];
        point.fromBufferAttribute(p,id);
        expected.fromArray(part.vertices[canonical]);
        if(vertices[canonical]!==id||point.distanceTo(expected)>.002)
          throw Error('Changed exact outer belt triangle');
      }
      const key=signature(g,corners);
      if(faces.has(key))throw Error('Duplicate aperture edge carrier face');
      faces.set(key,{section,course});
    }
    g.dispose();
  }
  if(faces.size!==6232)throw Error('Changed aperture carrier face population');
  return faces;
}

function assign(g,source){
  const remaining=new Map(source),p=g.attributes.position,ids=g.index.array;
  const faceOwners=new Int16Array(ids.length/3),owners=new Int16Array(p.count).fill(-2);
  for(let i=0;i<ids.length;i+=3){
    const corners=Array.from(ids.slice(i,i+3)),key=signature(g,corners);
    const part=remaining.get(key);
    if(part)remaining.delete(key);
    const owner=part?2*part.section+Number(part.course==='Ventral'):-1;
    faceOwners[i/3]=owner;
    for(const vertex of corners){
      if(owners[vertex]===-2)owners[vertex]=owner;
      else if(owners[vertex]!==owner){
        if(owners[vertex]!==-1&&owner!==-1)throw Error('Overlapping aperture sectors');
        owners[vertex]=-1;
      }
    }
  }
  if(remaining.size)throw Error('Missing exact outer belt faces after passages: '+remaining.size);
  // The passage cutters share a few exact positions across a material
  // boundary. Split only their corner records to keep the adjacent surface
  // neutral. All old triangle positions, normals and other attributes remain
  // bit-identical, including the earlier dorsal and fixture material fields.
  const duplicates=new Map(),replacement=Uint32Array.from(ids);
  const target=[];
  for(let i=0;i<ids.length;i++){
    const owner=faceOwners[Math.floor(i/3)],vertex=ids[i];
    if(owner<0||owners[vertex]===owner)continue;
    const key=vertex+'/'+owner;
    if(!duplicates.has(key)){
      duplicates.set(key,p.count+target.length);
      target.push({vertex,owner});
    }
    replacement[i]=duplicates.get(key);
  }
  if(target.length){
    const count=p.count+target.length;
    for(const [name,attribute] of Object.entries(g.attributes)){
      const size=attribute.itemSize,values=new attribute.array.constructor(count*size);
      values.set(attribute.array);
      for(const [i,part] of target.entries())
        values.set(attribute.array.slice(part.vertex*size,(part.vertex+1)*size),(p.count+i)*size);
      const copy=new T.BufferAttribute(values,size,attribute.normalized);
      copy.name=attribute.name;copy.setUsage(attribute.usage);
      g.setAttribute(name,copy);
    }
    g.setIndex(new T.BufferAttribute(count<65535?Uint16Array.from(replacement):replacement,1));
  }
  const coordinates=new Float32Array((p.count+target.length)*3);
  for(let i=0;i<p.count+target.length;i++){
    const {owner,vertex}=i<p.count?{owner:owners[i],vertex:i}:target[i-p.count];
    if(owner<0)continue;
    const section=Math.floor(owner/2),course=owner%2?'Ventral':'Dorsal';
    coordinates.set(beltUV(p.getX(vertex),p.getY(vertex),p.getZ(vertex),section,course),i*3);
  }
  g.setAttribute('beltEdgeUv',new T.Float32BufferAttribute(coordinates,3));
}

export function beltAtlas(){
  let texture;
  if(typeof document==='undefined')texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;
    const context=canvas.getContext('2d');context.fillStyle='rgb(255,128,0)';context.fillRect(0,0,1,1);
    texture=new T.Texture(canvas);texture.userData.beltImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+beltPNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Changed aperture atlas dimensions');
      texture.image=image;texture.userData.beltImageReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Outer docking aperture edge atlas';
  texture.wrapS=T.ClampToEdgeWrapping;texture.wrapT=T.ClampToEdgeWrapping;
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function configure(material,atlas){
  const prior=material.onBeforeCompile.bind(material),cache=material.customProgramCacheKey();
  material.userData.beltEdgeFinish=true;
  material.onBeforeCompile=shader=>{
    prior(shader);
    shader.uniforms.beltAtlas={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 beltEdgeUv; varying vec3 beltCoord;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nbeltCoord=beltEdgeUv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 beltCoord;
        uniform sampler2D beltAtlas;
        vec3 beltNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <roughnessmap_fragment>',`
        vec2 beltDx=dFdx(beltCoord.xy),beltDy=dFdy(beltCoord.xy);
        float beltHeight=0.0;
        if(beltCoord.z>0.5){
          vec3 sampleBelt=textureGrad(beltAtlas,beltCoord.xy,beltDx,beltDy).rgb;
          diffuseColor.rgb*=sampleBelt.r;
          beltHeight=.085*(sampleBelt.g-.5);
        }
        #include <roughnessmap_fragment>`)
      .replace('#include <clearcoat_normal_fragment_begin>',`
        vec2 beltGradient=vec2(dFdx(beltHeight),dFdy(beltHeight));
        if(beltCoord.z>0.5)normal=beltNormal(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,beltGradient,faceDirection);
        #include <clearcoat_normal_fragment_begin>`);
  };
  material.customProgramCacheKey=()=>cache+' / aperture edge atlas v1';
}

export function finishBeltEdges(docking,faces,material){
  const mesh=docking.getObjectByName('Docking ring / Titanium');
  if(!mesh?.isMesh||mesh.material.name!=='Titanium'||!material||mesh.geometry.attributes.beltEdgeUv)
    throw Error('Missing outer aperture Titanium batch');
  assign(mesh.geometry,faces);
  configure(material,beltAtlas());
  mesh.material=material;
}
