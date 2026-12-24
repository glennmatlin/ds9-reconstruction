import * as T from 'three';
import {heightAt,hullGrade} from './elevations.js';
import {crossoverFlank116PNG} from './crossover-flank116-map-data.js';

const width=1920,height=768;
const flankWidth=[[121,29.718338],[150.868454,30.596823],[214,39.170242],[231.824402,41.590839]];
const neutral=new Uint8Array([224,128,0,255]);

function onFlank(v){
  return v.x>=121-.001&&v.x<=231.825&&
    Math.abs(v.y-heightAt(hullGrade,v.x))<=9.5001&&
    Math.abs(Math.abs(v.z)-heightAt(flankWidth,v.x))<.001;
}

export function attachCrossoverFlanks(geometry){
  const p=geometry.attributes.position,ids=geometry.index.array;
  if(geometry.attributes.crossoverFlankCoord)throw Error('Duplicate inboard flank finish');
  const field=new Float32Array(p.count*3),owners=new Int8Array(p.count).fill(-1);
  const counts={[-1]:0,1:0};
  for(let i=0;i<ids.length;i+=3){
    const tri=Array.from(ids.slice(i,i+3));
    const points=tri.map(id=>new T.Vector3().fromBufferAttribute(p,id));
    const side=Math.sign(points[0].z);
    const normal=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
    const selected=points.every(v=>onFlank(v)&&Math.sign(v.z)===side)&&Math.abs(normal.y)<.0001&&Math.abs(normal.z)>.97;
    if(selected)counts[side]++;
    for(const [j,id] of tri.entries()){
      const active=Number(selected);
      if(owners[id]!==-1&&owners[id]!==active)throw Error('Inboard flank shares a shading vertex');
      owners[id]=active;
      if(selected){
        const {x,y,z}=points[j],h=y-heightAt(hullGrade,x);
        field.set([(x-117)/120,(z>0?.25:.75)+h/48,1],id*3);
      }
    }
  }
  if(counts[-1]!==9||counts[1]!==9)throw Error('Changed inboard crossover wall triangles');
  geometry.setAttribute('crossoverFlankCoord',new T.Float32BufferAttribute(field,3));
}

function flankTexture(){
  let texture;
  if(typeof document==='undefined')texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(224,128,0)';context.fillRect(0,0,width,height);
    texture=new T.Texture(canvas);
    texture.userData.crossoverFlankImageReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+crossoverFlank116PNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Changed inboard crossover atlas dimensions');
      texture.image=image;texture.userData.crossoverFlankImageReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Inboard crossover flank pigment and relief';
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;
  texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function configure(stock,target,atlas){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  const ratio=new T.Vector3(target.r/stock.color.r,target.g/stock.color.g,target.b/stock.color.b);
  material.userData={...stock.userData,crossoverFlankFinish:true};
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(stock,shader,renderer);
    shader.uniforms.crossoverFlankAtlas={value:atlas};
    shader.uniforms.crossoverFlankAlloyRatio={value:ratio};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec3 crossoverFlankCoord;
        varying vec3 crossoverFlankField;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        crossoverFlankField=crossoverFlankCoord;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D crossoverFlankAtlas;
        uniform vec3 crossoverFlankAlloyRatio;
        varying vec3 crossoverFlankField;
        vec3 flankSample(vec2 uv,vec2 dx,vec2 dy){
          return textureGrad(crossoverFlankAtlas,uv,dx,dy).rgb;
        }
        vec3 flankNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 flankUv=crossoverFlankField.xy;
        vec2 flankDx=dFdx(flankUv),flankDy=dFdy(flankUv);
        vec3 flankTexel=flankSample(flankUv,flankDx,flankDy);
        if(crossoverFlankField.z>.5){
          diffuseColor.rgb*=mix(vec3(1.0),crossoverFlankAlloyRatio,.85*flankTexel.b);
          diffuseColor.rgb*=flankTexel.r*(255.0/224.0);
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 flankPosDx=dFdx(-vViewPosition),flankPosDy=dFdy(-vViewPosition);
        if(crossoverFlankField.z>.5){
          vec2 flankGradient=.19*vec2(
            flankSample(flankUv+flankDx,flankDx,flankDy).g-flankTexel.g,
            flankSample(flankUv+flankDy,flankDx,flankDy).g-flankTexel.g);
          normal=flankNormal(flankPosDx,flankPosDy,normal,flankGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>key+' / inboard crossover flank 116';
  return material;
}

// Coordinates belong to the six exposed flat walls of the three long arms.
export function finishCrossoverFlanks(component){
  const atlas=flankTexture(),variants=new Map();
  for(let i=1;i<=3;i++){
    const mesh=component.getObjectByName('Crossover '+i+' / Oxidized metal');
    const carrier=component.getObjectByName('Crossover '+i+' / Titanium');
    if(!mesh?.isMesh||!carrier?.isMesh)throw Error('Missing inboard crossover flank batches');
    attachCrossoverFlanks(mesh.geometry);
    const stock=mesh.material;
    if(!variants.has(stock))variants.set(stock,configure(stock,carrier.material.color,atlas));
    mesh.material=variants.get(stock);
  }
}
