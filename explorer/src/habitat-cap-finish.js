import * as T from 'three';
import {capsPNG} from './habitat-cap-map-data.js';
import {armorMarksPNG} from './habitat-armor-map-data.js';
import {habitatShoulderPNG} from './habitat-shoulder113-map-data.js';
import {finishHabitatShoulder} from './habitat-shoulder-finish.js';

export const capMaterialNames = ['Titanium','Pale alloy','Oxidized metal','Bronze'];
export const capFamily = Object.freeze({cap:1,plate:2,backing:3,slot:4,button:5,armor:6});
export const capBumpDepth = .10;
const paleFanPigment = 1.45;
const prefix = 'Habitat ring / ';
const yTolerance = .0002;
const radialTolerance = .10;
const atlasWidth = 4096, atlasHeight = 1024;
const neutral = new Uint8Array([224,128,0,255]);

function at(value,height){
  return Math.abs(value-height)<yTolerance;
}
function between(values,lo,hi,tolerance){
  return values.every(v=>v>=lo-tolerance && v<=hi+tolerance);
}
function inCourse(ys,lo,hi){
  return between(ys,lo,hi,yTolerance) && ys.some(y=>at(y,lo)||at(y,hi));
}

// The central cap and the old raised insert families occupy distinct heights.
// Keep the actual well walls and other metal fittings outside these masks.
export function habitatCapFace(material,points){
  const sign=Math.sign(points[0][1]);
  if(!sign || points.some(p=>Math.sign(p[1])!==sign))return null;
  const ys=points.map(p=>Math.abs(p[1]));
  const rs=points.map(([x,,z])=>Math.hypot(x,z));
  let family=0,top=false;
  if(material==='Titanium' && ys.every(y=>at(y,20.7)) && between(rs,244.56,276.56,radialTolerance)){
    family=capFamily.cap;top=true;
  }else if((material==='Titanium'||material==='Pale alloy') && inCourse(ys,20.905,21.555) &&
      between(rs,246.26,274.86,radialTolerance)){
    family=capFamily.plate;top=ys.every(y=>at(y,21.555));
  }else if(material==='Oxidized metal' && ys.every(y=>at(y,21.0)) &&
      between(rs,245.76,275.36,radialTolerance)){
    family=capFamily.backing;top=true;
  }else if(material==='Oxidized metal' && inCourse(ys,21.52,21.78) &&
      between(rs,250.56,266.56,radialTolerance)){
    family=capFamily.slot;top=ys.every(y=>at(y,21.78));
  }else if(material==='Bronze' && inCourse(ys,21.74,22.02) &&
      between(rs,251.96,264.26,radialTolerance)){
    family=capFamily.button;top=ys.every(y=>at(y,22.02));
  }
  if(!family)return null;
  const legacy=family===capFamily.slot||family===capFamily.button;
  // 1-4 are dorsal, 5-8 ventral. Odd tags are outward top faces; the
  // legacy families use tags 3/4 and 7/8, so only these read the B channel.
  const tag=(sign<0?4:0)+(legacy?2:0)+(top?1:2);
  return {family,tag};
}

// The rebuilt plate peaks are separated from the original cap and lower
// chamfers. Mark the same outward flat faces as the saved Blender armor.
// The filtered atlas is neutral over the border strips.
export function habitatArmorFace(material,points){
  if(material!=='Titanium')return null;
  const sign=Math.sign(points[0][1]);
  const levels=sign>0?[20.98,21.22,21.25,21.34]:[-20.98,-21.15,-21.27];
  if(!levels.some(y=>points.every(p=>at(p[1],y))))return null;
  if(!between(points.map(([x,,z])=>Math.hypot(x,z)),245.9,275.5,radialTolerance))return null;
  const [a,b,c]=points.map(p=>new T.Vector3(...p));
  if(b.sub(a).cross(c.sub(a)).y*sign<=0)return null;
  return {family:capFamily.armor,tag:sign>0?9:13};
}

export function habitatCapUV(x,y,z,nearBearing,armor=false){
  const bearing=T.MathUtils.radToDeg(Math.atan2(-z,x));
  const continuous=bearing+360*Math.round((nearBearing-bearing)/360);
  const v=T.MathUtils.clamp((Math.hypot(x,z)-244.56)/32,0,1);
  return [(continuous+(armor?15:5))/60,(v+Number(y>0))/2];
}

