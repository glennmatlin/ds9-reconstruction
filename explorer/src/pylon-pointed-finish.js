import * as T from 'three';

export const pointedMaterials=['Titanium','Oxidized metal'];
export const pointedBounds={upper:{lo:267,hi:334,start:4.5,stop:15},lower:{lo:224,hi:273,start:7,stop:13}};
export const pointedSpan=[.22,.76];
const families=new Set(['Tapered curved hull','Covered pylon rib edge','Pylon rib armor']);
const widths=[[177,19.99],[203,18.92],[258,18.3],[315,17.8],[340,16.0]];

function gradient(i){
  const p=widths[i],a=widths[i-1],b=widths[i+1];
  if(!a)return (b[1]-p[1])/(b[0]-p[0]);
  if(!b)return (p[1]-a[1])/(p[0]-a[0]);
  const left=(p[1]-a[1])/(p[0]-a[0]),right=(b[1]-p[1])/(b[0]-p[0]);
  return left*right>0?2/(1/left+1/right):0;
}

const curves=widths.slice(1,-1).map(([lo,a],j)=>{
  const i=j+1,[hi,b]=widths[i+1],step=hi-lo;
  return {lo,hi,a,b,m:step*gradient(i),n:step*gradient(i+1)};
});

export function pointedWidth(height){
  const h=T.MathUtils.clamp(height,203,340);
  const {lo,hi,a,b,m,n}=curves.find(c=>h<=c.hi);
  const t=(h-lo)/(hi-lo),f=t*t*(3-2*t);
  return (1-f)*a+f*b+t*(1-t)**2*m-(1-t)*t*t*n;
}

function point(geometry,id){
  const a=geometry.attributes.position;
  return new T.Vector3(a.getX(id),a.getY(id),a.getZ(id));
}

function key(geometry,ids){
  const {position,normal}=geometry.attributes;
  return ids.map(i=>[position.getX(i),position.getY(i),position.getZ(i),
    normal.getX(i),normal.getY(i),normal.getZ(i)].join(',')).join('/');
}

export function pointedCarrierFace(points){
  const side=Math.sign(points[0].y);
  if(!side || points.some(p=>Math.sign(p.y)!==side))return false;
  const {lo,hi}=side>0?pointedBounds.upper:pointedBounds.lower;
  const h=points.map(p=>Math.abs(p.y));
  if(Math.max(...h)<lo||Math.min(...h)>hi)return false;
  const u=points.map(p=>Math.abs(p.z)/pointedWidth(Math.abs(p.y)));
  if(Math.max(...u)<pointedSpan[0]-.02)return false;
  if(points.every(p=>Math.sign(p.z)===Math.sign(points[0].z)) && Math.min(...u)>pointedSpan[1]+.02)return false;
  const normal=new T.Vector3().subVectors(points[1],points[0]).cross(new T.Vector3().subVectors(points[2],points[0]));
  return normal.lengthSq()>1e-15 && normal.x<-.00001;
}

// Build exact post-transform face signatures only from the three original
// receiver families. The upper/lower clone transformations are incorporated
// just as in batch(); the target heights are outside all passage cutters.
export function collectPointedCarriers(pylons){
  pylons.updateWorldMatrix(true,true);
  const axes=new Map();
  for(const axis of pylons.children){
    const inverse=axis.matrixWorld.clone().invert(),byMaterial=new Map();
    axis.traverse(mesh=>{
      if(!mesh.isMesh||!families.has(mesh.name))return;
      const material=mesh.material.name;
      if(!pointedMaterials.includes(material))throw Error('Unexpected pointed cover carrier: '+material);
      const transform=inverse.clone().multiply(mesh.matrixWorld);
      const geometry=mesh.geometry.clone().applyMatrix4(transform);
      const ids=geometry.index.array;
      const records=byMaterial.get(material)??new Map();
      byMaterial.set(material,records);
      for(let i=0;i<ids.length;i+=3){
        const tri=[ids[i],ids[i+1],ids[i+2]];
        if(!pointedCarrierFace(tri.map(id=>point(geometry,id))))continue;
        const signature=key(geometry,tri);
        records.set(signature,(records.get(signature)??0)+1);
      }
      geometry.dispose();
    });
    axes.set(axis.name,byMaterial);
  }
  return axes;
}

function tagFaces(geometry,source){
  const {position}=geometry.attributes,ids=geometry.index.array;
  const selected=new Uint8Array(ids.length/3),use=new Uint8Array(position.count);
  const remaining=new Map(source);
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]],signature=key(geometry,tri);
    const count=remaining.get(signature)??0;
    if(!count&&source.has(signature))throw Error('Ambiguous pointed carrier face');
    if(count){
      selected[i/3]=1;
      if(count===1)remaining.delete(signature);else remaining.set(signature,count-1);
    }
    for(const id of tri)use[id]|=count?1:2;
  }
  if(remaining.size)throw Error('Lost pointed pylon faces after batching');
  const copies=new Map();
  for(let i=0;i<use.length;i++)if(use[i]===3)copies.set(i,position.count+copies.size);
  const length=position.count+copies.size;
  for(const [name,a] of Object.entries(geometry.attributes)){
    if(!copies.size)break;
    const size=a.itemSize,arr=new a.array.constructor(length*size);
    arr.set(a.array);
    for(const [oldId,newId] of copies)arr.set(a.array.subarray(oldId*size,(oldId+1)*size),newId*size);
    geometry.setAttribute(name,new T.BufferAttribute(arr,size,a.normalized));
  }
  if(copies.size){
    const Index=length<65535?Uint16Array:Uint32Array,newIds=new Index(ids);
    for(let i=0;i<ids.length;i++)if(selected[Math.floor(i/3)])newIds[i]=copies.get(ids[i])??ids[i];
    geometry.setIndex(new T.BufferAttribute(newIds,1));
  }
  const tags=new Uint8Array(length);
  for(let i=0;i<use.length;i++){
    if(use[i]===1)tags[i]=1;
    if(copies.has(i))tags[copies.get(i)]=1;
  }
  geometry.setAttribute('pointedCoverTag',new T.Uint8BufferAttribute(tags,1));
  return {faces:selected.reduce((sum,n)=>sum+n,0),copies:copies.size};
}

