import * as T from 'three';
import {group,put} from './parts.js';
import armor from '../blender/src/exterior-habitat-armor.json' with {type:'json'};

// The shared metric plate record uses Blender local XYZ; Three's Y is up.
// Retain the actual triangle winding and hard bevel normals on both faces.
export function addHabitatArmor(ring,mat){
  const plates=group('Habitat cap armor');
  for(const {name,vertices,triangles,material} of armor){
    if(material!=='Titanium')throw Error('Unknown Habitat armor material: '+material);
    const positions=triangles.flatMap(face=>face.flatMap(id=>{
      const [x,y,z]=vertices[id];
      return [x,z,-y];
    }));
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setIndex(Array.from({length:positions.length/3},(_,i)=>i));
    geometry.computeVertexNormals();
    put(plates,geometry,mat.hull).name=name;
  }
  ring.add(plates);
  return plates;
}
