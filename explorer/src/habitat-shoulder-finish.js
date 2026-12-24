import * as T from 'three';

const profile=[[276.56,20.7],[282.56,17.0],[286.23,13.165]];
const lengths=[0,Math.hypot(6,3.7),Math.hypot(6,3.7)+Math.hypot(3.67,3.835)];
const relief=.28;

export function shoulderFace(points){
  const sign=Math.sign(points[0][1]);
  if(!sign||points.some(p=>Math.sign(p[1])!==sign))return null;
  const levels=points.map(([x,y,z])=>profile.findIndex(([r,h])=>
    Math.abs(Math.hypot(x,z)-r)<.002&&Math.abs(Math.abs(y)-h)<.0001));
  if(levels.includes(-1))return null;
  const section=Math.min(...levels);
  if(Math.max(...levels)!==section+1)return null;
  const [a,b,c]=points.map(p=>new T.Vector3(...p));
  const normal=b.clone().sub(a).cross(c.clone().sub(a));
  const center=a.clone().add(b).add(c);
  if(normal.y*sign<=0||normal.x*center.x+normal.z*center.z<=0)return null;
  const angles=points.map(([x,,z])=>T.MathUtils.radToDeg(Math.atan2(-z,x)));
  const bearing=angles[0];
  const coords=angles.map((angle,i)=>[
    (angle+360*Math.round((bearing-angle)/360)+5)/60,
    (T.MathUtils.clamp(lengths[levels[i]]/lengths[2],.5/512,1-.5/512)+Number(sign>0))/2
  ]);
  return {section,sign,coords};
}

function attach(mesh){
  const {geometry}=mesh,{position}=geometry.attributes;
  const previous=Object.entries(geometry.attributes);
  if(geometry.attributes.shoulderUV||geometry.attributes.shoulderMask)
    throw Error('Duplicate Habitat shoulder field');
  const old=geometry.index.array,ids=new Uint32Array(old);
  const count=position.count,selected=new Map(),copies=[],uv=[],mask=[];
  const populations=[0,0,0,0];
  const point=id=>[position.getX(id),position.getY(id),position.getZ(id)];
  for(let i=0;i<old.length;i+=3){
    const corners=[old[i],old[i+1],old[i+2]];
    const face=shoulderFace(corners.map(point));
    if(!face)continue;
    populations[(face.sign>0?0:2)+face.section]++;
    for(const [j,oldId] of corners.entries()){
      const coordinate=face.coords[j];
      const bearing=T.MathUtils.radToDeg(Math.atan2(-position.getZ(oldId),position.getX(oldId)));
      const branch=Math.round((coordinate[0]-(bearing+5)/60)/6);
      const key=oldId+':'+branch;
      let keyIndex=selected.get(key);
      if(keyIndex===undefined){
        keyIndex=copies.length;
        selected.set(key,keyIndex);
        copies.push(oldId);
        uv.push(...coordinate);
        mask.push(1);
      }
      ids[i+j]=count+keyIndex;
    }
  }
  if(populations.some(n=>n!==288))throw Error('Unexpected shoulder carrier counts '+populations);
  const length=count+copies.length;
  for(const [name,a] of previous){
    const size=a.itemSize,arr=new a.array.constructor(length*size);
    arr.set(a.array);
    for(const [i,oldId] of copies.entries())
      arr.set(a.array.subarray(oldId*size,(oldId+1)*size),(count+i)*size);
    geometry.setAttribute(name,new T.BufferAttribute(arr,size,a.normalized));
  }
  const coordinates=new Float32Array(length*2);
  coordinates.set(uv,count*2);
  const selectedFaces=new Uint8Array(length);
  selectedFaces.set(mask,count);
  const Index=length<65535?Uint16Array:Uint32Array;
  geometry.setIndex(new T.BufferAttribute(new Index(ids),1));
  geometry.setAttribute('shoulderUV',new T.BufferAttribute(coordinates,2));
  geometry.setAttribute('shoulderMask',new T.BufferAttribute(selectedFaces,1));
}

const fragment=`
varying vec2 shoulderCoord;
flat varying float shoulderFaceMask;
uniform sampler2D shoulderMap;
vec3 shoulderSample(vec2 uv,vec2 dx,vec2 dy){
  float base=shoulderCoord.y>.5?.5:0.0;
  return textureGrad(shoulderMap,
    vec2(uv.x,clamp(uv.y,base+.5/1024.0,base+.5-.5/1024.0)),dx,dy).rgb;
}
vec3 shoulderPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
  vec3 r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1)*side;
  if(abs(det)<1e-10)return n;
  return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
}`;

export function finishHabitatShoulder(mesh,atlas){
  attach(mesh);
  const material=mesh.material,previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.userData.habitatShoulderFinish=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.shoulderMap={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 shoulderUV;
        attribute float shoulderMask;
        varying vec2 shoulderCoord;
        flat varying float shoulderFaceMask;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        shoulderCoord=shoulderUV;
        shoulderFaceMask=shoulderMask;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${fragment}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 shoulderDx=dFdx(shoulderCoord),shoulderDy=dFdy(shoulderCoord);
        vec3 shoulderTexel=shoulderSample(shoulderCoord,shoulderDx,shoulderDy);
        if(shoulderFaceMask>.5)diffuseColor.rgb*=shoulderTexel.r*(255.0/224.0);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 shoulderPosDx=dFdx(-vViewPosition),shoulderPosDy=dFdy(-vViewPosition);
        if(shoulderFaceMask>.5){
          vec2 shoulderGradient=${relief.toFixed(3)}*vec2(
            shoulderSample(shoulderCoord+shoulderDx,shoulderDx,shoulderDy).g-shoulderTexel.g,
            shoulderSample(shoulderCoord+shoulderDy,shoulderDx,shoulderDy).g-shoulderTexel.g);
          normal=shoulderPerturb(shoulderPosDx,shoulderPosDy,normal,shoulderGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' + Habitat shoulder atlas v1';
}
