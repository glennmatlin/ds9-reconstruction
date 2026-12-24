import {Vector3} from 'three';
import kit from '../blender/src/dorsal-pocket.json' with {type:'json'};

// The original measured ring patch remains the registration control.
const corners=[0,1,2,3,0,4,5,1,1,5,6,2,2,6,7,3,3,7,4,0];
const xyz=([x,y,z])=>new Vector3(x,z,-y);

export function fitDorsalPocket(ring){
  ring.updateMatrixWorld(true);
  for(const {section,name,blocks} of kit.sheets){
    const group=ring.getObjectByName('Docking ring hull section '+(section+1))
      .getObjectByName('Dorsal recesses').getObjectByName('Open bay 1');
    const mesh=group.getObjectByName(name),g=mesh.geometry,p=g.attributes.position;
    if(p.count!==20*blocks.length)throw Error('Changed pocket inventory '+name);
    const toLocal=mesh.matrixWorld.clone().invert();
    for(const [i,block] of blocks.entries()){
      const top=block.to.map(xyz);
      const fitted=[...top,...top.map(v=>v.clone().add(new Vector3(0,-block.back,0)))];
      for(const [j,k] of corners.entries()){
        const index=i*20+j;
        const old=new Vector3().fromBufferAttribute(p,index).applyMatrix4(mesh.matrixWorld);
        if(old.distanceTo(xyz(block.from[k]))>.005)throw Error('Unregistered pocket '+section+' '+name);
        const v=fitted[k].clone().applyMatrix4(toLocal);
        p.setXYZ(index,v.x,v.y,v.z);
      }
    }
    p.needsUpdate=true;
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
}
