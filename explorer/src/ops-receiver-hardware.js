import * as T from 'three';
import table from '../blender/src/ops-receiver-hardware.json' with {type:'json'};
import {elevation} from './elevations.js';

const removedNames=new Set(table.remove.map(p=>p.name));
export const opsReceiverLayout=table;

function matches(mesh,record){
  if(mesh.name!==record.name||mesh.material.name!==record.material)return false;
  const g=mesh.geometry,p=g.attributes.position;
  if(p.count!==record.vertices.length||(g.index?.count??p.count)!==record.triangles.length*3)return false;
  const xyz=new T.Vector3(),expected=new T.Vector3();
  for(let i=0;i<p.count;i++){
    xyz.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    xyz.y+=elevation.core;
    expected.fromArray(record.vertices[i]);
    if(xyz.distanceTo(expected)>.002)return false;
  }
  return true;
}

function buildPiece(group,m,inverse,specs){
  const vertices=[],triangles=[],point=new T.Vector3();
  for(const spec of specs){
    const offset=vertices.length/3;
    for(const p of spec.vertices){
      point.fromArray(p);point.y-=elevation.core;point.applyMatrix4(inverse);
      vertices.push(...point.toArray());
    }
    for(const face of spec.triangles)triangles.push(...face.map(i=>offset+i));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);
  const flat=geometry.toNonIndexed();geometry.dispose();
  flat.computeVertexNormals();
  flat.setIndex(Array.from({length:flat.attributes.position.count},(_,i)=>i));
  const mesh=new T.Mesh(flat,m.hull);
  mesh.name=specs[0].role==='side'?'Ops arm access frame':'Ops receiver louver cartridge';
  group.add(mesh);
}

export function fitOpsReceiver(core,m){
  const ops=core.getObjectByName('Ops and communications crown');
  if(!ops?.isGroup)throw Error('Missing original Ops crown');
  core.updateWorldMatrix(true,true);
  const original=[];
  ops.traverse(o=>{if(o.isMesh&&removedNames.has(o.name))original.push(o);});
  if(original.length!==table.remove.length)throw Error('Changed Ops receiver stock population');
  const used=new Set();
  for(const record of table.remove){
    const parts=original.filter(o=>!used.has(o)&&matches(o,record));
    if(parts.length!==1)throw Error('Ambiguous original Ops detail '+record.name);
    used.add(parts[0]);
  }
  for(const mesh of used)mesh.parent.remove(mesh);
  const inverse=ops.matrixWorld.clone().invert();
  for(const part of table.pieces){
    if(part.role==='rib')continue;
    const specs=[part];
    if(part.role==='cheek')
      specs.push(...table.pieces.filter(p=>p.role==='rib'&&p.assembly===part.assembly));
    buildPiece(ops,m,inverse,specs);
  }
}
