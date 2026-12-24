import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assembledStation} from '../src/assembled-station.js';
import {crossoverCoordinates,crossoverTags} from '../src/crossover-plate-finish.js';
import {crossoverPNG as compact113PNG} from '../src/crossover113-map-data.js';

function digest(array){
  return createHash('sha256').update(new Uint8Array(array.buffer,array.byteOffset,array.byteLength)).digest('hex');
}

function geometry(model){
  const meshes=[];
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const attrs=Object.fromEntries(Object.entries(mesh.geometry.attributes)
      .filter(([key])=>key!=='crossoverCoord')
      .map(([key,a])=>[key,digest(a.array)]));
    const index=mesh.geometry.index;
    meshes.push({name:mesh.name,attrs,index:index?digest(index.array):null,
      triangles:(index?.count??mesh.geometry.attributes.position.count)/3,
      material:mesh.material.name,
      coat:mesh.geometry.attributes.crossoverCoord?.count??0});
  });
  return meshes;
}

test('outward armor reads distinct upper and underside fields',()=>{
  assert.deepEqual(crossoverCoordinates(400,18,0,1),[(400-315)/178,.75,1]);
  assert.deepEqual(crossoverCoordinates(400,-18,0,-1),[(400-315)/178,.25,1]);
  assert.equal(crossoverCoordinates(400,4,0,1)[2],0);
  assert.equal(crossoverCoordinates(400,20,0,0)[2],0);
  assert.equal(crossoverCoordinates(400,20,0,-1)[2],0);
  assert.equal(crossoverCoordinates(320,24,0,1)[2],0);
});

test('compact crossover finish preserves all physical draws and existing attributes',()=>{
  const a=geometry(assembledStation({finishCrossoverPlates:false}));
  const b=geometry(assembledStation({finishCrossoverPlates:true}));
  assert.equal(a.length,b.length);
  let changed=0;
  for(const [i,prior] of a.entries()){
    const {coat,...revised}=b[i];
    const {coat:old,...oldGeometry}=prior;
    assert.deepEqual(revised,oldGeometry,prior.name);
    if(coat){
      assert.equal(old,0);
      assert(/^Crossover [123] \/ /.test(prior.name));
      assert(crossoverTags.includes(prior.name.split(' / ')[1]));
      changed++;
    }
  }
  assert.equal(changed,18);
});


test('the centered paired rib map has the measured compact source identity',()=>{
  const bytes=Buffer.from(compact113PNG,'base64');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'34e0ad5d72c03d4655799203b35734c1f7ab9130d9d97e046e1461074eb830d3');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[2048,2048]);
});
