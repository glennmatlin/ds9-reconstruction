import * as T from 'three';
import {cheekX} from './runabout-glazing.js';
import {letters} from './fronts.js';
import {group,put} from './parts.js';

// Use only the front glyph faces as paint on the mounting surface. The
// rear and side faces of extruded signage add no visible exterior detail.
export function surfaceText(g,m,name,title,width,height,map){
  const label=group(name);
  letters(label,title,m,width,0,height,0);
  const source=label.children[0].geometry;
  source.computeBoundingBox();
  const size=source.boundingBox.getSize(new T.Vector3()),pos=source.attributes.position;
  const front=source.boundingBox.max.z,points=[];
  for(let i=0;i<pos.count;i+=3){
    if([0,1,2].some(j=>Math.abs(pos.getZ(i+j)-front)>1e-7))continue;
    for(let j=0;j<3;j++){
      const x=pos.getX(i+j)*width/size.x,y=pos.getY(i+j)*height/size.y;
      points.push(...map(x,y,.003));
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.computeVertexNormals();
  const part=put(g,geometry,m);
  part.name=name;
  return part;
}

export function surfaceStrip(g,m,name,x0,x1,y0,y1,map,steps=1){
  const positions=[],indices=[];
  // The strip is a thin solid over its carrier, with four vertices
  // at each cross-section.
  for(let j=0;j<=steps;j++){
    const x=T.MathUtils.lerp(x0,x1,j/steps);
    for(const [y,relief] of [[y0,-.003],[y1,-.003],[y1,.002],[y0,.002]]){
      positions.push(...map(x,y,relief));
    }
  }
  for(let j=0;j<steps;j++)for(let i=0;i<4;i++){
    const a=4*j+i,b=4*j+(i+1)%4;
    indices.push(a,b,b+4,b+4,a+4,a);
  }
  indices.push(0,2,1,0,3,2);
  const n=4*steps;
  indices.push(n,n+1,n+2,n,n+2,n+3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const part=put(g,geo,m);
  part.name=name;
  return part;
}

export function flightMarks(g,m){
  surfaceText(g,m.registry,'Bow registry','NCC-72452',2.05,.20,(u,v,depth)=>{
    const z=-10.95+v;
    const height=.875+.905*(z+10.6);
    return [-u,height+depth,z];
  });
  for(const side of [-1,1]){
    const name=side<0?'Port':'Starboard';
    const map=(z,y,depth)=>[side*(cheekX(z)+depth),y,z];
    for(const y of [.206,.382])for(const [a,b] of [[-10.21,-9.68],[-9.68,-7.28]]){
      surfaceStrip(g,m.pennant,name+' hull pennant',a,b,y-.013,y+.013,map);
    }
    surfaceText(g,m.registry,name+' ship name','U.S.S. RIO GRANDE',2.05,.100,
      (u,v,depth)=>map(-8.52-side*u,.288+v,depth));
  }
}
