import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {assembledStages,assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {fitDorsalPocket} from '../src/dorsal-pocket.js';
import {collectDockingPocketReflections,reflectedPocketSections} from '../src/docking-pocket-reflection.js';
import {traySignature} from '../src/dorsal-tray-finish.js';

function meshes(root) {
  const result=[];
  root.traverse(mesh=>{if(mesh.isMesh)result.push(mesh);});
  return result;
}

// Calculate from the endpoint bearings independently of the installed
// Cartesian reflection matrix.
function reflected(point,section) {
  const bearing=Math.atan2(point.z,point.x);
  const angle=(section*60+2.55+26.51)*Math.PI/180-bearing;
  const r=Math.hypot(point.x,point.z);
  return new T.Vector3(r*Math.cos(angle),point.y,r*Math.sin(angle));
}

function verifyFields(a,b,owners) {
  let margins=0;
  for (const [name,attr] of Object.entries(a.geometry.attributes)) {
    const next=b.geometry.attributes[name];
    assert.equal(attr.count,next.count);
    if (name==='position'||name==='normal') {
      const p=new T.Vector3(),q=new T.Vector3();
      for (let i=0;i<attr.count;i++) {
        p.fromBufferAttribute(attr,i);q.fromBufferAttribute(next,i);
        if (owners[i]>=0) {
          const tolerance=name==='position'?0.0001:0.000001;
          assert.ok(q.distanceTo(reflected(p,owners[i]))<tolerance);
        }else assert.deepEqual(q.toArray(),p.toArray());
      }
    }else if (name==='beltEdgeUv') {
      for (let i=0;i<attr.count;i++) {
        const section=Math.floor((1-attr.getY(i))*12),u=attr.getX(i);
        const margin=owners[i]<0&&attr.getZ(i)>0.5&&reflectedPocketSections.includes(section);
        if (margin) {
          margins++;
          assert.ok(Math.abs(next.getX(i)-((u<.5?.5:1.5)-u))<1e-7);
        }else assert.equal(next.getX(i),u);
        assert.equal(next.getY(i),attr.getY(i));
        assert.equal(next.getZ(i),attr.getZ(i));
      }
    }else assert.deepEqual(next.array,attr.array);
  }
  return margins;
}

test('the compact exterior reflects exactly the five complete outer bay pairs, and preserves stock and texture ownership', t=>{
  const raw=buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true});
  fitDorsalPocket(raw);
  const source=collectDockingPocketReflections(raw);
  const before=meshes(assembledStation({reflectDockingPocketHandedness:false}));
  const after=meshes(assembledStation());
  assert.equal(before.length,after.length);
  assert.ok(after.length<180);
  const triangles=list=>list.reduce((n,o)=>n+o.geometry.index.count/3,0);
  assert.equal(triangles(before),triangles(after));
  assert.ok(triangles(after)<500000);
  const counts={};
  let margins=0;
  for (const [i,a] of before.entries()) {
    const b=after[i],g=a.geometry,h=b.geometry;
    assert.equal(b.name,a.name);
    assert.equal(b.material.name,a.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.equal(h.index.count,g.index.count);
    const owners=new Int8Array(g.attributes.position.count).fill(-1);
    for (let k=0;k<g.index.count;k+=3) {
      const old=[g.index.getX(k),g.index.getX(k+1),g.index.getX(k+2)];
      const next=[h.index.getX(k),h.index.getX(k+1),h.index.getX(k+2)];
      const signature=a.name.startsWith('Docking ring / ')?traySignature(g,old):null;
      const section=source.get(signature);
      if (section!==undefined) {
        source.delete(signature);
        counts[section]=(counts[section]??0)+1;
        assert.deepEqual(next,[old[0],old[2],old[1]],'reflected winding');
        for (const id of old) owners[id]=section;
      }else assert.deepEqual(next,old,'stock winding');
    }
    margins+=verifyFields(a,b,owners);
  }
  assert.equal(source.size,0);
  assert.deepEqual(counts,{1:3039,5:3039,6:3039,9:3039,10:3039});
  assert.ok(margins>0);
  t.diagnostic(JSON.stringify({triangles:triangles(after),draws:after.length,reflected:counts,marginCoordinates:margins}));
});

function fullDocking(reflectDockingPocketHandedness) {
  for (const {root,name} of assembledStages({fullDetail:true,reflectDockingPocketHandedness})) {
    if (name==='Docking ring') return root.children.at(-1);
  }
  throw Error('Missing full-detail Docking Ring');
}

test('the native source path ignores the compact handedness option',()=>{
  const before=meshes(fullDocking(false)),after=meshes(fullDocking(true));
  assert.equal(before.length,after.length);
  for (const [i,a] of before.entries()) {
    const b=after[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    assert.deepEqual(Object.keys(a.geometry.attributes),Object.keys(b.geometry.attributes));
    for (const [name,attribute] of Object.entries(a.geometry.attributes))
      assert.deepEqual(attribute.array,b.geometry.attributes[name].array);
  }
});