// This preserves every existing position, normal, strap UV and index winding.
// Duplicate a vertex only when its incident stock faces require different
// face tags or the other end of the unwrapped angular strip.
function capAttributes(mesh,material,physicalArmor){
  const {geometry}=mesh,{position}=geometry.attributes;
  const oldIds=geometry.index.array,previous=Object.entries(geometry.attributes);
  const count=position.count;
  const ids=new Uint32Array(oldIds.length);
  const slots=Array.from({length:count},()=>new Map());
  const tags=new Uint8Array(count+ids.length),uv=new Float32Array(2*(count+ids.length));
  const copies=[];
  const point=id=>[position.getX(id),position.getY(id),position.getZ(id)];
  const counts={};
  for(let i=0;i<oldIds.length;i+=3){
    const corners=[oldIds[i],oldIds[i+1],oldIds[i+2]];
    const points=corners.map(point),hit=habitatCapFace(material,points);
    const selection=physicalArmor&&hit?.family!==capFamily.cap?habitatArmorFace(material,points):hit;
    const tag=selection?.tag??0;
    if(selection)counts[selection.family]=(counts[selection.family]??0)+1;
    const center=T.MathUtils.radToDeg(Math.atan2(-points.reduce((s,p)=>s+p[2],0),points.reduce((s,p)=>s+p[0],0)));
    for(const [j,oldId] of corners.entries()){
      const [u,v]=tag?habitatCapUV(...points[j],center,selection.family===capFamily.armor):[0,0];
      const principal=T.MathUtils.radToDeg(Math.atan2(-points[j][2],points[j][0]));
      const angleBranch=tag?Math.round((center-principal)/360):0;
      const key=tag*4+angleBranch+1;
      let newId=slots[oldId].get(key);
      if(newId===undefined){
        newId=slots[oldId].size?count+copies.length:oldId;
        if(newId>=count)copies.push(oldId);
        slots[oldId].set(key,newId);
        tags[newId]=tag;
        uv.set([u,v],2*newId);
      }
      ids[i+j]=newId;
    }
  }
  if(!Object.keys(counts).length)return null;
  const length=count+copies.length;
  for(const [name,a] of previous){
    const size=a.itemSize,arr=new a.array.constructor(length*size);
    arr.set(a.array);
    for(const [i,oldId] of copies.entries()){
      arr.set(a.array.subarray(oldId*size,(oldId+1)*size),(count+i)*size);
    }
    geometry.setAttribute(name,new T.BufferAttribute(arr,size,a.normalized));
  }
  const Index=length<65535?Uint16Array:Uint32Array;
  geometry.setIndex(new T.BufferAttribute(new Index(ids),1));
  geometry.setAttribute('capKind',new T.Uint8BufferAttribute(tags.slice(0,length),1));
  geometry.setAttribute('capUv',new T.BufferAttribute(uv.slice(0,length*2),2));
  return {counts,copies:copies.length};
}

// Reserve the actual texture dimensions before decoding the embedded PNG.
// Three uploads immutable WebGL texture storage at first use, so resizing
// an already uploaded 1x1 placeholder can corrupt the later image upload.
export function capAtlasTexture(png=capsPNG,name='Habitat cap pigment and relief'){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=atlasWidth;canvas.height=atlasHeight;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(224,128,0)';
    context.fillRect(0,0,atlasWidth,atlasHeight);
    texture=new T.Texture(canvas);
    texture.userData.habitatCapImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+png,image=>{
      if(image.width!==atlasWidth||image.height!==atlasHeight)throw Error('Habitat cap atlas dimensions changed');
      texture.image=image;texture.userData.habitatCapImageReady=true;texture.needsUpdate=true;
    });
  }
  texture.name=name;
  texture.wrapS=T.RepeatWrapping;
  texture.wrapT=T.ClampToEdgeWrapping;
  texture.flipY=true;
  texture.colorSpace=T.NoColorSpace;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

