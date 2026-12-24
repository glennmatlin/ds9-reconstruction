import * as T from 'three';
import {mantleSocketSeats} from './mantle-socket-seats.js';

const MESH='Promenade and upper core / Recess';
const SLOPE=12.38/19.25;
const CELL=.025;
const ATTRIBUTE='mantleSocketCoord';
const MISSING=new Set(['0,4,1','0,4,2','1,4,0','1,4,1','1,4,2','1,4,3','6,4,2','12,4,2']);
const oldSites=()=>{
  const out=[];
  for(let p=0;p<18;p++)for(let row=0;row<5;row++)for(let col=-3;col<=3;col++){
    const hatch=p===8||p===16;
    if(hatch&&(row===2||row===3))continue;
    out.push([p,row,col,hatch]);
  }
  return out;
};

function oldCorners([panel,row,col,hatch]){
  const r=98.53+3.52*row,half=col%3===0?.46:.30;
  const a=panel*2*Math.PI/18+col*.041+(row%2?.006:-.006);
  const w=half/r,drop=hatch?.185:.385;
  const out=[];
  for(const theta of [a-w,a+w])for(const radius of [r-half,r+half]){
    out.push(new T.Vector3(radius*Math.cos(theta),-13+(radius-95.9)*SLOPE-drop,radius*Math.sin(theta)));
  }
  return out;
}

const bucket=p=>[Math.floor(p.x/CELL),Math.floor(p.y/CELL),Math.floor(p.z/CELL)];
const centroid=points=>points.reduce((sum,point)=>sum.add(point),new T.Vector3()).multiplyScalar(1/3);

function originalMarks(geometry){
  const position=geometry.getAttribute('position'),indices=geometry.index.array;
  const buckets=new Map();
  for(let i=0;i<indices.length;i+=3){
    const points=[...indices.slice(i,i+3)].map(j=>new T.Vector3().fromBufferAttribute(position,j));
    const middle=centroid(points);
    const r=Math.hypot(middle.x,middle.z);
    if(r<97||r>114||middle.y<-13||middle.y>0)continue;
    const key=bucket(middle).join(',');
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push({start:i,points});
  }
  const selected=new Set(),missing=new Set();
  for(const site of oldSites()){
    const corners=oldCorners(site);
    const found=[];
    for(const ids of [[0,1,2],[1,3,2]]){
      const wanted=ids.map(j=>corners[j]);
      const cell=bucket(centroid(wanted));
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
        const candidates=buckets.get([cell[0]+i,cell[1]+j,cell[2]+k].join(','))??[];
        for(const entry of candidates){
          if(wanted.every(point=>entry.points.some(other=>point.distanceToSquared(other)<.008**2))){
            found.push(entry.start);
          }
        }
      }
    }
    if(!found.length)missing.add(site.slice(0,3).join(','));
    else {
      if(found.length!==2||found.some(i=>selected.has(i)))throw Error('Ambiguous existing mantle port');
      for(const start of found)selected.add(start);
    }
  }
  if([...missing].some(key=>!MISSING.has(key))||selected.size!==2*(602-missing.size)){
    throw Error('The original mantle decoration no longer matches the surveyed courses');
  }
  return selected;
}

function geometryWithSockets(geometry){
  if(!geometry.index||Object.keys(geometry.attributes).sort().join(',')!=='normal,position'){
    throw Error('Unexpected mantle carrier geometry');
  }
  const selected=originalMarks(geometry);
  const position=Array.from(geometry.getAttribute('position').array);
  const normal=Array.from(geometry.getAttribute('normal').array);
  const data=new Array(position.length/3*4).fill(0);
  const indices=[];
  const original=geometry.index.array;
  for(let i=0;i<original.length;i+=3)if(!selected.has(i))indices.push(original[i],original[i+1],original[i+2]);
  for(const [,,,x,y,z,nx,ny,nz,r] of mantleSocketSeats){
    const n=new T.Vector3(nx,ny,nz).normalize();
    const p=new T.Vector3(x,y,z).addScaledVector(n,.132);
    const across=new T.Vector3(-z,0,x).normalize();
    across.addScaledVector(n,-n.dot(across)).normalize();
    const along=n.clone().cross(across);
    const start=position.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const corner=p.clone().addScaledVector(across,u*r).addScaledVector(along,v*r);
      position.push(corner.x,corner.y,corner.z);
      normal.push(n.x,n.y,n.z);
      data.push(u,v,1,r);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(position,3));
  result.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  result.setAttribute(ATTRIBUTE,new T.Float32BufferAttribute(data,4));
  result.setIndex(indices);
  result.computeBoundingBox();
  result.computeBoundingSphere();
  result.userData.mantleSocketCounts={removed:selected.size,inserted:mantleSocketSeats.length*2};
  return result;
}

