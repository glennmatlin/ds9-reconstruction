import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {materials,station} from '../src/station.js';
import {rootFairings} from '../src/root-fairings.js';
const table=[[83,27],[151,29],[232,40],[279,44],[324,46.8],[348,48.4],[372,52.1],
 [411,57.2],[429,59.4],[455,62.4],[485,67.8],[516,75.5],[546,89.1],
 [568,103],[585,118.4],[600,136.6],[613,157.1],[620,169],[627,176],[643,179]];
const templates=JSON.parse(readFileSync(new URL('./crossover-seams-samples.json',import.meta.url),'utf8'));
function equal(a,b){return a.length===b.length&&a.every((v,i)=>v===b[i]);}
function compareZup(actual,expected){
 for(const [i,[x,y,z]] of expected.entries()){
  const vector=[x,z,-y];
  for(let j=0;j<3;j++)assert.ok(Math.abs(actual[3*i+j]-vector[j])<.002);
 }
}
test('only two projected lower seam sheets change and match the reopened Blender coordinates',()=>{
 const previous=new Group(),next=new Group(),palette=materials();
 rootFairings(previous,palette,table);rootFairings(next,palette,table,{exteriorSeams:true});
 assert.equal(previous.children.length,next.children.length);
 const changed=[];
 for(const [i,mesh] of previous.children.entries()){
  const replacement=next.children[i];
  const a=mesh.geometry.attributes.position.array,b=replacement.geometry.attributes.position.array;
  assert.equal(mesh.name,replacement.name);
  assert.ok(equal(mesh.geometry.index.array,replacement.geometry.index.array));
  if(equal(a,b)){
   assert.ok(equal(mesh.geometry.attributes.normal.array,replacement.geometry.attributes.normal.array));
   continue;
  }
  assert.equal(mesh.name,'Ventral flange transverse seam');
  assert.ok(a[0]===552||a[0]===577);
  compareZup(a,templates[a[0]].stock);compareZup(b,templates[a[0]].mounted);
  changed.push(a[0]);
 }
 assert.deepEqual(changed,[552,577]);
});
function collect(root){const ret=[];root.traverse(m=>{if(m.isMesh)ret.push(m);});return ret;}
test('all three crossover recess batches retain the two seated seams',()=>{
 const parts=collect(station()).filter(m=>/^Crossover [123] \/ Recess$/.test(m.name));
 assert.equal(parts.length,3);
 for(const part of parts){
  const p=part.geometry.attributes.position;
  for(const {mounted} of Object.values(templates)){
   for(const [x,y,z] of mounted){
    let near=Infinity;
    for(let i=0;i<p.count;i++)near=Math.min(near,Math.hypot(p.getX(i)-x,p.getY(i)-z,p.getZ(i)+y));
    assert.ok(near<.002,part.name+' seam missed by '+near+' m');
   }
  }
 }
});
