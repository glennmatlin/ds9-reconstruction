import * as T from 'three';
import table from '../blender/src/s1a-gate-hardware.json' with {type:'json'};

const bearings=[0,2*Math.PI/3,4*Math.PI/3];
const inventory=['Jaw pad canted flank','Inset collar control','Upper maintenance access'];
const sourceKeys=['flank','control','maintenance'];

function stockMatches(mesh,record,rotation,inverse){
  const g=mesh.geometry,position=g.attributes.position;
  if(position.count!==record.vertices.length||(g.index?.count??position.count)!==record.triangles.length*3)
    return false;
  const transform=inverse.clone().multiply(mesh.matrixWorld);
  const local=new T.Vector3(),expected=new T.Vector3();
  for(let i=0;i<position.count;i++){
    local.fromBufferAttribute(position,i).applyMatrix4(transform);
    expected.fromArray(record.vertices[i]).applyMatrix4(rotation);
    if(local.distanceTo(expected)>.002)return false;
  }
  return true;
}

function casting(record,rotation,material,name){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(record.vertices.flat(),3));
  geometry.setIndex(record.triangles.flat());
  geometry.applyMatrix4(rotation);
  const flat=geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  flat.setIndex(Array.from({length:flat.attributes.position.count},(_,i)=>i));
  const mesh=new T.Mesh(flat,material);
  mesh.name=name;
  return mesh;
}

// The static Blender exterior uses the same canonical wrapped jaw coordinates.
// Keep the rib geometry in the existing recess draw and the painted covers in
// their existing guide draw. The full editable exporter retains its stock.
export function addPrimaryGateHardware(docking,m){
  docking.updateWorldMatrix(true,true);
  const inverse=docking.matrixWorld.clone().invert();
  const stock=new Map(inventory.map(name=>[name,[]]));
  docking.traverse(mesh=>{
    if(mesh.isMesh&&stock.has(mesh.name))stock.get(mesh.name).push(mesh);
  });
  if([...stock.values()].some(parts=>parts.length!==6))throw Error('Expected six stock parts per family');
  const controls=[],newParts=[];
  for(const angle of bearings){
    const rotation=new T.Matrix4().makeRotationY(-angle);
    for(const pair of table.pairs){
      for(let j=0;j<inventory.length;j++){
        const name=inventory[j],matches=stock.get(name).filter(mesh=>stockMatches(mesh,pair[sourceKeys[j]],rotation,inverse));
        if(matches.length!==1)throw Error('Changed primary gate carrier '+name);
        if(name==='Inset collar control')controls.push(matches[0]);
      }
      newParts.push(casting(pair.collar,rotation,m.seam,'Jaw root rib collar'),
        casting(pair.tip,rotation,m.seam,'Jaw inward rib insert'));
    }
  }
  if(new Set(controls).size!==6)throw Error('Repeated guide cover');
  const faces=new Set();
  for(const mesh of controls){
    if(mesh.material!==m.blue)throw Error('Changed original guide material');
    const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    const ids=g.index.array;
    for(let i=0;i<ids.length;i+=3){
      const key=signature(g,Array.from(ids.slice(i,i+3)));
      if(faces.has(key))throw Error('Duplicate guide control triangles');
      faces.add(key);
    }
    g.dispose();
  }
  if(faces.size!==72)throw Error('Expected 72 original control triangles');
  docking.add(...newParts);
  return faces;
}

function signature(g,ids){
  const p=g.attributes.position,n=g.attributes.normal;
  return ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',')).join('/');
}

// Only the original blue covers receive passive paint within the optical-guide
// draw. The other nine guide fittings keep their colors and emissive response.
export function finishPrimaryGateControls(docking,faces){
  const mesh=docking.getObjectByName('Docking ring / Guide light');
  if(!mesh?.isMesh||mesh.material.name!=='Guide light')throw Error('Missing guide batch');
  const g=mesh.geometry,ids=g.index.array,marks=new Int8Array(g.attributes.position.count).fill(-1);
  const remaining=new Set(faces);
  for(let i=0;i<ids.length;i+=3){
    const vertices=Array.from(ids.slice(i,i+3));
    const key=signature(g,vertices),mark=Number(remaining.delete(key));
    for(const j of vertices){
      if(marks[j]!==-1&&marks[j]!==mark)throw Error('Control shares optical-guide vertices');
      marks[j]=mark;
    }
  }
  if(remaining.size||marks.some(n=>n<0))throw Error('Incomplete primary control batch');
  g.setAttribute('primaryGateControl',new T.Float32BufferAttribute(marks,1));
  const material=mesh.material.clone(),{color,roughness,metalness}=table.coating;
  material.userData.primaryGateControlFinish=true;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float primaryGateControl; varying float gateCoat;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ngateCoat=primaryGateControl;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float gateCoat;')
      .replace('#include <color_fragment>',`#include <color_fragment>\nif(gateCoat>0.5)diffuseColor.rgb=vec3(${color.join(',')});`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nif(gateCoat>0.5)roughnessFactor=${roughness};`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\nif(gateCoat>0.5)metalnessFactor=${metalness};`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(gateCoat>0.5)totalEmissiveRadiance=vec3(0.0);');
  };
  material.customProgramCacheKey=()=> 'primary-gate-painted-control-v1';
  mesh.material=material;
}
