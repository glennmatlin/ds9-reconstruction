import {Box3,Vector3} from 'three';

// The volume test works on fixed, closed axis-aligned boxes before the
// established independent transforms and batching. A triangle lies wholly
// inside a closed convex box when all three corners are strictly inside.
// Use a single opaque host in the same rigid assembly and keep a 0.1 mm margin.
export function omitEnclosedBoxFaces(root){
  const parts=root.children.map(mesh=>{
    if(!mesh.isMesh||mesh.geometry.type!=='BoxGeometry'||mesh.geometry.index?.count!==36||
      mesh.rotation.x!==0||mesh.rotation.y!==0||mesh.rotation.z!==0||
      mesh.scale.toArray().some(n=>n<=0))throw Error('Expected unaltered box component');
    const {position}=mesh.geometry.attributes;
    const points=Array.from({length:position.count},(_,i)=>
      new Vector3().fromBufferAttribute(position,i).multiply(mesh.scale).add(mesh.position));
    return {mesh,points,bounds:new Box3().setFromPoints(points)};
  });
  const opaque=parts.filter(({mesh})=>!Array.isArray(mesh.material)&&mesh.material.opacity===1&&
    !mesh.material.transparent&&!mesh.material.alphaTest&&!mesh.material.alphaMap);
  let hidden=0;
  for(const part of parts){
    const {mesh,points,bounds}=part;
    const hosts=opaque.filter(host=>host!==part&&host.bounds.intersectsBox(bounds));
    const ids=mesh.geometry.index.array,keep=[];
    let removed=0;
    for(let i=0;i<ids.length;i+=3){
      const corners=[points[ids[i]],points[ids[i+1]],points[ids[i+2]]];
      const host=hosts.find(({bounds:b})=>corners.every(p=>
        p.x>b.min.x+.0001&&p.x<b.max.x-.0001&&
        p.y>b.min.y+.0001&&p.y<b.max.y-.0001&&
        p.z>b.min.z+.0001&&p.z<b.max.z-.0001));
      if(!host)keep.push(...ids.slice(i,i+3));
      else removed++;
    }
    if(removed){
      const geometry=mesh.geometry.clone();
      geometry.setIndex(keep);
      geometry.clearGroups();
      mesh.geometry=geometry;
      hidden+=removed;
    }
  }
  return hidden;
}
