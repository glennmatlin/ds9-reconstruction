import * as T from 'three';

function signature(geometry,ids){
  const p=geometry.attributes.position,n=geometry.attributes.normal;
  return ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',')).join('/');
}

export function collectRimGrilles(docking){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert(),faces=new Map();
  let housings=0;
  docking.traverse(mesh=>{
    if(!mesh.isMesh||mesh.name!=='Grille perforated face')return;
    if(mesh.material.name!=='Oxidized metal')throw Error('Unexpected grille stock');
    housings++;
    const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const ids=g.index.array,uv=g.attributes.grillePanelUv;
    for(let i=0;i<ids.length;i+=3){
      const corners=[ids[i],ids[i+1],ids[i+2]],key=signature(g,corners);
      if(faces.has(key))throw Error('Duplicate original grille screen triangles');
      faces.set(key,corners.map(j=>[uv.getX(j),uv.getY(j),uv.getZ(j)]));
    }
    g.dispose();
  });
  if(housings!==54||faces.size!==432)throw Error('Changed grille housing inventory');
  return faces;
}

function enroll(geometry,source){
  const {position}=geometry.attributes,ids=geometry.index.array,remaining=new Map(source);
  const attributes=new Float32Array(position.count*3);
  const marked=new Int8Array(position.count).fill(-1);
  for(let i=0;i<ids.length;i+=3){
    const corners=[ids[i],ids[i+1],ids[i+2]],key=signature(geometry,corners);
    const values=remaining.get(key);
    if(values)remaining.delete(key);
    else if(source.has(key))throw Error('Duplicate batched grille plate');
    for(const [j,vertex] of corners.entries()){
      if(marked[vertex]>=0&&marked[vertex]!==Number(!!values))throw Error('Grille vertex shared with unrelated stock');
      marked[vertex]=Number(!!values);
      const uv=values?values[j]:[-1,0,0];
      attributes.set(uv,vertex*3);
    }
  }
  if(remaining.size)throw Error('Missing batched compact grille faces '+remaining.size);
  geometry.setAttribute('grillePanelUv',new T.Float32BufferAttribute(attributes,3));
}

function configure(material){
  material.userData.rimGrilleFinish=true;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec3 grillePanelUv;
        varying vec3 rimGrilleCoord;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        rimGrilleCoord=grillePanelUv;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 rimGrilleCoord;
        vec3 grilleBump(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        bool grilleFace=rimGrilleCoord.x>=0.0;
        vec2 cell=rimGrilleCoord.xy*vec2(10.0,4.0);
        vec2 pitch=vec2(max(0.01,rimGrilleCoord.z),1.0);
        float boreDistance=length((fract(cell)-vec2(0.5))*pitch);
        float boreRadius=0.265*min(pitch.x,pitch.y);
        float boreAA=clamp(length(fwidth(cell)*pitch)*0.4,0.004,0.26);
        float boreMask=1.0-smoothstep(boreRadius-boreAA,boreRadius+boreAA,boreDistance);
        if(grilleFace)diffuseColor.rgb=mix(vec3(0.22,0.195,0.164),vec3(0.025,0.022,0.019),boreMask);
        float boreHeight=grilleFace?-0.075*boreMask:0.0;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        if(grilleFace)roughnessFactor=mix(0.57,0.80,boreMask);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        if(grilleFace)metalnessFactor=mix(0.37,0.08,boreMask);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 grilleGradient=vec2(dFdx(boreHeight),dFdy(boreHeight));
        if(grilleFace)normal=grilleBump(dFdx(-vViewPosition),dFdy(-vViewPosition),normal,grilleGradient,faceDirection);`);
  };
  material.customProgramCacheKey=()=>'Rim grille screen 10x4 v1';
}

export function finishRimGrilles(docking,source,material){
  const mesh=docking.getObjectByName('Docking ring / Oxidized metal');
  if(!mesh||!material||mesh.material.name!=='Oxidized metal')throw Error('Missing compact grille stock');
  enroll(mesh.geometry,source);
  configure(material);
  mesh.material=material;
}
