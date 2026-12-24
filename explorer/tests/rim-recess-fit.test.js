import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';


import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';

const sectionName='Docking ring hull section 3';
const cutaways=['Dorsal recesses','Ventral recesses'];

function ring(options){
  const root=buildDocking(materials(),options);
  root.updateMatrixWorld(true,true);
  return root;
}


function solids(root,skipCavities){
  const list=[];
  function add(obj){
    if(skipCavities&&obj.parent?.name===sectionName&&cutaways.includes(obj.name))return;
    if(obj.isMesh){
      const shape=createHash('sha256');
      const geo=obj.geometry;
      for(const [name,property] of Object.entries(geo.attributes)){
        shape.update(name);
        shape.update(Buffer.from(property.array.buffer,property.array.byteOffset,property.array.byteLength));
      }
      if(geo.index)shape.update(Buffer.from(geo.index.array.buffer,
        geo.index.array.byteOffset,geo.index.array.byteLength));
      list.push([obj.name,obj.material.name,obj.matrixWorld.toArray(),shape.digest('hex')]);
    }
    for(const child of obj.children)add(child);
  }
  add(root);
  return list;
}

test('the refit leaves all other ring geometry, including sector 3 grilles and spine, identical',()=>{
  const before=ring({fitRecesses:false}),after=ring();
  const preserved=solids(before,true);
  assert.ok(preserved.length>1000);
  assert.deepEqual(solids(after,true),preserved);
  assert.notDeepEqual(solids(after,false),solids(before,false));
});
