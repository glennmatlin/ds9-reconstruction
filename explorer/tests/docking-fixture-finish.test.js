import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import test from 'node:test';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {canonicalDockingFixtures,dockingFixtures,fixtureProfiles,fixtureSceneSha} from '../src/docking-fixture-data.js';
import {fixtureLookup,fixtureTexture} from '../src/docking-fixture-finish.js';
import corrections from '../blender/src/exterior-docking-fixture-corrections.json' with {type:'json'};

function meshes(model){
  const result=[];
  model.updateWorldMatrix(true,true);
  model.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}

test('the canonical saved Blender fixture centers and profiles are mapped without an alias',()=>{
  assert.equal(fixtureSceneSha,'511b9fbef8f1f504522e492fdc622ab5486837175fb8db8c167f424d4dfaa00f');
  assert.equal(canonicalDockingFixtures.length,196);
  assert.equal(dockingFixtures.length,171);
  assert.equal(dockingFixtures.filter(f=>f[6]===1).length,28);
  assert.equal(new Set(dockingFixtures.map(f=>f.slice(7).join('/'))).size,171);
  const removed=new Set(corrections.removed.map(pair=>pair.join('/')));
  const retained=new Set(dockingFixtures.map(f=>f.slice(7).join('/')));
  assert.equal(removed.size,25);
  assert.equal(canonicalDockingFixtures.filter(f=>!retained.has(f.slice(7).join('/'))).length,25);
  assert.ok(corrections.uncertain.every(pair=>retained.has(pair.join('/'))));
  assert.ok(canonicalDockingFixtures.filter(f=>f[6]===1).every(f=>retained.has(f.slice(7).join('/'))));
  assert.deepEqual(fixtureProfiles.passive,[[.539,-.068],[.595,.012],[.551,.090],[.370,.160],[.095,.186]]);
  assert.deepEqual(fixtureProfiles.lens,[[.552,-.068],[.595,.012],[.579,.084],[.512,.112],[.48,.095]]);
  const data=fixtureLookup(),width=data.length/8,tex=fixtureTexture();
  assert.equal(tex.image.width,width);
  assert.equal(tex.image.height,2);
  assert.equal(tex.type,T.FloatType);
  assert.equal(tex.minFilter,T.NearestFilter);
  assert.equal(tex.colorSpace,T.NoColorSpace);
  for(let i=0;i<dockingFixtures.length;i++){
    const f=dockingFixtures[i];
    const position=new T.Vector3(...f.slice(0,3)),normal=new T.Vector3(...f.slice(3,6)).normalize();
    const side=new T.Vector3(-position.z,0,position.x).normalize();
    side.addScaledVector(normal,-side.dot(normal)).normalize();
    const vertical=new T.Vector3().crossVectors(normal,side);
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12;
      const p=position.clone().addScaledVector(side,.595*Math.cos(a)).addScaledVector(vertical,.595*Math.sin(a));
      const bearing=(Math.atan2(p.z,p.x)+2*Math.PI)%(2*Math.PI);
      const index=Math.floor(bearing*width/(2*Math.PI)),value=data[(index+width)*4+3];
      assert.equal(value,i,'A visible footprint entered the neighbor lookup');
      for(let k=0;k<3;k++){
        assert.equal(data[index*4+k],Math.fround(f[k]));
        assert.equal(data[(index+width)*4+k],Math.fround(f[k+3]));
      }
    }
  }
  // No removed footprint has a retained fixture center close enough
  // to shade its old position, including the largest antialias shoulder.
  for(const f of canonicalDockingFixtures.filter(f=>removed.has(f.slice(7).join('/')))){
    const p=new T.Vector3(...f.slice(0,3));
    const bearing=(Math.atan2(p.z,p.x)+2*Math.PI)%(2*Math.PI);
    const index=Math.floor(bearing*width/(2*Math.PI));
    const nearest=data[(index+width)*4+3],other=dockingFixtures[nearest];
    assert.ok(p.distanceTo(new T.Vector3(...other.slice(0,3)))>2*.595);
  }
  tex.dispose();
});

test('only the existing Titanium draw has fixture shading and exported topology stays fixed',()=>{
  const stock=meshes(assembledStation({finishDockingFixtures:false}));
  const candidate=meshes(assembledStation());
  assert.equal(stock.length,compactDraws);
  assert.equal(candidate.length,stock.length);
  assert.equal(candidate.reduce((n,o)=>n+o.geometry.index.count/3,0),compactTriangles);
  for(const [i,a] of stock.entries()){
    const b=candidate[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    assert.deepEqual(Object.keys(a.geometry.attributes),Object.keys(b.geometry.attributes));
    for(const key of Object.keys(a.geometry.attributes)){
      assert.deepEqual(a.geometry.attributes[key].array,b.geometry.attributes[key].array);
    }
  }
  const affected=candidate.filter(o=>o.material.userData.dockingFixtureFinish);
  assert.equal(affected.length,1);
  const mesh=affected[0];
  assert.equal(mesh.name,'Docking ring / Titanium');
  assert.ok(mesh.material.userData.dorsalPanelFinish);
  assert.equal(candidate.filter(o=>o.material===mesh.material).length,1);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  mesh.material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.dorsalAtlas.value);
  assert.ok(shader.uniforms.dockFixtureSeats.value);
  assert.match(shader.vertexShader,/dockFixturePosition = position/);
  assert.match(shader.fragmentShader,/dockCarrier=abs\(dockAxial\)<0.065/);
  assert.match(shader.fragmentShader,/metalnessFactor=mix\(metalnessFactor,0.72\*dockPassive,dockCoverage\)/);
  assert.doesNotMatch(shader.fragmentShader,/emissive.*dockCoverage/);
  const full=meshes(assembledStation({fullDetail:true,finishDockingFixtures:true}));
  assert.ok(full.every(o=>!o.material.userData.dockingFixtureFinish));
});
