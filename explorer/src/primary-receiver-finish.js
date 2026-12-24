import * as T from 'three';
import {receiver118PNG} from './primary-receiver118-map-data.js';

const roles={'Titanium':1,'Pale alloy':2,'Recess':3};
const expected={'Titanium':80,'Pale alloy':80,'Recess':40};
const bearings=[0,120,240].map(deg=>deg*Math.PI/180);
const level=(values,levels)=>values.every(value=>levels.some(reference=>Math.abs(value-reference)<.003));

// Select existing whole triangles on each physical course. The pressure
// opening, ochre ring, center closure and nearby gate controls remain stock.
export function primaryReceiverFace(material,points){
  if(!roles[material])return null;
  const port=bearings.findIndex(angle=>points.every(([x,,z])=>x*Math.cos(angle)+z*Math.sin(angle)>670));
  if(port<0)return null;
  const a=bearings[port],radial=points.map(([x,,z])=>Math.hypot(x,z));
  const bore=points.map(([x,y,z])=>Math.hypot(-x*Math.sin(a)+z*Math.cos(a),y-1.92));
  const hit=material==='Titanium'?level(radial,[674.82,677.13])&&level(bore,[7.62]):
    material==='Pale alloy'?level(radial,[677.13,677.65])&&level(bore,[7.37,7.62]):
      level(radial,[674.899])&&level(bore,[0,6.705]);
  return hit?{port,kind:roles[material]}:null;
}

function tagReceiver(mesh,material){
  const g=mesh.geometry,p=g.attributes.position,ids=g.index.array;
  const kinds=new Int8Array(p.count).fill(-1),counts=[0,0,0];
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]];
    const points=tri.map(id=>[p.getX(id),p.getY(id),p.getZ(id)]);
    const face=primaryReceiverFace(material,points),kind=face?.kind??0;
    if(face)counts[face.port]++;
    for(const id of tri){
      if(kinds[id]!==-1&&kinds[id]!==kind)throw Error('Shared receiver finish vertex crosses a material boundary');
      kinds[id]=kind;
    }
  }
  if(counts.some(n=>n!==expected[material])||kinds.some(tag=>tag<0))throw Error('Receiver face stock changed: '+material+' '+counts);
  g.setAttribute('primaryReceiverKind',new T.Uint8BufferAttribute(kinds,1));
  return counts;
}

const fragment=`
flat varying float primaryReceiverTag;
varying vec3 primaryReceiverPos;
vec2 primaryReceiverCoordinates(vec3 p){
  float u=min(abs(p.z),min(abs(-0.866025403784*p.x-0.5*p.z),abs(0.866025403784*p.x-0.5*p.z)));
  return vec2(u,p.y-1.92);
}
float primaryReceiverRadius(vec3 p){
  return length(primaryReceiverCoordinates(p));
}
`;

let sealAtlas;
function receiverSealTexture(){
  if(sealAtlas)return sealAtlas;
  if(typeof document==='undefined')sealAtlas=new T.DataTexture(new Uint8Array([224,128,0,255]),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=512;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(224,128,0)';context.fillRect(0,0,512,512);
    sealAtlas=new T.Texture(canvas);
    sealAtlas.userData.receiverSealImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+receiver118PNG,image=>{
      if(image.width!==512||image.height!==512)throw Error('Changed receiver seal drawing dimensions');
      sealAtlas.image=image;sealAtlas.userData.receiverSealImageReady=true;sealAtlas.needsUpdate=true;
    });
  }
  sealAtlas.name='Machined primary seal pigment and relief';
  sealAtlas.colorSpace=T.NoColorSpace;sealAtlas.flipY=true;
  sealAtlas.wrapS=sealAtlas.wrapT=T.ClampToEdgeWrapping;
  sealAtlas.magFilter=T.LinearFilter;sealAtlas.minFilter=T.LinearMipmapLinearFilter;
  sealAtlas.generateMipmaps=true;sealAtlas.needsUpdate=true;
  return sealAtlas;
}

