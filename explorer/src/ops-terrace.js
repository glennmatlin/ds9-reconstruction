import * as T from 'three';
import terrace from '../blender/src/exterior-ops-terrace.json' with {type:'json'};

// Keep the visible rolled lip, both ends of each groove field and the
// outer pressure-skin seat. The back of the cast shelf is hidden by the
// pressure floor and by the steep roof it joins.
const courses=[
  [0,40],[2,40],[3,40],
  [4,80],[6,80],[7,80],[9,80],
  [11,60],[12,60]
];
export const terraceRows=Object.freeze(courses.map(([index])=>index));
const metals=['Titanium','Oxidized metal','Pale alloy'];

function bearings(count){
  const {groove,bevel,step}=terrace;
  const span=count===80?[-groove,groove,groove+bevel,step-groove-bevel]:
    Array.from({length:count/terrace.count},(_,i)=>i*360/count-groove);
  const values=Array.from({length:terrace.count},(_,i)=>span.map(angle=>angle+i*step)).flat();
  return [...values,360-groove];
}

export function terraceRecess(bearing){
  const delta=Math.abs(T.MathUtils.euclideanModulo(bearing+terrace.step/2,terrace.step)-terrace.step/2);
  return T.MathUtils.clamp((terrace.groove+terrace.bevel-delta)/terrace.bevel,0,1);
}

function ring(index,count,vertices){
  const [radius,height,coefficient]=terrace.profile[index];
  const angles=bearings(count),offset=vertices.length/3;
  for(let i=0;i<count;i++){
    const bearing=angles[i],angle=T.MathUtils.degToRad(bearing);
    vertices.push(radius*Math.cos(angle),height-terrace.depth*coefficient*terraceRecess(bearing),radius*Math.sin(angle));
  }
  return {index,angles,offset,count};
}

function metalFor(inner,outer,bearing){
  const relief=terrace.profile[inner.index][2]||terrace.profile[outer.index][2];
  if(relief&&terraceRecess(bearing)>.9999)return 'Oxidized metal';
  if(inner.index===2)return 'Pale alloy';
  return terrace.profile[inner.index][3];
}

// Merge two ascending angular station streams. Matching events turn into
// quads; nonmatching ones produce a triangle, avoiding extra flat rings.
function join(inner,outer,faces){
  const vertex=(r,i)=>r.offset+(i%r.count);
  function emit(ids,angles){
    const material=metalFor(inner,outer,angles.reduce((sum,a)=>sum+a,0)/3);
    faces[material].push(...ids);
  }
  let i=0,j=0;
  while(i<inner.count||j<outer.count){
    const a=inner.angles[i],b=outer.angles[j];
    const nextA=inner.angles[i+1]??Infinity,nextB=outer.angles[j+1]??Infinity;
    const p=vertex(inner,i),q=vertex(outer,j);
    if(nextA<=nextB+1e-8){
      emit([p,vertex(inner,i+1),q],[a,nextA,b]);
      i++;
    }
    if(nextB<=nextA+1e-8){
      emit([vertex(inner,i),vertex(outer,j+1),q],[inner.angles[i],nextB,b]);
      j++;
    }
  }
}

export function opsTerraceGeometry(){
  const vertices=[],faces=Object.fromEntries(metals.map(m=>[m,[]]));
  const rings=courses.map(([index,count])=>ring(index,count,vertices));
  for(let i=1;i<rings.length;i++)join(rings[i-1],rings[i],faces);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const indices=[];
  for(const [i,metal] of metals.entries()){
    g.addGroup(indices.length,faces[metal].length,i);
    indices.push(...faces[metal]);
  }
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function addOpsTerrace(promenade,materials){
  if(promenade.getObjectByName('Operations gallery radial terrace'))
    throw Error('Operations terrace already present');
  const mesh=new T.Mesh(opsTerraceGeometry(),[materials.hull,materials.dark,materials.light]);
  mesh.name='Operations gallery radial terrace';
  promenade.add(mesh);
  return mesh;
}
