import * as T from 'three';

// Keep the lower R57.2 break and the top R77.12 return. Raise only the
// surveyed interposed collar points so the existing upper conduit seats
// expose more of their stems. Coordinates are in the raw core frame.
export const shoulderDelta=[
  [57.2,0],[60.15,6],[60.36,5.7],[61.42,5.7],[62.20,4.58],
  [67.92,4.05],[69.04,4.02],[69.69,3.37],[73.7,3.3],[76.6,2.02],[77.12,0]
];

export const shoulderFamilies=new Set([
  'Angular lower shoulder and neck','Recessed circumferential joint',
  'Radial shoulder joint','Return corbel','Lower-tier window'
]);

export function rise(radius){
  for(let i=1;i<shoulderDelta.length;i++){
    const [a,u]=shoulderDelta[i-1],[b,v]=shoulderDelta[i];
    if(radius>=a&&radius<=b)return [u+(v-u)*(radius-a)/(b-a),(v-u)/(b-a)];
  }
  return [0,0];
}

export function advanceReactorShoulder(core){
  const group=core.getObjectByName('Lower core and fusion reactor');
  if(!group)throw Error('Missing raw lower-core shoulder');
  core.updateWorldMatrix(true,true);
  const inverse=core.matrixWorld.clone().invert();
  const vector=new T.Vector3(),normal=new T.Vector3(),offset=new T.Vector3();
  for(const mesh of group.children){
    if(!mesh.isMesh||!shoulderFamilies.has(mesh.name))continue;
    const transform=inverse.clone().multiply(mesh.matrixWorld);
    const normalToCore=new T.Matrix3().getNormalMatrix(transform);
    const normalToObject=new T.Matrix3().getNormalMatrix(transform.clone().invert());
    const linearInverse=new T.Matrix3().setFromMatrix4(transform.clone().invert());
    const geometry=mesh.geometry;
    const position=geometry.attributes.position;
    const normals=geometry.attributes.normal;
    let changed=false;
    for(let i=0;i<position.count;i++){
      vector.fromBufferAttribute(position,i).applyMatrix4(transform);
      const r=Math.hypot(vector.x,vector.z);
      const [d,slope]=rise(r);
      if(Math.abs(d)<1e-5)continue;
      // The specified mesh names contain the shoulder cases and their
      // hardware only. The six shaft bodies and lower dish stay untouched.
      if(vector.y < -75.7 || vector.y > -52.8)continue;
      normal.fromBufferAttribute(normals,i).applyMatrix3(normalToCore);
      normal.set(normal.x-slope*vector.x/r*normal.y,normal.y,normal.z-slope*vector.z/r*normal.y);
      normal.applyMatrix3(normalToObject).normalize();
      offset.set(0,d,0).applyMatrix3(linearInverse);
      offset.add(vector.fromBufferAttribute(position,i));
      position.setXYZ(i,offset.x,offset.y,offset.z);
      normals.setXYZ(i,normal.x,normal.y,normal.z);
      changed=true;
    }
    if(changed){
      position.needsUpdate=true;
      normals.needsUpdate=true;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
  }
}