const shaderField=`
varying vec4 mantleCoord;
uniform vec3 mantleRim;
uniform vec3 mantleLens;

float mantleRampSlope(float a,float b,float radius){
  float t=clamp((radius-a)/(b-a),0.0,1.0);
  return 6.0*t*(1.0-t)/(b-a);
}
float mantleLensMask(float radius){
  return 1.0-smoothstep(0.73,0.79,radius);
}
float mantleRimMask(float radius){
  return (1.0-mantleLensMask(radius))*(1.0-smoothstep(0.85,0.91,radius));
}
vec3 mantleRelief(vec3 normal,vec3 eyePosition){
  vec2 uv=mantleCoord.xy;
  float radius=length(uv);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec3 px=dFdx(eyePosition),py=dFdy(eyePosition);
  float determinant=dx.x*dy.y-dx.y*dy.x;
  if(abs(determinant)<1e-8||radius<1e-5)return normal;
  vec3 tangent=normalize((px*dy.y-py*dx.y)/determinant);
  vec3 bitangent=normalize((py*dx.x-px*dy.x)/determinant);
  float slope=(-0.022*mantleRampSlope(0.70,0.79,radius)
    -0.025*mantleRampSlope(0.78,0.88,radius)
    -0.022*mantleRampSlope(0.87,0.99,radius))/mantleCoord.w;
  return normalize(normal-slope*(tangent*uv.x+bitangent*uv.y)/radius);
}
`;

function materialWithSockets(source,rim){
  const material=source.clone();
  material.name=source.name;
  if(source.userData.batchAttributes?.length)throw Error('Unexpected existing recess shader attributes');
  material.onBeforeCompile=shader=>{
    shader.uniforms.mantleRim={value:rim.color.clone().multiplyScalar(.82)};
    shader.uniforms.mantleLens={value:source.color.clone().multiplyScalar(.75)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute vec4 ${ATTRIBUTE};
      varying vec4 mantleCoord;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        mantleCoord=${ATTRIBUTE};`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      ${shaderField}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(mantleCoord.z>0.5){
          float radius=length(mantleCoord.xy);
          if(radius>1.0)discard;
          diffuseColor.rgb=mix(diffuseColor.rgb,mantleRim,mantleRimMask(radius));
          diffuseColor.rgb=mix(diffuseColor.rgb,mantleLens,mantleLensMask(radius));
        }`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        if(mantleCoord.z>0.5){
          float radius=length(mantleCoord.xy);
          roughnessFactor=mix(0.58,0.42,mantleRimMask(radius));
          roughnessFactor=mix(roughnessFactor,0.36,mantleLensMask(radius));
        }`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        if(mantleCoord.z>0.5){
          float radius=length(mantleCoord.xy);
          metalnessFactor=mix(0.30,0.65,mantleRimMask(radius));
          metalnessFactor=mix(metalnessFactor,0.08,mantleLensMask(radius));
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(mantleCoord.z>0.5)normal=mantleRelief(normal,-vViewPosition);`);
  };
  material.customProgramCacheKey=()=>'Mantle socket impostors v1';
  return material;
}

// Install only after compact component batching and the retained passage cuts.
export function applyMantleSocketImpostors(core,palette){
  const target=core.getObjectByName(MESH);
  if(!target?.isMesh||target.material.name!=='Recess'||target.geometry.getAttribute(ATTRIBUTE)){
    throw Error('A fresh compact Recess mesh is required for mantle sockets');
  }
  const geometry=geometryWithSockets(target.geometry);
  const material=materialWithSockets(target.material,palette.light);
  target.geometry=geometry;
  target.material=material;
  return geometry.userData.mantleSocketCounts;
}
