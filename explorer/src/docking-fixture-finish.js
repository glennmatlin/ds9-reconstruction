import * as T from 'three';
import {dockingFixtures,fixtureProfiles} from './docking-fixture-data.js';

const tileWidth=4096;
const diameter=2*fixtureProfiles.passive[1][0];
const tau=2*Math.PI;

export function fixtureLookup(sites=dockingFixtures){
  const data=new Float32Array(tileWidth*2*4);
  const centers=sites.map(f=>(Math.atan2(f[2],f[0])+tau)%tau);
  for(let i=0;i<tileWidth;i++){
    const theta=(i+.5)*tau/tileWidth;
    let nearest=-1,distance=Infinity;
    for(const [index,bearing] of centers.entries()){
      const separation=Math.abs(((bearing-theta+Math.PI+tau)%tau)-Math.PI);
      if(separation<distance){distance=separation;nearest=index;}
    }
    const fixture=sites[nearest];
    data.set([...fixture.slice(0,3),fixture[6]],i*4);
    data.set([...fixture.slice(3,6),nearest],(i+tileWidth)*4);
  }
  return data;
}

export function fixtureTexture(sites=dockingFixtures){
  const texture=new T.DataTexture(fixtureLookup(sites),tileWidth,2,T.RGBAFormat,T.FloatType);
  texture.name='Docking rim seats from Blender';
  texture.colorSpace=T.NoColorSpace;
  texture.wrapS=T.RepeatWrapping;
  texture.wrapT=T.ClampToEdgeWrapping;
  texture.minFilter=texture.magFilter=T.NearestFilter;
  texture.generateMipmaps=false;
  texture.flipY=false;
  texture.needsUpdate=true;
  return texture;
}

function heightFunction(name,profile){
  const [outer,...top]=profile.slice(1);
  const points=[...top].reverse().concat([outer]);
  let body=`float ${name}(float r){\nif(r<${points[0][0]})return ${points[0][1]};\n`;
  for(let i=1;i<points.length;i++){
    const [a,h]=points[i-1],[b,k]=points[i];
    body+=`if(r<${b})return mix(${h},${k},(r-${a})/(${b}-${a}));\n`;
  }
  return body+'return 0.0;}\n';
}

const heightFunctions=heightFunction('dockPassiveHeight',fixtureProfiles.passive)+heightFunction('dockLensHeight',fixtureProfiles.lens);

// Preserve the actual circular profiles as shading relief on the existing
// mounted titanium face. The master owns the raised geometry and hidden seats.
function configure(material,texture){
  if(material.userData.dockingFixtureFinish)throw Error('Duplicate docking fixture finish');
  material.userData.dockingFixtureFinish=true;
  const previous=material.onBeforeCompile,cache=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
    previous.call(material,shader);
    shader.uniforms.dockFixtureSeats={value:texture};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 dockFixturePosition;
        varying vec3 dockFixtureCarrierNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        dockFixturePosition = position;
        dockFixtureCarrierNormal = normal;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform sampler2D dockFixtureSeats;
        varying vec3 dockFixturePosition;
        varying vec3 dockFixtureCarrierNormal;
        ${heightFunctions}
        vec3 dockFixtureBump(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float dockFixtureAngle=fract(atan(dockFixturePosition.z,dockFixturePosition.x)/6.283185307179586+1.0);
        vec4 dockSeat=texture2D(dockFixtureSeats,vec2(dockFixtureAngle,0.25));
        vec3 dockFacing=normalize(texture2D(dockFixtureSeats,vec2(dockFixtureAngle,0.75)).xyz);
        vec3 dockDelta=dockFixturePosition-dockSeat.xyz;
        float dockAxial=dot(dockDelta,dockFacing);
        float dockRadius=length(dockDelta-dockAxial*dockFacing);
        float dockPixel=max(length(dFdx(dockFixturePosition)),length(dFdy(dockFixturePosition)));
        float dockWidth=clamp(0.55*dockPixel,0.005,${diameter/2});
        float dockCoverage=(1.0-smoothstep(${diameter/2}-dockWidth,${diameter/2}+dockWidth,dockRadius))*
          min(1.0,${diameter/2}/max(dockPixel,${diameter/2}));
        bool dockCarrier=abs(dockAxial)<0.065 && dot(normalize(dockFixtureCarrierNormal),dockFacing)>0.985;
        if(!dockCarrier)dockCoverage=0.0;
        float dockPassive=dockSeat.w;
        float dockLens=1.0-smoothstep(0.48-dockWidth,0.48+dockWidth,dockRadius);
        vec3 dockStock=mix(mix(vec3(0.145,0.132,0.112),vec3(0.085,0.077,0.070),dockLens),
          vec3(0.31,0.285,0.25),dockPassive);
        diffuseColor.rgb=mix(diffuseColor.rgb,dockStock,dockCoverage);
        float dockHeight=mix(dockLensHeight(dockRadius),dockPassiveHeight(dockRadius),dockPassive)*dockCoverage;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,mix(mix(0.43,0.38,dockLens),0.34,dockPassive),dockCoverage);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,0.72*dockPassive,dockCoverage);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 dockGradient=vec2(dFdx(dockHeight),dFdy(dockHeight));
        vec3 dockDx=dFdx(-vViewPosition),dockDy=dFdy(-vViewPosition);
        if(dockCoverage>0.0)normal=dockFixtureBump(dockDx,dockDy,normal,dockGradient,faceDirection);`);
  };
  material.customProgramCacheKey=()=>cache+' / canonical docking fixture relief v1';
}

export function finishDockingFixtures(docking,material,sites=dockingFixtures){
  const mesh=docking.getObjectByName('Docking ring / Titanium');
  if(!mesh||mesh.material.name!=='Titanium'||!material)throw Error('Missing docking fixture carrier');
  // Only the dedicated outer Titanium batch uses the fixture shader.
  mesh.material=material;
  configure(material,fixtureTexture(sites));
}
