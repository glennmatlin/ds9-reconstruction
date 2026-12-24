import * as T from 'three';
import profile from '../blender/src/auxiliary-berths.json' with {type:'json'};
import {plainBatchMaterial} from './parts.js';

// Coordinates are radial reach, height above the lock and tangent. The shelf
// sweeps back towards the longer cheek. Use the same lofts as the saved master.
export function auxiliaryHardware(gold){
  const positions=[],colors=[];
  function add(part,offset=0){
    for(const [i,face] of part.triangles.entries()){
      for(const id of face){
        const [x,h,u]=part.vertices[id];
        positions.push(x+profile.sweep*offset,h,u+offset);
        colors.push(...profile.colors[part.paint[i]]);
      }
    }
  }
  for(const [key,part] of Object.entries(profile.parts)){
    if(key==='web')for(const offset of profile.webCenters)add(part,offset);
    else add(part);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const count=positions.length/3;
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*count).fill(.5),2));
  geo.setIndex(Array.from({length:count},(_,i)=>i));
  geo.computeVertexNormals();

  // Batch with the existing service metal. Both stops are enamel.
  const material=gold.clone();
  material[plainBatchMaterial]=gold;
  material.color.setRGB(1,1,1);
  material.vertexColors=true;
  material.userData.batchAttributes=['uv','color'];
  const mesh=new T.Mesh(geo,material);
  mesh.name='Auxiliary retractors and swept comb';
  return mesh;
}
