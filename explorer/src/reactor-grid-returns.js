import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';

// In the compact model a folded flange shares the vertical edge of each
// facing. Allow for the chord of the 60-sided gallery wall at its midpoint.
export function fitInspectionReturns(core,m){
  const group=core.getObjectByName('Lower core and fusion reactor');
  const positions=[];
  let beds=0,covers=0;
  for(const mesh of group.children){
    const bed=mesh.name==='Inspection panel bed';
    if(!bed&&mesh.name!=='Inspection panel')continue;
    if(bed)beds++;else covers++;
    const p=mesh.geometry.attributes.position;
    const x=p.getX(0),z=p.getZ(0),y0=p.getY(0),y1=p.getY(1);
    if(x!==p.getX(1)||z!==p.getZ(1)||y0>=y1)throw Error('Missing vertical access-panel edge');
    const scale=(bed?91.28:91.49)/Math.hypot(x,z);
    positions.push(x,y1,z,x,y0,z,x*scale,(y0+y1)/2,z*scale);
  }
  if(beds!==6||covers!==72)throw Error('Incomplete inspection beds or covers');
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setIndex(Array.from({length:positions.length/3},(_,i)=>i));
  g.computeVertexNormals();
  const part=new Mesh(g,m.dark);
  part.name='Reactor grid folded returns';
  if(group.getObjectByName(part.name))throw Error('Inspection folds already present');
  group.add(part);
  return part;
}
