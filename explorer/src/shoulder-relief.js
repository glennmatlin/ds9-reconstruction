import * as T from 'three';
import layout from '../blender/src/s1a-shoulder-relief.json' with {type:'json'};

// The compact profiles retain the major asymmetric castings, and use the
// same registered coordinates and existing opaque material batches.
export function addShoulderRelief(dock,palette){
  const p=new T.Vector3();
  for(const angle of [0,2*Math.PI/3,4*Math.PI/3]){
    const rotation=new T.Matrix4().makeRotationY(-angle),batches=new Map();
    for(const family of layout.families){
      for(const part of family.compact){
        for(const [i,face] of part.triangles.entries()){
          const key=part.finishes[i];
          if(!batches.has(key))batches.set(key,[]);
          const positions=batches.get(key);
          for(const index of face){
            p.fromArray(part.vertices[index]).applyMatrix4(rotation);
            positions.push(...p.toArray());
          }
        }
      }
    }
    for(const [key,positions] of batches){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setIndex(Array.from({length:positions.length/3},(_,i)=>i));
      geometry.computeVertexNormals();
      const mesh=new T.Mesh(geometry,palette[key]);
      mesh.name='Shoulder relief / '+key;
      dock.add(mesh);
    }
  }
}
