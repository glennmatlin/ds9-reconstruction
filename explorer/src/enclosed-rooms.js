import {Box3,Vector3,Frustum,Matrix4} from 'three';
import {deck,locate} from './ring-layout.js';
import {workingRooms} from './freight-plan.js';

// Most holds have one entrance. Multi-door rooms must stay visible
// through each opening, including the D01 side passage.
// Keep every room in the collision model and Blender file.
export function enclosedRooms(area){
  const frustum=new Frustum(),matrix=new Matrix4();
  const units=area.children.map((unit,i)=>{
    const {pose,depth,halfWidth,height,kind,id}=workingRooms[i];
    const bounds=new Box3(),gate=new Box3(),sill=deck+(unit.userData?.rise??0);
    for(const sign of [-1,1]){
      const [x,z]=locate(pose,sign*2.18,0);
      gate.expandByPoint(new Vector3(x,sill-.09,z)).expandByPoint(new Vector3(x,sill+3.4,z));
      for(const d of [0,depth]){
        const [a,b]=locate(pose,sign*halfWidth,d);
        bounds.expandByPoint(new Vector3(a,sill-.2,b)).expandByPoint(new Vector3(a,sill+height,b));
      }
    }
    // A double-ended passage and the ported bay must also remain visible
    // through the outboard viewports and the second doorway.
    if(kind==='inspection'||kind==='four'||id==='Freight D01')gate.union(bounds);
    return {unit,sill,outboard:kind==='inspection'||kind==='four',bounds:bounds.expandByScalar(.3),gate:gate.expandByScalar(.36)};
  });
  return camera=>{
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const y=camera.position.y;
    for(const {unit,sill,bounds,gate,outboard} of units){
      unit.visible=bounds.containsPoint(camera.position)||
        (outboard||y>sill-.28&&y<sill+13.6)&&frustum.intersectsBox(gate);
    }
  };
}
