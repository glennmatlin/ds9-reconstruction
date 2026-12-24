import * as T from 'three';
import {gateCastings} from './gate-castings.js';

// The lids and pins share the station's existing opaque batches. Build flat
// facets explicitly so the small wells retain their recess at grazing angles.
export function addGateCastings(dock,palette){
  const profiles=gateCastings(true),point=new T.Vector3();
  for(const angle of [0,2*Math.PI/3,4*Math.PI/3]){
    const rotation=new T.Matrix4().makeRotationY(-angle);
    const batches=new Map();
    for(const family of profiles){
      for(const {vertices,triangles,finishes} of family.parts){
        for(const [i,triangle] of triangles.entries()){
          const key=finishes[i];
          if(!batches.has(key))batches.set(key,[]);
          const positions=batches.get(key);
          for(const index of triangle){
            point.fromArray(vertices[index]).applyMatrix4(rotation);
            positions.push(point.x,point.y,point.z);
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
      mesh.name='Gate mechanisms / '+key;
      dock.add(mesh);
    }
  }
}
