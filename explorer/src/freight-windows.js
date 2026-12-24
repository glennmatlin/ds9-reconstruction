import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {deck} from './ring-layout.js';
import {cargoFourSite} from './freight-plan.js';
import {cutApertures} from './windows.js';

const site=cargoFourSite;
export const portholes=[-7.66,-2.55,2.55,7.66];
export const portHeight=7.51,segments=48;
export const outerPlane=715.01;
const sill=Math.hypot(site.pose.x,site.pose.z);
const angle=site.pose.angle;
const centreHeight=deck+portHeight;
const apertureRadius=1.67;
const bezelRadius=1.89;
const samples=Array.from({length:segments},(_,i)=>[
  Math.cos(i*2*Math.PI/segments),Math.sin(i*2*Math.PI/segments)
]);

// Select the triangles that can meet a window ray once. Probing the full
// ring for every point on both rims multiplies the browser startup work.
function localPlating(part){
  const reach=bezelRadius+.001;
  const region=new T.Box3(
    new T.Vector3(Math.min(...portholes)-reach,centreHeight-reach,outerPlane-18),
    new T.Vector3(Math.max(...portholes)+reach,centreHeight+reach,outerPlane+22)
  ).applyMatrix4(new T.Matrix4().makeRotationY(angle));
  const nearby=[],face=new T.Triangle(),inverse=new T.Matrix4();
  part.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const area=region.clone().applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    const source=mesh.geometry,p=source.attributes.position,ids=source.index.array;
    if(source.boundingBox&&!area.intersectsBox(source.boundingBox))return;
    const subset=[];
    for(let j=0;j<ids.length;j+=3){
      face.a.fromBufferAttribute(p,ids[j]);
      face.b.fromBufferAttribute(p,ids[j+1]);
      face.c.fromBufferAttribute(p,ids[j+2]);
      if(area.intersectsTriangle(face))subset.push(ids[j],ids[j+1],ids[j+2]);
    }
    if(!subset.length)return;
    const g=new T.BufferGeometry().setAttribute('position',p).setIndex(subset);
    const patch=new T.Mesh(g,mesh.material);
    patch.matrixWorld.copy(mesh.matrixWorld);
    nearby.push(patch);
  });
  return nearby;
}

function surfaceRing(patches,center,radius){
  const basis=new T.Matrix4().makeRotationY(angle);
  const projection=new T.Vector3(0,0,-1).applyMatrix4(basis);
  const ray=new T.Raycaster(new T.Vector3(),projection,0,40);
  const start=outerPlane+22;
  return samples.map(([c,s])=>{
    const x=center+radius*c,y=centreHeight+radius*s;
    ray.ray.origin.set(x,y,start).applyMatrix4(basis);
    const [hit]=ray.intersectObjects(patches,false);
    if(!hit)throw Error('Cargo gallery viewport misses its hull at '+[x,y]);
    return start-hit.distance;
  });
}

function band(g,material,name,cx,radii,planes){
  const positions=[],indices=[];
  for(let j=0;j<radii.length;j++){
    const r=radii[j];
    for(const [i,[c,s]] of samples.entries()){
      positions.push(cx+r*c,centreHeight+r*s,planes[j][i]);
      if(j===0)continue;
      const a=(j-1)*segments+i,b=(j-1)*segments+(i+1)%segments;
      indices.push(a,b,a+segments,b,b+segments,a+segments);
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  put(g,mesh,material,0,0,0).name=name;
}

// Keep the glazing at the original sightline datum. Register the outside
// lip and flange against the uncut hull so their depth follows its steps.
export function freightWindows(part,m){
  part.updateMatrixWorld(true);
  const plating=localPlating(part);
  const mouths=portholes.map(x=>[surfaceRing(plating,x,apertureRadius),surfaceRing(plating,x,bezelRadius)]);
  cutApertures(part,portholes.map(cx=>({
    angle,deck,cx,cy:portHeight,rx:apertureRadius,ry:apertureRadius,count:segments,datum:0,
    depth:[sill+24.99,Infinity]
  })));
  const frame=group('Cargo gallery hull windows');
  const span=outerPlane-sill-25.109;
  const clear=new T.MeshStandardMaterial({name:'Clear freight glazing',color:0xb2d4eb,
    transparent:true,opacity:.066,depthWrite:false,side:T.DoubleSide});
  for(const [i,x] of portholes.entries()){
    const at=(shape,mat,r)=>put(frame,shape,mat,x,centreHeight,r);
    const shaft=at(new T.CylinderGeometry(1.542,1.486,span,segments,1,true),m.dark,outerPlane-span/2);
    shaft.rotation.x=Math.PI/2;
    at(new T.RingGeometry(1.486,1.667,segments),m.seam,outerPlane-span);
    at(new T.RingGeometry(1.512,1.905,segments),m.bronze,outerPlane);
    const sleeve=at(new T.CylinderGeometry(1.891,1.891,7.2,segments,1,true),m.hull,outerPlane-3.6);
    sleeve.rotation.x=Math.PI/2;
    at(new T.CircleGeometry(1.545,segments),clear,outerPlane-.023);
    const [lip,flange]=mouths[i];
    const tip=lip.map(r=>r+.054);
    band(frame,m.dark,'Taper from glazing to outer lip',x,[1.512,1.642],[
      samples.map(()=>outerPlane),tip
    ]);
    band(frame,m.light,'Flange against the curved rim',x,[1.642,bezelRadius],[
      tip,flange.map(r=>r+.034)
    ]);
    for(const offset of [1.45,4.34,7.26]){
      const r=1.486+.056*(1-offset/span);
      at(new T.TorusGeometry(r,.048,4,24),m.bronze,outerPlane-offset);
    }
    for(const s of [-1,1])box(frame,m.dark,x+s*1.945,centreHeight,outerPlane-2.71,.16,3.47,5.72);
  }
  const casement=batch(frame);
  casement.rotation.y=angle;
  part.add(casement);
}
