import {Box3,Matrix4,Triangle,Vector3} from 'three';

// A mesh AABB tests the broad phase only. Transform potentially crossing
// triangles into the proposed volume so curved shells, spokes and shafts
// can be checked without treating the entire annulus as a solid disk.
export function indexStructure(...roots){
  const list=[];
  for(const root of roots){
    root.updateWorldMatrix(true,true);
    root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const g=mesh.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      list.push({mesh,bounds:g.boundingBox.clone().applyMatrix4(mesh.matrixWorld)});
    });
  }
  const inverted=new Matrix4(),transform=new Matrix4();
  const world=new Box3(),local=new Box3(),triangle=new Triangle();
  const vertices=[triangle.a,triangle.b,triangle.c];
  return (pose,box,exceptions=[],limit=6)=>{
    world.copy(box).applyMatrix4(pose);
    inverted.copy(pose).invert();
    const hits=[];
    next:for(const {mesh,bounds} of list){
      if(!world.intersectsBox(bounds))continue;
      for(let p=mesh;p;p=p.parent)if(exceptions.includes(p))continue next;
      const {geometry:g}=mesh;
      transform.multiplyMatrices(inverted,mesh.matrixWorld);
      if(!local.copy(g.boundingBox).applyMatrix4(transform).intersectsBox(box))continue;
      const {position}=g.attributes,index=g.index;
      for(let i=0;i<(index?.count??position.count);i+=3){
        for(let j=0;j<3;j++)vertices[j].fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(transform);
        if(!box.intersectsTriangle(triangle))continue;
        const point=triangle.getMidpoint(new Vector3()).applyMatrix4(pose);
        hits.push({part:mesh.parent.name+' / '+mesh.name,point:point.toArray().map(x=>+x.toFixed(3))});
        if(hits.length>=limit)return hits;
        break;
      }
    }
    return hits;
  };
}

export function clearanceBox(x0,x1,y0,y1,z0,z1){
  return new Box3(new Vector3(x0,y0,z0),new Vector3(x1,y1,z1));
}
