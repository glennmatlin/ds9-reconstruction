import * as T from 'three';
import {ribbonGold} from './habitat-band-caps.js';
import {exteriorRibMap} from './exterior-rib-map.js';

const prefix='Habitat ring / ';
const cladding='Habitat residential cladding',tags=[cladding,'Bronze','Service band'];
const pale=new T.Color(0xbfb7a7);
const quiet=new T.Color(0x998e84).multiplyScalar(1.10);
const rad=Math.PI/180;
const uvName='shiftedWallUV',kindName='shiftedWallKind';

function materialField(){
  const {width,height,tone,heightField}=exteriorRibMap();
  const rgba=new Uint8Array(width*height*4);
  for(let i=0;i<tone.length;i++){
    rgba[i*4]=tone[i];
    rgba[i*4+1]=heightField[i];
    rgba[i*4+3]=255;
  }
  const map=new T.DataTexture(rgba,width,height,T.RGBAFormat);
  map.name='Shifted Habitat wall rib pigment and relief';
  map.colorSpace=T.NoColorSpace;
  map.wrapS=T.ClampToEdgeWrapping;
  map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function oldWall(geometry,ids){
  const uv=geometry.attributes.uv1??geometry.attributes.uv;
  return ids.every(id=>uv.getX(id)>=56.5/512-1e-6&&uv.getX(id)<=163.5/512+1e-6);
}

function bronzeCourse(points){
  if(!points.every(p=>p.y>=6.975-1e-5&&p.y<=7.625+1e-5))return false;
  const mid=points[0].clone().add(points[1]).add(points[2]).divideScalar(3);
  const outside=Math.hypot(mid.x,mid.z)>260.56;
  const radius=outside?289.26:231.86;
  if(!points.every(p=>Math.abs(Math.hypot(p.x,p.z)-radius)<.07))return false;
  const normal=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]));
  const facing=(normal.x*mid.x+normal.z*mid.z)*(outside?1:-1);
  return facing>.25*normal.length()*Math.hypot(mid.x,mid.z);
}

export function wallKind(tag,geometry,ids,points){
  if(tag===cladding)return 1;
  if(oldWall(geometry,ids))return 2;
  return tag==='Bronze'&&bronzeCourse(points)?1:0;
}

function attach(mesh,tag){
  const g=mesh.geometry,position=g.attributes.position,old=g.index.array;
  const previous=Object.entries(g.attributes),count=position.count,ids=new Uint32Array(old.length);
  const slots=Array.from({length:count},()=>new Map());
  const uv=[],kind=[],copies=[],counts={wall:0,old:0};
  const point=id=>new T.Vector3().fromBufferAttribute(position,id);
  for(let i=0;i<old.length;i+=3){
    const face=[old[i],old[i+1],old[i+2]],points=face.map(point);
    const selected=wallKind(tag,g,face,points);
    if(selected===1)counts.wall++;
    if(selected===2)counts.old++;
    if(selected&&points.some(p=>Math.abs(p.y)>13.2001))throw Error('Shifted mask left occupied wall');
    const angles=points.map(p=>Math.atan2(-p.z,p.x)/rad),base=angles[0];
    const outer=points.reduce((sum,p)=>sum+Math.hypot(p.x,p.z),0)/3>260.56;
    const slope=Math.hypot(1,(outer?6.7:5.7)/7);
    for(let j=0;j<3;j++){
      const oldId=face[j],p=points[j],branch=selected?Math.round((base-angles[j])/360):0;
      const key=selected+':'+branch;
      let id=slots[oldId].get(key);
      if(id===undefined){
        id=slots[oldId].size?count+copies.length:oldId;
        if(id>=count)copies.push(oldId);
        slots[oldId].set(key,id);
        kind[id]=selected;
        uv[id*2]=selected?(angles[j]+360*branch)/30:0;
        const y=Math.abs(p.y);
        uv[id*2+1]=selected?Math.sign(p.y)*(Math.min(10,y)+slope*Math.max(0,y-10))/1.65:0;
      }
      ids[i+j]=id;
    }
  }
  const expected=tag===cladding?[26902,0]:tag==='Bronze'?[3420,1704]:[0,1704];
  if(counts.wall!==expected[0]||counts.old!==expected[1])throw Error('Unexpected wall mask '+tag+' '+JSON.stringify(counts));
  const length=count+copies.length;
  for(const [name,a] of previous){
    const size=a.itemSize,array=new a.array.constructor(length*size);
    array.set(a.array);
    for(const [i,oldId] of copies.entries())array.set(a.array.subarray(oldId*size,(oldId+1)*size),(count+i)*size);
    g.setAttribute(name,new T.BufferAttribute(array,size,a.normalized));
  }
  const Index=length<65535?Uint16Array:Uint32Array;
  g.setIndex(new T.BufferAttribute(new Index(ids),1));
  g.setAttribute(uvName,new T.BufferAttribute(new Float32Array(Array.from({length:length*2},(_,i)=>uv[i]??0)),2));
  g.setAttribute(kindName,new T.Uint8BufferAttribute(Array.from({length},(_,i)=>kind[i]??0),1));
  return {...counts,copies:copies.length};
}

