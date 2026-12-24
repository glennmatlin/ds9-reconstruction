import * as T from 'three';
import {traySignature} from './dorsal-tray-finish.js';

export function collectFairingLids(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert(),faces=new Map();
  docking.traverse(mesh=>{
    if(!mesh.isMesh||mesh.name!=='Roundel plate')return;
    if(mesh.material.name!=='Titanium')throw Error('Unexpected fairing lid alloy');
    const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const {uv}=g.attributes,ids=g.index.array;
    for(let i=0;i<ids.length;i+=3){
      const tri=Array.from(ids.slice(i,i+3)),key=traySignature(g,tri);
      if(faces.has(key))throw Error('Repeated fairing lid face');
      faces.set(key,tri.map(id=>[uv.getX(id),uv.getY(id)]));
    }
    g.dispose();
  });
  if(faces.size!==120)throw Error('Changed fairing lid inventory '+faces.size);
  return faces;
}

function enroll(g,source){
  const remaining=new Map(source),ids=g.index.array;
  const ownership=new Int8Array(g.attributes.position.count).fill(-1);
  const coords=new Float32Array(ownership.length*2).fill(-1);
  for(let i=0;i<ids.length;i+=3){
    const tri=Array.from(ids.slice(i,i+3)),key=traySignature(g,tri),uv=remaining.get(key);
    const active=Number(!!uv);
    if(uv)remaining.delete(key);
    else if(source.has(key))throw Error('Duplicate installed fairing lid triangle');
    for(const [j,id] of tri.entries()){
      if(ownership[id]!==-1&&ownership[id]!==active)throw Error('Fairing lid shares other geometry');
      ownership[id]=active;
      if(uv)coords.set(uv[j],id*2);
    }
  }
  if(remaining.size)throw Error('Missing installed fairing lid triangles '+remaining.size);
  g.setAttribute('fairingLidUv',new T.Float32BufferAttribute(coords,2));
}

function configure(stock){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  material.userData={...stock.userData,fairingLidFinish:true};
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(stock,shader,renderer);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 fairingLidUv;
        varying vec2 fairingLidCoord;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        fairingLidCoord=fairingLidUv;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec2 fairingLidCoord;
        vec3 lidNormal(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 lidPoint=(fairingLidCoord*2.0-1.0)*2.23;
        float lidY=abs(lidPoint.y);
        float grooveDistance=min(abs(lidY-.35),min(abs(lidY-1.05),abs(lidY-1.75)));
        float sector=floor(atan(lidPoint.y,lidPoint.x+1e-7)/.62831853)+.5;
        float sideDistance=2.23*.95105652-dot(lidPoint,vec2(cos(sector*.62831853),sin(sector*.62831853)));
        float lidCut=clamp((.075-grooveDistance)/.05,0.0,1.0)*smoothstep(.08,.14,sideDistance);
        float lidScreen=1.0-smoothstep(.075,.30,fwidth(lidPoint.y));
        if(fairingLidCoord.x>=0.0)diffuseColor.rgb*=1.0-.18*lidCut*lidCut*lidScreen;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float lidHeight=-.046*lidCut*lidScreen;
        vec2 lidGradient=vec2(dFdx(lidHeight),dFdy(lidHeight));
        if(fairingLidCoord.x>=0.0)normal=lidNormal(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,lidGradient,faceDirection);`);
  };
  material.customProgramCacheKey=()=>key+' / measured fairing lid flutes';
  return material;
}

export function finishFairingLids(docking,source){
  const mesh=docking.getObjectByName('Docking ring / Titanium');
  if(!mesh||mesh.material.name!=='Titanium')throw Error('Missing fairing lid batch');
  enroll(mesh.geometry,source);
  mesh.material=configure(mesh.material);
}
