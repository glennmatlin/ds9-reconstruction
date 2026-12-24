import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh} from 'three';
import plan from '../blender/src/exterior-ops-mounts.json' with {type:'json'};

// Opposite diagonals of the two ends give a closed, inscribed support.
// Keep all four section corners and both lateral limits of the native block.
const corners=[0,2,5,7],faces=[0,2,1,0,1,3,1,2,3,0,3,2];

// These small backing plates bridge the existing cast seams without moving
// any visible facing. The office sector omits the recess housing seats.
export function addOpsMounts(core,materials){
  const crown=core.getObjectByName('Ops and communications crown');
  if(!crown)throw Error('Operations crown missing');
  if(crown.getObjectByName('Operations crown seam seats'))throw Error('Operations seats already installed');
  const points=[],indices=[];
  for(const mount of plan.mounts){
    for(let i=0;i<mount.count;i++){
      if(mount.exclude?.includes(i))continue;
      const theta=MathUtils.degToRad(mount.angle+i*mount.step);
      const c=Math.cos(theta),s=Math.sin(theta),base=points.length/3;
      for(const corner of corners){
        const x=mount.offset+(corner<4?-1:1)*mount.halfWidth;
        const [radius,height]=mount.section[corner%4];
        points.push(radius*c+x*s,height,radius*s-x*c);
      }
      for(const i of faces)indices.push(base+i);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new Mesh(geometry,materials.dark);
  mesh.name='Operations crown seam seats';
  crown.add(mesh);
  return mesh;
}
