import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import layout from './apron-washers115-profile.json' with {type:'json'};

const radius=2.20;
export const apronWasherSites=layout.sites;

// The overhanging discs use closed octagonal plates, with a small embedded
// four-corner foot. The shallow native bevel and blind hole share the cap's
// analytic normal field. This keeps the unsupported underside visible.
export function washerGeometry(site,attributes={}){
  const geometry=new T.BufferGeometry(),positions=[],coords=[];
  const center=new T.Vector3(...site.center),n=new T.Vector3(...site.normal).normalize();
  const u=new T.Vector3(-n.z,0,n.x).normalize(),v=n.clone().cross(u);
  const point=(angle,r,depth)=>[r*Math.cos(angle),r*Math.sin(angle),depth];
  const top=[],bottom=[],foot=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    top.push(point(a,radius,.13));bottom.push(point(a,radius,.045));
    if(i%2===0)foot.push(point(a,.80,-.065));
  }
  function triangle(a,b,c,region){
    for(const [x,y,h] of [a,b,c]){
      const p=center.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(n,h);
      positions.push(...p);coords.push(x,y,region,h);
    }
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    triangle([0,0,.24],top[i],top[j],1);
    triangle(top[i],bottom[i],bottom[j],2);
    triangle(top[i],bottom[j],top[j],2);
  }
  for(let i=0;i<4;i++){
    const a=2*i,b=a+1,c=(a+2)%8,j=(i+1)%4;
    triangle(bottom[a],foot[i],bottom[b],2);
    triangle(bottom[b],foot[i],foot[j],2);
    triangle(bottom[b],foot[j],bottom[c],2);
  }
  triangle(foot[0],foot[2],foot[1],2);
  triangle(foot[0],foot[3],foot[2],2);
  const count=positions.length/3;
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(Array.from({length:count},(_,i)=>i));
  geometry.computeVertexNormals();
  for(const [name,attribute] of Object.entries(attributes)){
    if(name==='position'||name==='normal'||name==='apronWasherCoord')continue;
    const array=new attribute.array.constructor(count*attribute.itemSize);
    // The older dorsal plate and fairing shaders use negative UV sentinels.
    // Other installed Titanium finish tags use zero for their inactive mask.
    if(name==='dorsalPanelUv')for(let i=0;i<count;i++)array[i*2]=-2;
    if(name==='fairingLidUv')array.fill(-1);
    geometry.setAttribute(name,new T.BufferAttribute(array,attribute.itemSize,attribute.normalized));
  }
  geometry.setAttribute('apronWasherCoord',new T.Float32BufferAttribute(coords,4));
  return geometry;
}

function configure(stock){
  const material=stock.clone(),previous=stock.onBeforeCompile,key=stock.customProgramCacheKey();
  material.userData={...stock.userData,apronWashersFinish:true};
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(stock,shader,renderer);
    shader.uniforms.apronWasherCenter={value:new T.Vector3(...apronWasherSites[0].center)};
    shader.uniforms.apronWasherNormal={value:new T.Vector3(...apronWasherSites[0].normal).normalize()};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec4 apronWasherCoord;
        varying vec4 apronWasherField;
        varying vec3 apronWasherPosition;
        varying vec3 apronWasherCarrierNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        apronWasherField=apronWasherCoord;
        apronWasherPosition=position;
        apronWasherCarrierNormal=normal;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec4 apronWasherField;
        varying vec3 apronWasherPosition;
        varying vec3 apronWasherCarrierNormal;
        uniform vec3 apronWasherCenter;
        uniform vec3 apronWasherNormal;
        vec3 apronWasherBump(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
          vec3 r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1)*side;
          if(abs(det)<1e-8)return n;
          return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
        }`)
      .replace('#include <roughnessmap_fragment>',`
        vec3 washerDelta=apronWasherPosition-apronWasherCenter;
        float washerAxial=dot(washerDelta,apronWasherNormal);
        float firstWasherRadius=length(washerDelta-washerAxial*apronWasherNormal);
        bool firstWasher=apronWasherField.z<.5&&abs(washerAxial)<.035&&
          dot(normalize(apronWasherCarrierNormal),apronWasherNormal)>.99;
        bool washerTop=apronWasherField.z>.5&&apronWasherField.z<1.5;
        float washerRadius=washerTop?length(apronWasherField.xy):firstWasherRadius;
        float washerMask=washerTop?1.0:firstWasher?1.0-smoothstep(2.17,2.22,washerRadius):0.0;
        vec3 washerGraphite=vec3(.055,.056,.059),washerSatin=vec3(.274,.252,.225);
        vec3 washerPale=vec3(.430,.399,.342);
        vec3 washerColor=mix(washerGraphite,washerSatin,smoothstep(.645,.675,washerRadius));
        washerColor=mix(washerColor,washerPale,smoothstep(.70,.77,washerRadius)*(1.0-smoothstep(2.03,2.10,washerRadius)));
        if(apronWasherField.z>1.5)diffuseColor.rgb=washerGraphite;
        else diffuseColor.rgb=mix(diffuseColor.rgb,washerColor,washerMask);
        float washerHeight=.065+.095*smoothstep(.645,.665,washerRadius)+
          .08*smoothstep(.66,.76,washerRadius)-.11*smoothstep(2.07,2.20,washerRadius);
        float washerRelief=washerMask*(washerHeight-(washerTop?apronWasherField.w:0.0));
        #include <roughnessmap_fragment>`)
      .replace('#include <normal_fragment_maps>',`vec3 washerBeforeMaps=normal;
        #include <normal_fragment_maps>`)
      .replace('#include <clearcoat_normal_fragment_begin>',`
        vec2 washerGradient=vec2(dFdx(washerRelief),dFdy(washerRelief));
        if(washerMask>0.0)normal=apronWasherBump(dFdx(-vViewPosition),dFdy(-vViewPosition),washerBeforeMaps,washerGradient,faceDirection);
        #include <clearcoat_normal_fragment_begin>`);
  };
  material.customProgramCacheKey=()=>key+' / measured apron washers 115';
  return material;
}

export function addApronWashers(docking){
  const mesh=docking.getObjectByName('Docking ring / Titanium');
  if(!mesh?.isMesh||mesh.geometry.attributes.apronWasherCoord)throw Error('Missing fresh apron washer carrier');
  const source=mesh.geometry,count=source.attributes.position.count;
  source.setAttribute('apronWasherCoord',new T.Float32BufferAttribute(new Float32Array(count*4),4));
  const parts=apronWasherSites.slice(1).map(site=>washerGeometry(site,source.attributes));
  const combined=mergeGeometries([source,...parts]);
  if(!combined)throw Error('Cannot join apron washers to existing Titanium');
  combined.computeBoundingBox();combined.computeBoundingSphere();
  mesh.geometry=combined;mesh.material=configure(mesh.material);
}
