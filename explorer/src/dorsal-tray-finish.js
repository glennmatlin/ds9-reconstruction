import * as T from 'three';
import {dorsalTray114PNG} from './dorsal-tray114-map-data.js';

const width=4096,height=1536;
const r0=670,r1=711;
const neutral=new Uint8Array([70,35,16,128]);

export function dorsalTrayUV(x,y,z,section){
  const bearing=(T.MathUtils.radToDeg(Math.atan2(z,x))+360)%360;
  const along=(bearing-section*30)/30;
  const across=(Math.hypot(x,z)-r0)/(r1-r0);
  if(y<7||along<0||along>1||across<0||across>1)
    throw Error('Dorsal tray vertex left the registered bed');
  return [(section%2+along)/2,1-(Math.floor(section/2)+across)/6];
}

export function traySignature(g,ids){
  const {position,normal}=g.attributes;
  return ids.map(i=>[position.getX(i),position.getY(i),position.getZ(i),
    normal.getX(i),normal.getY(i),normal.getZ(i)].join(',')).join('/');
}

// The floor triangles are identified by source mesh ownership before
// material batching. The positions and normals must survive both cutters.
export function collectDorsalTrays(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert(),faces=new Map();
  for(let section=0;section<12;section++){
    const shell=docking.getObjectByName('Docking ring hull section '+(section+1));
    const recesses=shell?.getObjectByName('Dorsal recesses');
    if(!recesses?.isGroup)throw Error('Missing dorsal recesses '+section);
    for(const bay of recesses.children.filter(o=>o.isGroup)){
      const tray=bay.getObjectByName('Recessed service tray');
      if(!tray?.isMesh||tray.material.name!=='Bronze')throw Error('Missing tray '+section+' '+bay.name);
      const g=tray.geometry.clone().applyMatrix4(inverse.clone().multiply(tray.matrixWorld));
      const ids=g.index.array;
      for(let i=0;i<ids.length;i+=3){
        const signature=traySignature(g,[ids[i],ids[i+1],ids[i+2]]);
        if(faces.has(signature))throw Error('Ambiguous service tray face '+section);
        faces.set(signature,section);
      }
      g.dispose();
    }
  }
  if(faces.size!==1398)throw Error('Dorsal tray source triangle count changed');
  return faces;
}

function applyUv(g,source){
  const remaining=new Map(source),{position}=g.attributes,ids=g.index.array;
  const owners=new Int8Array(position.count).fill(-2);
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]],signature=traySignature(g,tri);
    const section=remaining.get(signature)??-1;
    if(section===-1&&source.has(signature))throw Error('Repeated source tray face');
    if(section!==-1)remaining.delete(signature);
    for(const id of tri){
      if(owners[id]!==-2&&owners[id]!==section)throw Error('Dorsal tray shares unrelated stock vertices');
      owners[id]=section;
    }
  }
  if(remaining.size)throw Error('Dorsal tray faces missing after cuts: '+remaining.size);
  const uv=new Float32Array(position.count*2);
  for(let i=0;i<owners.length;i++){
    const section=owners[i];
    if(section<0){uv[i*2]=-2;continue;}
    uv.set(dorsalTrayUV(position.getX(i),position.getY(i),position.getZ(i),section),i*2);
  }
  g.setAttribute('dorsalTrayUv',new T.Float32BufferAttribute(uv,2));
}

export function dorsalTrayAtlas(){
  let texture;
  if(typeof document==='undefined'){
    texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='rgba(70,35,16,.502)';
    context.fillRect(0,0,width,height);
    texture=new T.Texture(canvas);
    texture.userData.dorsalTrayReady=false;
    new T.ImageLoader().load('data:image/png;base64,'+dorsalTray114PNG,image=>{
      if(image.width!==width||image.height!==height)throw Error('Dorsal tray atlas dimensions changed');
      texture.image=image;texture.userData.dorsalTrayReady=true;texture.needsUpdate=true;
    });
  }
  texture.name='Dorsal tray equipment atlas';
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;texture.premultiplyAlpha=false;
  texture.wrapS=T.ClampToEdgeWrapping;texture.wrapT=T.ClampToEdgeWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function configure(material,atlas){
  material.userData.dorsalTrayFinish=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.dorsalTrayAtlas={value:atlas};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec2 dorsalTrayUv;
        varying vec2 dorsalTrayCoord;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        dorsalTrayCoord = dorsalTrayUv;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D dorsalTrayAtlas;
        varying vec2 dorsalTrayCoord;
        vec4 traySample(vec2 uv, vec2 dx, vec2 dy){
          return textureGrad(dorsalTrayAtlas,uv,dx,dy);
        }
        vec3 trayNormal(vec3 dx, vec3 dy, vec3 n, vec2 gradient, float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8) return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 trayDx=dFdx(dorsalTrayCoord),trayDy=dFdy(dorsalTrayCoord);
        vec4 trayTexel=vec4(0.0,0.0,0.0,128.0/255.0);
        if(dorsalTrayCoord.x>=0.0){
          trayTexel=traySample(dorsalTrayCoord,trayDx,trayDy);
          diffuseColor.rgb=trayTexel.rgb;
        }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 trayPosDx=dFdx(-vViewPosition),trayPosDy=dFdy(-vViewPosition);
        if(dorsalTrayCoord.x>=0.0){
          // Vertical height proxy (1.6 m) adjusted for the inclined bed.
          vec2 trayGradient=2.82*vec2(
            traySample(dorsalTrayCoord+trayDx,trayDx,trayDy).a-trayTexel.a,
            traySample(dorsalTrayCoord+trayDy,trayDx,trayDy).a-trayTexel.a);
          normal=trayNormal(trayPosDx,trayPosDy,normal,trayGradient,faceDirection);
        }`);
  };
  material.customProgramCacheKey=()=> 'Dorsal tray equipment atlas v1';
}

export function finishDorsalTrays(docking,source,material){
  const mesh=docking.getObjectByName('Docking ring / Bronze');
  if(!mesh||mesh.material.name!=='Bronze'||!material||mesh.geometry.attributes.dorsalTrayUv)
    throw Error('Unexpected docking ring Bronze batch');
  applyUv(mesh.geometry,source);
  configure(material,dorsalTrayAtlas());
  mesh.material=material;
}
