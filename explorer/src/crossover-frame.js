import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import layout from '../blender/src/exterior-crossover-frame.json' with {type:'json'};

function casting(part,attributes){
  const geometry=new T.BufferGeometry();
  const positions=part.triangles.flatMap(face=>face.flatMap(index=>part.browser[index]));
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const count=positions.length/3;
  geometry.computeVertexNormals();
  geometry.setIndex(Array.from({length:count},(_,i)=>i));
  for(const [name,attribute] of Object.entries(attributes)){
    if(name==='position'||name==='normal')continue;
    // The frame is painted in the stock alloy, so existing crossover
    // plate/side shader masks must stay neutral on its added vertices.
    const neutral=new attribute.array.constructor(count*attribute.itemSize);
    geometry.setAttribute(name,new T.BufferAttribute(neutral,attribute.itemSize,attribute.normalized));
  }
  return geometry;
}

// Append after the existing crossover finish to reuse its material batch
// without activating the engraved plate map on the physical castings.
export function addCrossoverFrames(component){
  for(let axis=1;axis<=3;axis++){
    for(const material of ['Titanium','Oxidized metal']){
      const mesh=component.getObjectByName('Crossover '+axis+' / '+material);
      if(!mesh?.isMesh)throw Error('Missing service frame carrier batch');
      const source=mesh.geometry;
      const added=layout.parts.filter(part=>part.material===material)
        .map(part=>casting(part,source.attributes));
      const geometry=mergeGeometries([source,...added]);
      if(!geometry)throw Error('Cannot merge ventral service frame');
      mesh.geometry=geometry;
    }
  }
}