const fragment = `
varying vec2 habitatCapCoord;
flat varying float habitatCapTag;
uniform sampler2D habitatCapMap;
uniform sampler2D habitatArmorMarksMap;
uniform vec3 habitatCapTitanium;
vec2 habitatCapSampleUV(vec2 uv) {
  float base = mod(habitatCapTag-1.0,8.0) > 3.5 ? 0.0 : 0.5;
  return vec2(uv.x, clamp(uv.y, base+0.5/${atlasHeight}.0, base+0.5-0.5/${atlasHeight}.0));
}
vec3 habitatCapSample(vec2 uv, vec2 dx, vec2 dy) {
  vec2 sampleUV = habitatCapSampleUV(uv);
  if(habitatCapTag > 8.5) return textureGrad(habitatArmorMarksMap, sampleUV, dx, dy).rgb;
  return textureGrad(habitatCapMap, sampleUV, dx, dy).rgb;
}
vec3 habitatCapPerturb(vec3 dx, vec3 dy, vec3 n, vec2 gradient, float side) {
  if(length(dx)<1e-8 || length(dy)<1e-8) return n;
  dx=normalize(dx); dy=normalize(dy);
  vec3 r1 = cross(dy,n);
  vec3 r2 = cross(n,dx);
  float det = dot(dx,r1)*side;
  if(abs(det)<1e-6) return n;
  return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
}
`;

function configure(material,atlas,titanium,armorMarks){
  material.userData.habitatCapFinish=true;
  const previous=material.onBeforeCompile;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.habitatCapMap={value:atlas};
    shader.uniforms.habitatArmorMarksMap={value:armorMarks};
    shader.uniforms.habitatCapTitanium={value:titanium};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 capUv;
        attribute float capKind;
        varying vec2 habitatCapCoord;
        flat varying float habitatCapTag;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        habitatCapCoord = capUv;
        habitatCapTag = capKind;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${fragment}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 capDX = dFdx(habitatCapCoord), capDY = dFdy(habitatCapCoord);
        float capType = mod(habitatCapTag-1.0,4.0)+1.0;
        vec3 capSample = vec3(224.0/255.0,128.0/255.0,1.0);
        if(habitatCapTag > 0.5) {
          capSample = habitatCapSample(habitatCapCoord,capDX,capDY);
          if(capType > 2.5) diffuseColor.rgb = mix(habitatCapTitanium,diffuseColor.rgb,capSample.b);
          float capPigment = capSample.r * (255.0/224.0);
          // The physical armor atlas stores local pale pigment in B.
          // Keep the legacy B channel and physical G relief unchanged.
          if(habitatCapTag > 8.5) capPigment = mix(capPigment, ${paleFanPigment.toFixed(2)}, capSample.b);
          diffuseColor.rgb *= capPigment;
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 capPositionDX = dFdx(-vViewPosition), capPositionDY = dFdy(-vViewPosition);
        if(habitatCapTag > 0.5 && (capType < 1.5 || (capType > 2.5 && capType < 3.5))) {
          vec2 capGradient = ${capBumpDepth.toFixed(3)} * vec2(
            habitatCapSample(habitatCapCoord+capDX,capDX,capDY).g-capSample.g,
            habitatCapSample(habitatCapCoord+capDY,capDX,capDY).g-capSample.g);
          normal = habitatCapPerturb(capPositionDX,capPositionDY,normal,capGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=> 'Habitat cap atlas v2';
}

export function finishHabitatCaps(ring,palette,{physicalArmor=false,shoulder=physicalArmor}={}){
  const atlas=capAtlasTexture(),titanium=palette.hull.color.clone();
  const reports={};
  const marks=physicalArmor?capAtlasTexture(armorMarksPNG,'Habitat armor fine impressions'):atlas;
  const materials=physicalArmor?['Titanium']:capMaterialNames;
  for(const mesh of ring.children){
    if(!mesh.isMesh||!mesh.name.startsWith(prefix))continue;
    const tag=mesh.name.slice(prefix.length);
    if(!materials.includes(tag))continue;
    const stock=mesh.material;
    if(stock.name!==tag||stock.userData.habitatCapFinish||!mesh.geometry.index||mesh.geometry.attributes.capKind)throw Error('Unexpected Habitat cap batch: '+mesh.name);
    const info=capAttributes(mesh,tag,physicalArmor);
    if(!info)throw Error('Missing Habitat cap faces: '+tag);
    // Bronze already has a private material when wall-strap finish is enabled.
    // Otherwise use the reserved clone, preserving opaque material family order.
    const material=stock.map&&stock.bumpMap?stock:palette.capVariants[tag];
    if(!material)throw Error('Missing private Habitat cap material: '+tag);
    configure(material,atlas,titanium,marks);
    mesh.material=material;
    if(shoulder&&tag==='Titanium')finishHabitatShoulder(mesh,capAtlasTexture(habitatShoulderPNG,'Habitat shoulder closure impressions'));
    reports[tag]=info;
  }
  if(Object.keys(reports).length!==materials.length)throw Error('Incomplete Habitat cap material batches');
  return reports;
}
