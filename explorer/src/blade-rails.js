import {BufferGeometry,Float32BufferAttribute,MathUtils,Vector3} from 'three';
import {relative} from './ring-layout.js';
import {group,put} from './parts.js';

// The guide pair stays on the inboard face of each shaft. Separate the
// two paths before the quarter turn so that the rear corners can swing.
export function guidePair(line,m){
  const crew=line.type==='crew';
  const pair=group(line.name+' · twin guide rails');
  pair.rotation.y=line.tip.axis.angle;
  const path=line.path.map((p,i)=>{
    const [r]=relative(line.tip.axis,[p.x,p.z]);
    const turn=MathUtils.smoothstep((i+line.samples+1-line.path.length)/line.samples,.04,.275);
    return new Vector3(r,p.y,MathUtils.lerp(crew?-2.78:4.11,crew?-1.91:1.91,turn));
  });
  // Each ring is normal to the local tangent. Use a parallel pair of
  // octagonal sections rather than a chain of overlapping cylinders.
  const count=8,vertices=[],indices=[];
  const delta=new Vector3(),normal=new Vector3(),side=new Vector3(),v=new Vector3();
  for(let i=0;i<path.length;i++){
    delta.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]).normalize();
    normal.set(0,0,1).cross(delta).normalize();
    side.crossVectors(delta,normal);
    const base=i*count;
    for(let j=0;j<count;j++){
      const angle=j*2*Math.PI/count;
      v.copy(path[i]).addScaledVector(normal,.048*Math.cos(angle)).addScaledVector(side,.048*Math.sin(angle));
      vertices.push(v.x,v.y,v.z);
      const a=base+j,b=base+(j+1)%count;
      if(i>0)indices.push(a-count,b-count,b,b,a,a-count);
      if(j>=2){
        if(i===0)indices.push(0,j,j-1);
        if(i===path.length-1)indices.push(base,a-1,a);
      }
    }
  }
  const rail=new BufferGeometry();
  rail.setAttribute('position',new Float32BufferAttribute(vertices,3));
  rail.setIndex(indices);
  rail.computeVertexNormals();
  for(const s of [-1,1])put(pair,rail,m.metal,s*.55,0,0).name='96 mm guide';
  return pair;
}
