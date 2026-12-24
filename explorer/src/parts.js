import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rad = Math.PI / 180;
export function group(name, degrees = 0) {
  const g = new T.Group();
  g.name = name;
  g.rotation.y = -degrees * rad;
  return g;
}

export function put(parent, geo, material, x=0, y=0, z=0) {
  const mesh = new T.Mesh(geo, material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

const cube = new T.BoxGeometry();
export function box(g,m,x,y,z,l,h,w) {
  const o = put(g,cube,m,x,y,z);
  o.scale.set(l,h,w);
  return o;
}

// Footprint is described in the XZ plane, with its center at height y.
export function slab(g,m,xz,y,thickness,bevel=0) {
  const shape = new T.Shape(xz.map(([x,z])=>new T.Vector2(x,-z)));
  const geo = new T.ExtrudeGeometry(shape, {
    depth:thickness, bevelEnabled:bevel>0, bevelSegments:1,
    bevelSize:bevel, bevelThickness:bevel, steps:1
  });
  geo.rotateX(-Math.PI/2);
  return put(g,geo,m,0,y-thickness/2,0);
}

// Pole triangles on turned profiles collapse to one point. Material splits
// can also leave vertices with no faces. Keep only the used positions and
// their original shading normals, including hard edges.
export function compact(geo, extraAttributes = []){
  const {position}=geo.attributes,ids=geo.index.array;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const map=new Int32Array(position.count).fill(-1);
  const faces=new Uint32Array(ids.length);
  let count=0,total=0;
  for(let j=0;j<ids.length;j+=3){
    a.fromBufferAttribute(position,ids[j]);
    b.fromBufferAttribute(position,ids[j+1]);
    c.fromBufferAttribute(position,ids[j+2]);
    if(c.sub(a).cross(b.sub(a)).lengthSq()<1e-15)continue;
    for(let i=j;i<j+3;i++){
      const id=ids[i];
      if(map[id]===-1)map[id]=count++;
      faces[total++]=map[id];
    }
  }
  if(total!==ids.length||count!==position.count){
    for(const name of ['position','normal',...extraAttributes]){
      const attribute=geo.attributes[name],size=attribute.itemSize;
      const array=new attribute.array.constructor(count*size);
      for(let i=0;i<map.length;i++)if(map[i]!==-1){
        for(let k=0;k<size;k++)array[map[i]*size+k]=attribute.array[i*size+k];
      }
      geo.setAttribute(name,new T.BufferAttribute(array,size,attribute.normalized));
    }
    const Index=count<65535?Uint16Array:Uint32Array;
    geo.setIndex(new T.BufferAttribute(new Index(faces.subarray(0,total)),1));
  }
  geo.computeBoundingSphere();
}

// The engraved cover batch carries both UV and color through its cut surfaces.
// Other skin finishes may reproject their UVs independently after clipping.
export function cutTextureAttributes(geometry){
  return geometry.attributes.uv&&geometry.attributes.color?['uv','color']:[];
}

// A vertex-colored textured finish can absorb its plain base material. The
// association is applied only when the finish itself is present in a batch.
export const plainBatchMaterial = Symbol('plain material in textured batch');

function plainTextureAttributes(geometry, color) {
  const count=geometry.attributes.position.count;
  const uv=new Float32Array(count*2).fill(.5);
  const colors=new Float32Array(count*3);
  for(let i=0;i<count;i++)color.toArray(colors,i*3);
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
}

// Flatten once in local coordinates to keep the browser draw list short.
// The unbatched generator retains editable sector and component transforms.
export function batch(root) {
  root.updateWorldMatrix(true,true);
  const inverse = root.matrixWorld.clone().invert();
  const byMaterial = new Map();
  const plainTargets = new Map();
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    for (const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]) {
      if (mat?.[plainBatchMaterial]) plainTargets.set(mat[plainBatchMaterial],mat);
    }
  });
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    const transform = new T.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    const parts = Array.isArray(mesh.material) ? g.groups : [
      {start:0, count:g.index?.count ?? g.attributes.position.count, materialIndex:0}
    ];
    for(const {start,count,materialIndex} of parts) {
      const source = Array.isArray(mesh.material) ? mesh.material[materialIndex] : mesh.material;
      const mat = plainTargets.get(source)??source;
      if (!mat) throw Error('Missing material in ' + root.name);
      if(!byMaterial.has(mat)) byMaterial.set(mat,[]);
      const copy = new T.BufferGeometry();
      copy.setAttribute('position', g.attributes.position.clone());
      if (g.attributes.normal) copy.setAttribute('normal',g.attributes.normal.clone());
      // A textured finish can opt in to its additional vertex attributes.
      if (mat!==source) plainTextureAttributes(copy,source.color);
      else for(const name of mat.userData.batchAttributes??[]){
        copy.setAttribute(name,g.attributes[name].clone());
      }
      const index = g.index ? g.index.array.slice(start,start+count) :
        Uint32Array.from({length:count}, (_,i)=>start+i);
      if(transform.determinant()<0) {
        for (let i=0;i<index.length;i+=3) [index[i],index[i+1]]=[index[i+1],index[i]];
      }
      copy.setIndex(new T.BufferAttribute(index,1));
      if(!copy.attributes.normal) copy.computeVertexNormals();
      copy.applyMatrix4(transform);
      byMaterial.get(mat).push(copy);
    }
  });
  const out = group(root.name);
  for (const [mat,parts] of byMaterial) {
    const geo=mergeGeometries(parts);
    if (!geo) throw Error('Incompatible geometry in '+root.name);
    compact(geo,mat.userData.batchAttributes);
    const merged=put(out,geo,mat);
    merged.name=root.name+' / '+mat.name;
    merged.receiveShadow=merged.castShadow=true;
  }
  return out;
}
