import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {collectDorsalPanels,dorsalPanelUV,dorsalSections} from '../src/dorsal-panel-finish.js';

function meshes(model){
  const result=[];
  model.updateWorldMatrix(true,true);
  model.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}
function key(g,ids){
  const p=g.attributes.position,n=g.attributes.normal;
  return ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',')).join('/');
}

test('dorsal plate finish owns precisely the six long bevel webs and no other faces',()=>{
  // Validate the original atlas registration; the reflected corner transport
  // is covered against the installed candidate by docking-pocket-reflection.
  const stock=meshes(assembledStation({finishDorsalPanels:false,reflectDockingPocketHandedness:false}));
  const candidate=meshes(assembledStation({reflectDockingPocketHandedness:false}));
  const raw=collectDorsalPanels(buildDocking(materials(),{previewArches:true,previewHinge:true}));
  const selected=candidate.filter(o=>o.geometry.attributes.dorsalPanelUv);
  assert.equal(selected.length,1);
  assert.equal(selected[0].name,'Docking ring / Titanium');
  assert.equal(candidate.filter(o=>o.material===selected[0].material).length,1);
  assert.equal(stock.length,candidate.length);
  assert.equal(candidate.length,compactDraws);
  assert.equal(candidate.reduce((n,o)=>n+o.geometry.index.count/3,0),compactTriangles);
  for(let i=0;i<stock.length;i++){
    const a=stock[i],b=candidate[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.equal(a.material.name,b.material.name);
    assert.equal(a.castShadow,b.castShadow);
    assert.equal(a.receiveShadow,b.receiveShadow);
    assert.equal(a.material.color.getHex(),b.material.color.getHex());
    assert.equal(a.material.metalness,b.material.metalness);
    assert.equal(a.material.roughness,b.material.roughness);
    assert.equal(a.material.side,b.material.side);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    for(const [name,attr] of Object.entries(a.geometry.attributes))
      assert.deepEqual(attr.array,b.geometry.attributes[name].array);
  }
  const g=selected[0].geometry,uv=g.attributes.dorsalPanelUv,p=g.attributes.position,ids=g.index.array;
  assert.equal(uv.count,p.count);
  const counts={},observed=new Map(),remaining=new Map(raw);
  let outside=0;
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]];
    const signature=key(g,tri),section=remaining.get(signature);
    const active=tri.map(id=>uv.getX(id)>=0);
    assert.ok(active.every(value=>value===active[0]));
    if(active[0]){
      assert.ok(section!==undefined,'Selected an unrelated face');
      assert.ok(dorsalSections.includes(section));
      remaining.delete(signature);
      counts[section]=(counts[section]??0)+1;
      if(!observed.has(section))observed.set(section,[]);
      observed.get(section).push(tri.map(id=>[p.getX(id),-p.getZ(id),p.getY(id)].map(x=>x.toFixed(5)).join(',')).sort().join('/'));
      for(const id of tri){
        const expected=dorsalPanelUV(p.getX(id),p.getY(id),p.getZ(id),section);
        assert.ok(Math.abs(uv.getX(id)-expected[0])<1e-7);
        assert.ok(Math.abs(uv.getY(id)-expected[1])<1e-7);
        assert.ok(expected[0]>=0&&expected[0]<=1&&expected[1]>=0&&expected[1]<=1);
      }
    }else{
      assert.equal(section,undefined,'Missing named bevel face');
      for(const id of tri)assert.deepEqual([uv.getX(id),uv.getY(id)],[-2,0]);
      outside++;
    }
  }
  assert.equal(remaining.size,0);
  assert.deepEqual(counts,{1:316,2:316,5:316,6:316,9:316,10:316});
  assert.ok(outside>10000);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  selected[0].material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.dorsalAtlas.value);
  assert.match(shader.vertexShader,/attribute vec2 dorsalPanelUv/);
  assert.match(shader.fragmentShader,/dorsalCoord.x>=0.0/);
  assert.match(shader.fragmentShader,/diffuseColor.rgb\*=dorsalTexel.r/);
  assert.match(shader.fragmentShader,/dorsalGradient=0.10/);
  for(const [section,records] of observed)console.log('Section',section,'canonical Blender XYZ faces SHA-256',
    createHash('sha256').update(records.sort().join('\n')+'\n').digest('hex'));
});

test('handed endpoints and fullDetail preserve the frozen source',()=>{
  for(const section of dorsalSections){
    const a=(section*30+2.55)*Math.PI/180,b=((section+1)*30-3.49)*Math.PI/180;
    const sample=(angle,y)=>dorsalPanelUV(690*Math.cos(angle),y,690*Math.sin(angle),section);
    const reversed=section===6||section===10;
    const first=sample(a,26.2535),last=sample(b,9.9015);
    assert.ok(Math.abs(first[0]-(reversed?0:1))<1e-10);
    assert.ok(Math.abs(last[0]-(reversed?1:0))<1e-10);
    assert.ok(Math.abs(first[1])<1e-10);
    assert.ok(Math.abs(last[1]-1)<1e-10);
  }
  const full=meshes(assembledStation({fullDetail:true,finishDorsalPanels:true}));
  assert.ok(full.every(o=>!o.geometry.attributes.dorsalPanelUv));
  assert.ok(full.every(o=>!o.material.userData.dorsalPanelFinish));
});
