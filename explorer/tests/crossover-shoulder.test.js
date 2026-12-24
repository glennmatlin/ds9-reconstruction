import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {Group} from 'three';
import {materials,station} from '../src/station.js';
import {rootFairings} from '../src/root-fairings.js';
const table=[[83,27],[151,29],[232,40],[279,44],[324,46.8],[348,48.4],[372,52.1],
 [411,57.2],[429,59.4],[455,62.4],[485,67.8],[516,75.5],[546,89.1],
 [568,103],[585,118.4],[600,136.6],[613,157.1],[620,169],[627,176],[643,179]];
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const record=JSON.parse(readFileSync(new URL('./crossover-flare-samples.json',import.meta.url),'utf8'));
function collect(root){const result=[];root.traverse(mesh=>{if(mesh.isMesh)result.push(mesh);});return result;}
test('authored shoulder matches the guarded transport source and preserves every dorsal sheet',()=>{
 const a=new Group(),b=new Group(),m=materials();rootFairings(a,m,table,{exteriorSeams:true});rootFairings(b,m,table,{exteriorSeams:true,exteriorShoulder:true});
 assert.equal(a.children.length,b.children.length);let changed=0,maximum=0;
 for(const [i,mesh] of a.children.entries()){
  const other=b.children[i];const p=mesh.geometry.attributes.position.array,q=other.geometry.attributes.position.array;
  assert.equal(mesh.name,other.name);assert.ok(equal(mesh.geometry.index.array,other.geometry.index.array));
  if(equal(p,q))continue;
  assert.ok(mesh.name.startsWith('Ventral'));const data=record.find(r=>r.name===mesh.name&&r.material===mesh.material.name&&equal(r.positions,p));assert.ok(data);
  assert.ok(equal(data.revised,q));changed++;
  for(let j=0;j<p.length;j+=3){
   const move=Math.hypot(q[j]-p[j],q[j+1]-p[j+1],q[j+2]-p[j+2]); maximum=Math.max(maximum,move);
   if(move>1e-5&&mesh.name==='Ventral crossover root fairing')assert.ok(Math.hypot(p[j],p[j+2])<630.001&&p[j]>586);
  }
 }
 assert.equal(changed,record.length);assert.ok(maximum>10&&maximum<12);
});
test('full preview keeps all other mesh geometry and draw/index counts fixed',t=>{
 const a=collect(station({exteriorShoulder:false})),b=collect(station());assert.equal(a.length,b.length);let changed=0,total=0;
 for(const [i,mesh] of a.entries()){
  const other=b[i];assert.equal(mesh.name,other.name);assert.ok(equal(mesh.geometry.index.array,other.geometry.index.array));total+=mesh.geometry.index.count/3;
  if(equal(mesh.geometry.attributes.position.array,other.geometry.attributes.position.array))continue;
  assert.match(mesh.name,/^Crossover [123] \/ (Titanium|Oxidized metal|Bronze|Recess)$/);changed++;
 }
 assert.equal(changed,12);t.diagnostic(`${a.length} draws, ${total} indexed triangles, 12 corresponding crossover material batches changed`);
});
