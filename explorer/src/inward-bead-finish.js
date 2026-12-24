import table from '../blender/src/inward-bead-layout.json' with {type:'json'};

// The narrow pale bead and the raised alternating plates originally
// shared the same lower plane. Retain the anchor, cutout and radial span;
// seat only the canonical bead bottom at the separated depth.
export function separateInwardBead(docking){
  const mesh=docking.getObjectByName('Docking ring / Pale alloy');
  if(!mesh?.isMesh||mesh.material.name!=='Pale alloy'||mesh.geometry.userData.inwardBeadSeparated)
    throw Error('Missing original lower bead carrier');
  const g=mesh.geometry,p=g.attributes.position;
  const found=new Set(),vertices=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y<table.oldZ-.001||y>=table.topZ-.001||Math.hypot(x,z)<659.6||Math.hypot(x,z)>663.9)continue;
    for(const [k,q] of table.movedPositions.entries()){
      if((x-q[0])**2+(y-q[1])**2+(z-q[2])**2<.002**2){
        vertices.push(i);found.add(k);break;
      }
    }
  }
  if(found.size!==table.movedPositions.length)throw Error('Missing canonical lower bead positions '+found.size);
  const factor=(table.topZ-table.newZ)/(table.topZ-table.oldZ);
  for(const i of vertices)p.setY(i,table.topZ+(p.getY(i)-table.topZ)*factor);
  p.needsUpdate=true;
  g.computeBoundingBox();g.computeBoundingSphere();
  g.userData.inwardBeadSeparated=true;
  return vertices.length;
}