const fmt=n=>n.toFixed(7);
const curveCode=curves.map(({lo,hi,a,b,m,n},i)=>`
  ${i<curves.length-1?`if(h<=${fmt(hi)})`:' '} return pointedHermite((h-${fmt(lo)})/${fmt(hi-lo)},${fmt(a)},${fmt(b)},${fmt(m)},${fmt(n)});`).join('\n');
const fragment=`
varying vec2 pointedLocal;
flat varying float pointedTag;
uniform vec3 pointedMetal;
uniform vec3 pointedHem;

float pointedHermite(float t,float a,float b,float m,float n){
  float f=t*t*(3.0-2.0*t);
  return (1.0-f)*a+f*b+t*(1.0-t)*(1.0-t)*m-(1.0-t)*t*t*n;
}
float pointedWidth(float height){
  float h=clamp(height,203.0,340.0);
  ${curveCode}
}
float pointedDistance(vec2 coordinates){
  bool upper=coordinates.x>0.0;
  float h=abs(coordinates.x),width=pointedWidth(h);
  float u=abs(coordinates.y)/width;
  float a=(u-${fmt(pointedSpan[0])})/${fmt(pointedSpan[1]-pointedSpan[0])};
  float span=${fmt(pointedSpan[1]-pointedSpan[0])}*width;
  float lo=upper?${fmt(pointedBounds.upper.lo)}:${fmt(pointedBounds.lower.lo)},hi=upper?${fmt(pointedBounds.upper.hi)}:${fmt(pointedBounds.lower.hi)};
  float start=upper?${fmt(pointedBounds.upper.start)}:${fmt(pointedBounds.lower.start)},stop=upper?${fmt(pointedBounds.upper.stop)}:${fmt(pointedBounds.lower.stop)};
  float ringward=(h-lo-start*a)/length(vec2(1.0,start/span));
  float tipward=(hi-stop*a-h)/length(vec2(1.0,stop/span));
  return min(min(a*span,(1.0-a)*span),min(ringward,tipward));
}
vec3 pointedPerturb(vec3 dx,vec3 dy,vec3 n,vec2 gradient,float side){
  if(length(dx)<1e-8||length(dy)<1e-8)return n;
  dx=normalize(dx);dy=normalize(dy);
  vec3 r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1)*side;
  if(abs(det)<1e-6)return n;
  return normalize(abs(det)*n-sign(det)*(gradient.x*r1+gradient.y*r2));
}
`;

function finishMaterial(material,palette){
  material.userData.pointedCoverFinish=true;
  const metal=palette.hull.color.clone().lerp(palette.light.color,.12);
  const hem=metal.clone().lerp(palette.dark.color,.46);
  material.onBeforeCompile=shader=>{
    shader.uniforms.pointedMetal={value:metal};
    shader.uniforms.pointedHem={value:hem};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute float pointedCoverTag;
        varying vec2 pointedLocal;
        flat varying float pointedTag;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        pointedLocal=vec2(position.y,position.z);
        pointedTag=pointedCoverTag;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${fragment}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float pointedEdge=pointedDistance(pointedLocal);
        float pointedMask=pointedTag*smoothstep(0.0,0.16,pointedEdge);
        float pointedLip=smoothstep(0.16,0.52,pointedEdge);
        if(pointedMask>0.0) diffuseColor.rgb=mix(diffuseColor.rgb,mix(pointedHem,pointedMetal,pointedLip),pointedMask);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float pointedHeight=0.18*pointedTag*smoothstep(0.04,0.65,pointedEdge);
        vec2 pointedGradient=vec2(dFdx(pointedHeight),dFdy(pointedHeight));
        vec3 pointedDX=dFdx(-vViewPosition),pointedDY=dFdy(-vViewPosition);
        if(pointedMask>0.0) normal=pointedPerturb(pointedDX,pointedDY,normal,pointedGradient,faceDirection);`);
  };
  material.customProgramCacheKey=()=> 'Pylon pointed cover v1';
}

export function finishPointedPylons(pylons,carriers,palette){
  const reports={};
  for(const material of Object.values(palette.pointedVariants))finishMaterial(material,palette);
  for(const axis of pylons.children){
    const byMaterial=carriers.get(axis.name);
    if(!byMaterial)throw Error('Missing pointed pylon axis');
    for(const [name,source] of byMaterial){
      const mesh=axis.children.find(o=>o.isMesh&&o.material.name===name);
      if(!mesh||!source.size||!palette.pointedVariants[name])throw Error('Missing pointed cover batch: '+axis.name+' '+name);
      reports[mesh.name]=tagFaces(mesh.geometry,source);
      mesh.material=palette.pointedVariants[name];
    }
  }
  return reports;
}
