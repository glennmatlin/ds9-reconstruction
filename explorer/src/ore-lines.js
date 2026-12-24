import {BufferGeometry,CylinderGeometry,Float32BufferAttribute,Vector3} from 'three';
import {batch,group,put} from './parts.js';
import {deck} from './ring-layout.js';
import {oreLines,oreRadius,oreRim} from './ore-line-plan.js';

const sides=8;
const up=new Vector3(0,1,0), transverse=new Vector3(0,0,1);
const clamp=new CylinderGeometry(oreRim,oreRim,.26,sides,1,true);
const gasket=new CylinderGeometry(oreRim-.018,oreRim-.018,.055,sides,1,true);
const collar=new CylinderGeometry(oreRim,oreRim,.17,sides,1,true);

export function oreJacket(g,m,path,radius=oreRadius){
  const geometry=new BufferGeometry(), vertices=[],indices=[];
  const radial=new Vector3(), binormal=new Vector3(), tangent=new Vector3();
  const position=new Vector3();
  for(const [i,p] of path.entries()){
    tangent.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]).normalize();
    if(!i)radial.crossVectors(tangent,transverse).normalize();
    radial.addScaledVector(tangent,-radial.dot(tangent)).normalize();
    binormal.crossVectors(tangent,radial);
    for(let j=0;j<sides;j++){
      const angle=2*Math.PI*j/sides;
      position.copy(p).addScaledVector(radial,radius*Math.cos(angle));
      position.addScaledVector(binormal,radius*Math.sin(angle));
      vertices.push(position.x,position.y,position.z);
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      if(i)indices.push(a-sides,b-sides,b,b,a,a-sides);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  put(g,geometry,m).name='Continuous fitted ore jacket';
}

function joints(g,m,path){
  let previous=0,next=9;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i], delta=b.clone().sub(a), length=delta.length();
    const tangent=delta.multiplyScalar(1/length);
    const orientation=o=>o.quaternion.setFromUnitVectors(up,tangent);
    const at=d=>a.clone().addScaledVector(tangent,d);
    for(;next<previous+length;next+=22){
      // A full collar rests on a straight section between the elbows.
      const along=next-previous;
      if(along<.18||length-along<.18)continue;
      orientation(put(g,clamp,m.bronze,...at(along))).name='Service clamp';
      orientation(put(g,gasket,m.charcoal,...at(along+.15))).name='Clamp gasket';
    }
    if(i===1)orientation(put(g,collar,m.bronze,...at(.36))).name='Conveyor coupling';
    if(i===path.length-1)orientation(put(g,collar,m.bronze,...at(length-.69))).name='Separator coupling';
    previous+=length;
  }
}

export function buildOreLines(network,m){
  const assembly=group('Pylon ore conduits');
  for(const line of oreLines){
    const path=line.points.map(([x,y,z])=>new Vector3(x,y-deck,z));
    oreJacket(assembly,m.metal,path);
    joints(assembly,m,path);
  }
  const fitted=batch(assembly);
  network.root.add(fitted);
  return fitted;
}
