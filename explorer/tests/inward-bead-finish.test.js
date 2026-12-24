import test from 'node:test';
import assert from 'node:assert/strict';
import {assembledStation} from '../src/assembled-station.js';
import table from '../blender/src/inward-bead-layout.json' with {type:'json'};

const meshes=root=>{
  root.updateWorldMatrix(true,true);
  const result=[];root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
};
const triangles=parts=>parts.reduce((s,o)=>s+o.geometry.index.count/3,0);

test('only the original continuous inboard bead is recessed, including clipped sides',()=>{
  const before=meshes(assembledStation({finishInwardBead:false}));
  const after=meshes(assembledStation());
  assert.equal(before.length,after.length);
  assert.equal(triangles(before),triangles(after));
  assert.ok(after.length<180&&triangles(after)<500000);
  let moved=0;
  const seen=new Set();
  for(const [i,a] of before.entries()){
    const b=after[i],g=a.geometry,h=b.geometry;
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.deepEqual(g.index.array,h.index.array);
    for(const name of Object.keys(g.attributes)){
      const src=g.attributes[name],dst=h.attributes[name];
      if(a.name!=='Docking ring / Pale alloy'||name!=='position'){
        assert.deepEqual(src.array,dst.array);
        continue;
      }
      assert.equal(src.count,dst.count);
      for(let j=0;j<src.count;j++){
        assert.equal(src.getX(j),dst.getX(j));
        assert.equal(src.getZ(j),dst.getZ(j));
        if(src.getY(j)===dst.getY(j))continue;
        moved++;
        const index=table.movedPositions.findIndex(p=>Math.hypot(src.getX(j)-p[0],src.getY(j)-p[1],src.getZ(j)-p[2])<.002);
        assert.ok(index>=0);seen.add(index);
        const factor=(table.topZ-table.newZ)/(table.topZ-table.oldZ);
        assert.ok(Math.abs(dst.getY(j)-(table.topZ+(src.getY(j)-table.topZ)*factor))<.0001);
      }
    }
  }
  assert.equal(moved,1069);assert.equal(seen.size,473);
  console.log({draws:after.length,triangles:triangles(after),moved,unique:seen.size});
});
test('the full exporter retains its original narrow trim',()=>{
  const full=meshes(assembledStation({fullDetail:true,finishInwardBead:true}));
  assert.ok(full.every(o=>!o.geometry.userData.inwardBeadSeparated));
});