const sealFragment=`
uniform sampler2D receiverSealAtlas;
vec3 receiverSealNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
  vec3 r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1)*side;
  if(abs(det)<1e-8)return n;
  return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
}
`;
const sealColor=`
  vec2 receiverSealQ=primaryReceiverCoordinates(primaryReceiverPos);
  float receiverSealR=length(receiverSealQ);
  vec2 receiverSealUv=.5+receiverSealQ/14.0;
  vec2 receiverSealDx=dFdx(receiverSealUv),receiverSealDy=dFdy(receiverSealUv);
  bool receiverSealOn=primaryReceiverTag>2.5&&receiverSealR>4.37&&receiverSealR<4.98&&receiverSealQ.y>-.22;
  vec2 receiverSealTexel=vec2(224.0/255.0,128.0/255.0);
  if(receiverSealOn){
    receiverSealTexel=textureGrad(receiverSealAtlas,receiverSealUv,receiverSealDx,receiverSealDy).rg;
    diffuseColor.rgb*=receiverSealTexel.r*(255.0/224.0);
  }
`;
const sealBump=`
  if(receiverSealOn){
    vec2 receiverSealGradient=.12*vec2(
      textureGrad(receiverSealAtlas,receiverSealUv+receiverSealDx,receiverSealDx,receiverSealDy).g-receiverSealTexel.g,
      textureGrad(receiverSealAtlas,receiverSealUv+receiverSealDy,receiverSealDx,receiverSealDy).g-receiverSealTexel.g);
    normal=receiverSealNormal(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,receiverSealGradient,faceDirection);
  }
`;

function configure(stock){
  const material=stock.clone();
  const previous=stock.onBeforeCompile,cache=stock.customProgramCacheKey();
  const seal=stock.name==='Recess'?receiverSealTexture():null;
  material.userData.primaryReceiverFinish=true;
  if(seal)material.userData.primaryReceiverSeal118=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    if(seal)shader.uniforms.receiverSealAtlas={value:seal};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute float primaryReceiverKind;
        flat varying float primaryReceiverTag;
        varying vec3 primaryReceiverPos;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        primaryReceiverTag=primaryReceiverKind;
        primaryReceiverPos=position;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${fragment}${seal?sealFragment:''}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float primaryReceiverWeight=primaryReceiverTag>0.5?1.0:0.0;
        if(primaryReceiverTag>2.5) primaryReceiverWeight=smoothstep(3.60,4.20,primaryReceiverRadius(primaryReceiverPos));
        bool primaryReceiverSleeve=primaryReceiverTag<1.5;
        vec3 primaryReceiverColor=primaryReceiverSleeve?vec3(0.082,0.070,0.058):vec3(0.170,0.155,0.130);
        diffuseColor.rgb=mix(diffuseColor.rgb,primaryReceiverColor,primaryReceiverWeight);
        ${seal?sealColor:''}`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,primaryReceiverSleeve?0.51:0.36,primaryReceiverWeight);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,primaryReceiverSleeve?0.32:0.48,primaryReceiverWeight);`);
    if(seal)shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',
      `${sealBump}\n#include <clearcoat_normal_fragment_begin>`);
  };
  material.customProgramCacheKey=()=>cache+' / primary receiver metal v1'+(seal?' / machined seal drawing 118':'');
  return material;
}

export function finishPrimaryReceiverMetal(ring){
  const report={};
  for(const material of Object.keys(roles)){
    const mesh=ring.getObjectByName('Docking ring / '+material);
    if(!mesh||mesh.material.name!==material||mesh.material.userData.primaryReceiverFinish)throw Error('Missing primary receiver stock '+material);
    report[material]=tagReceiver(mesh,material);
    mesh.material=configure(mesh.material);
  }
  return report;
}