const fragment=`
varying vec2 shiftedWallCoord;
flat varying float shiftedWallTag;
uniform sampler2D shiftedWallAtlas;
uniform vec3 shiftedWallGold;
uniform vec3 shiftedWallPale;
uniform vec3 shiftedWallQuiet;
uniform vec3 shiftedWallPaleBase;
uniform bool shiftedWallSolid;
vec3 shiftedWallPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
  vec3 r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1)*side;
  if(abs(det)<1e-10)return n;
  return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
}
`;

function coat(material,map){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  const denominator=material.color;
  const ratio=target=>new T.Vector3(target.r/denominator.r,target.g/denominator.g,target.b/denominator.b);
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.shiftedWallAtlas={value:map};
    shader.uniforms.shiftedWallGold={value:ribbonGold};
    shader.uniforms.shiftedWallPale={value:ratio(pale)};
    shader.uniforms.shiftedWallQuiet={value:quiet};
    shader.uniforms.shiftedWallPaleBase={value:pale};
    shader.uniforms.shiftedWallSolid={value:material.name===cladding};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 shiftedWallUV;
        attribute float shiftedWallKind;
        varying vec2 shiftedWallCoord;
        flat varying float shiftedWallTag;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        shiftedWallCoord=shiftedWallUV;
        shiftedWallTag=shiftedWallKind;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${fragment}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 shiftedWallDx=dFdx(shiftedWallCoord),shiftedWallDy=dFdy(shiftedWallCoord);
        float shiftedWallDelta=(fract(shiftedWallCoord.x)-.5)*30.0;
        bool shiftedWallActive=shiftedWallTag==1.0&&abs(shiftedWallDelta)<.8;
        float shiftedWallSector=mod(floor(shiftedWallCoord.x),4.0);
        vec2 shiftedRibUV=vec2((56.5+107.0*(shiftedWallDelta+.8)/1.6)/512.0,shiftedWallCoord.y);
        vec2 shiftedRibDx=vec2(shiftedWallDx.x*30.0*107.0/1.6/512.0,shiftedWallDx.y);
        vec2 shiftedRibDy=vec2(shiftedWallDy.x*30.0*107.0/1.6/512.0,shiftedWallDy.y);
        vec2 shiftedRib=textureGrad(shiftedWallAtlas,shiftedRibUV,shiftedRibDx,shiftedRibDy).rg;
        if(shiftedWallTag==2.0)diffuseColor.rgb=shiftedWallQuiet;
        bool shiftedGold=shiftedWallSector==1.0||shiftedWallSector==2.0;
        bool shiftedSilverWall=shiftedWallActive&&shiftedWallSolid&&!shiftedGold;
        if(shiftedWallActive){
          diffuseColor.rgb=shiftedRib.r*(shiftedGold?shiftedWallGold:diffuseColor.rgb*shiftedWallPale);
          if(shiftedSilverWall)diffuseColor.rgb=shiftedRib.r*shiftedWallPaleBase;
        }`)
      .replace('#include <normal_fragment_maps>',`vec3 shiftedWallBeforeMaps=normal;
        #include <normal_fragment_maps>
        vec3 shiftedPosDx=dFdx(-vViewPosition),shiftedPosDy=dFdy(-vViewPosition);
        if(shiftedWallTag==2.0)normal=shiftedWallBeforeMaps;
        if(shiftedWallActive){
          if(shiftedGold||shiftedSilverWall)normal=shiftedWallBeforeMaps;
          vec2 shiftedGradient=.24*vec2(
            textureGrad(shiftedWallAtlas,shiftedRibUV+shiftedRibDx,shiftedRibDx,shiftedRibDy).g-shiftedRib.g,
            textureGrad(shiftedWallAtlas,shiftedRibUV+shiftedRibDy,shiftedRibDx,shiftedRibDy).g-shiftedRib.g);
          normal=shiftedWallPerturb(shiftedPosDx,shiftedPosDy,normal,shiftedGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' + Shifted Habitat wall bands 114';
  material.userData.shiftedHabitatWallBands=true;
  material.needsUpdate=true;
}

export function finishShiftedHabitatWallBands(ring){
  const map=materialField(),report={};
  for(const tag of tags){
    const mesh=ring.getObjectByName(prefix+tag);
    if(!mesh?.isMesh||mesh.material.userData.shiftedHabitatWallBands)throw Error('Unexpected shifted band stock '+tag);
    report[tag]=attach(mesh,tag);
    coat(mesh.material,map);
  }
  return report;
}
