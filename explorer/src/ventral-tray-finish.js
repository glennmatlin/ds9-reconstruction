import * as T from 'three';
import {traySignature} from './dorsal-tray-finish.js';
import {ventralTray115PNG} from './ventral-tray115-map-data.js';

const width=3072,height=1536;
const r0=663,r1=714;
const neutral=new Uint8Array([54,41,34,128]);

export function ventralTrayUV(x,y,z,section){
  const bearing=(T.MathUtils.radToDeg(Math.atan2(z,x))+360)%360;
  const along=(bearing-section*30)/30;
  const across=(Math.hypot(x,z)-r0)/(r1-r0);
  if(y>-3||along<0||along>1||across<0||across>1)
    throw Error('Ventral tray vertex left the registered bed');
  return [(section%2+along)/2,1-(Math.floor(section/2)+across)/6];
}

export function collectVentralTrays(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert(),faces=new Map();
  for(let section=0;section<12;section++){
    const shell=docking.getObjectByName('Docking ring hull section '+(section+1));
    for(const [family,group,trayName] of [
      ['outer','Ventral recesses','Recessed service tray'],
      ['inboard','Inboard ventral recesses','Inboard machinery tray']
    ]){
      const wells=shell?.getObjectByName(group);
      if(!wells?.isGroup)throw Error('Missing ventral recess '+section+' '+group);
      for(const bay of wells.children.filter(o=>o.isGroup)){
        const tray=bay.getObjectByName(trayName);
        if(!tray?.isMesh||tray.material.name!=='Bronze')throw Error('Missing ventral tray '+section+' '+bay.name);
        const g=tray.geometry.clone().applyMatrix4(inverse.clone().multiply(tray.matrixWorld));
        const ids=g.index.array;
        for(let i=0;i<ids.length;i+=3){
          const signature=traySignature(g,[ids[i],ids[i+1],ids[i+2]]);
          if(faces.has(signature))throw Error('Ambiguous ventral tray face '+section+' '+family);
          faces.set(signature,section);
        }
        g.dispose();
      }
    }
  }
  if(faces.size!==1028)throw Error('Ventral tray source triangle count changed');
  return faces;
}

function applyUv(g,source){
  const remaining=new Map(source),{position}=g.attributes,ids=g.index.array;
  const owners=new Int8Array(position.count).fill(-2);
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]],signature=traySignature(g,tri);
    const section=remaining.get(signature)??-1;
    if(section===-1&&source.has(signature))throw Error('Repeated source ventral tray face');
    if(section!==-1)remaining.delete(signature);
    for(const id of tri){
      if(owners[id]!==-2&&owners[id]!==section)throw Error('Ventral tray shares unrelated stock vertices');
      owners[id]=section;
    }
  }
  if(remaining.size)throw Error('Ventral tray faces missing after cuts: '+remaining.size);
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<owners.length;i++){
    const section=owners[i];
    if(section<0){uv[i*2]=-2;continue;}
    uv.set(ventralTrayUV(position.getX(i),position.getY(i),position.getZ(i),section),i*2);
  }
  g.setAttribute('ventralTrayUv',new T.Float32BufferAttribute(uv,2));
}

export function ventralTrayAtlas(){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgba(54,41,34,.502)';
    context.fillRect(0,0,width,height);
    texture=new T.Texture(canvas);
    texture.userData.ventralTrayReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+ventralTray115PNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Ventral tray atlas dimensions changed');
      texture.image=image;texture.userData.ventralTrayReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Ventral tray equipment atlas';
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;texture.premultiplyAlpha=false;
  texture.wrapS=T.ClampToEdgeWrapping;texture.wrapT=T.ClampToEdgeWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function configure(material,atlas){
  const previous=material.onBeforeCompile.bind(material);
  const previousKey=material.customProgramCacheKey();
  material.userData.ventralTrayFinish=true;
  material.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer);
    shader.uniforms.ventralTrayAtlas={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 ventralTrayUv;
        varying vec2 ventralTrayCoord;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        ventralTrayCoord=ventralTrayUv;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D ventralTrayAtlas;
        varying vec2 ventralTrayCoord;
        vec4 ventralSample(vec2 uv,vec2 dx,vec2 dy){
          return textureGrad(ventralTrayAtlas,uv,dx,dy);
        }
        vec3 ventralRelief(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 ventralDx=dFdx(ventralTrayCoord),ventralDy=dFdy(ventralTrayCoord);
        vec4 ventralTexel=vec4(0.0,0.0,0.0,128.0/255.0);
        if(ventralTrayCoord.x>=0.0){
          ventralTexel=ventralSample(ventralTrayCoord,ventralDx,ventralDy);
          diffuseColor.rgb=ventralTexel.rgb;
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 ventralPosDx=dFdx(-vViewPosition),ventralPosDy=dFdy(-vViewPosition);
        if(ventralTrayCoord.x>=0.0){
          vec2 ventralGradient=3.0*vec2(
            ventralSample(ventralTrayCoord+ventralDx,ventralDx,ventralDy).a-ventralTexel.a,
            ventralSample(ventralTrayCoord+ventralDy,ventralDx,ventralDy).a-ventralTexel.a);
          normal=ventralRelief(ventralPosDx,ventralPosDy,normal,ventralGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=>previousKey+'|Ventral tray equipment atlas v1';
}

export function finishVentralTrays(docking,source,reserved){
  const mesh=docking.getObjectByName('Docking ring / Bronze');
  if(!mesh||mesh.material.name!=='Bronze'||mesh.geometry.attributes.ventralTrayUv)
    throw Error('Unexpected ventral Bronze batch');
  applyUv(mesh.geometry,source);
  const material=mesh.material.userData.dorsalTrayFinish?mesh.material:(reserved??mesh.material.clone());
  configure(material,ventralTrayAtlas());
  mesh.material=material;
}
