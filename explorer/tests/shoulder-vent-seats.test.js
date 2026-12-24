import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';
import stock from './shoulder-vents-samples.json' with {type:'json'};

const RING='Docking ring';
const names=['Tapered port shoulder','Outer shoulder vent','Raked shoulder vent blade'];
const returnName='Outer shoulder vent return';
function parts(root,bearing){
  const port=root.getObjectByName('Primary docking port '+bearing+'°');
  assert.ok(port);
  const found=[];
  port.traverse(o=>{if(o.isMesh&&(names.includes(o.name)||o.name===returnName))found.push(o);});
  return found;
}
function triangleRecords(mesh){
  const {position}=mesh.geometry.attributes;
  const ids=mesh.geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  return Array.from({length:ids.length/3},(_,i)=>record(new Triangle(...[0,1,2].map(j=>
    new Vector3().fromBufferAttribute(position,ids[i*3+j]).applyMatrix4(mesh.matrixWorld)))));
}
function record(triangle){
  const points=[triangle.a,triangle.b,triangle.c];
  const key=points.map(p=>p.toArray().map(Math.fround).join(',')).sort().join('/');
  return {triangle,key,box:new Box3().setFromPoints(points)};
}
const ray=new Ray(),direction=new Vector3(),point=new Vector3();
const edges=t=>[[t.a,t.b],[t.b,t.c],[t.c,t.a]];
function segmentHits(a,b,triangle){
  const length=direction.subVectors(b,a).length();
  if(length<1e-9)return false;
  ray.set(a,direction.divideScalar(length));
  const hit=ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,point);
  return Boolean(hit&&point.distanceTo(a)<=length+1e-7);
}
function contacts(a,b){
  return a.reduce((count,x)=>count+b.filter(y=>x.box.intersectsBox(y.box)&&(
    edges(x.triangle).some(([p,q])=>segmentHits(p,q,y.triangle))||
    edges(y.triangle).some(([p,q])=>segmentHits(p,q,x.triangle)))).length,0);
}

test('all six outer shoulder vents preserve the original authored carrier and slat triangles',()=>{
  const raw=buildDocking(materials());raw.updateMatrixWorld(true);
  const source=parts(raw,0).filter(o=>names.includes(o.name));
  assert.equal(source.length,stock.length);
  for(const [i,mesh] of source.entries()){
    const part=stock[i],p=mesh.geometry.attributes.position;
    assert.equal(mesh.name,part.name);
    assert.equal(mesh.material.name,part.material);
    assert.equal(p.count,part.vertices.length);
    const expected=new Vector3();
    for(let j=0;j<p.count;j++){
      const q=new Vector3().fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld);
      assert.ok(q.distanceTo(expected.fromArray(part.vertices[j]))<1e-7);
    }
    assert.deepEqual(Array.from(mesh.geometry.index.array),part.triangles.flat());
  }
});

test('the twelve retained compact return triangles seat all thirty fitted slats on their own shoulders',t=>{
  const raw=buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true});
  const compact=assembledStation();raw.updateMatrixWorld(true);compact.updateMatrixWorld(true);
  const ring=compact.getObjectByName(RING);
  const batches={};
  for(const material of ['Titanium','Pale alloy','Recess']){
    const obj=ring.children.find(o=>o.isMesh&&o.name.endsWith('/ '+material));
    assert.ok(obj,material);
    batches[material]=new Map(triangleRecords(obj).map(r=>[r.key,r]));
  }
  function retained(mesh){
    const rows=triangleRecords(mesh).map(r=>batches[mesh.material.name].get(r.key));
    assert.ok(rows.every(Boolean),mesh.name+' is missing original compact triangles');
    return rows;
  }
  const reports=[];
  for(const bearing of [0,120,240]){
    const angle=bearing*Math.PI/180,out=new Vector3(Math.cos(angle),0,Math.sin(angle));
    const tangent=new Vector3(-out.z,0,out.x);
    const model=parts(raw,bearing);
    assert.equal(model.length,16);
    for(const sign of [-1,1]){
      const selected=model.filter(mesh=>{
        const p=new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,0).applyMatrix4(mesh.matrixWorld);
        return sign*p.dot(tangent)>0;
      });
      const [shoulder,bed]=names.slice(0,2).map(name=>retained(selected.find(o=>o.name===name)));
      const blades=selected.filter(o=>o.name===names[2]).map(retained);
      const flange=retained(selected.find(o=>o.name===returnName));
      assert.deepEqual([shoulder.length,bed.length,blades.length,flange.length],[6,2,5,2]);
      const base=contacts(shoulder,flange),support=contacts(bed,flange);
      const bladePairs=blades.map(p=>contacts(p,bed));
      assert.ok(base>0&&support>0&&bladePairs.every(n=>n>0),`Detached vent ${bearing}/${sign}`);
      const detached=flange.map(({triangle:r})=>record(new Triangle(...[r.a,r.b,r.c].map(p=>p.clone().addScaledVector(out,100)))));
      assert.equal(contacts(shoulder,detached),0,`Detached shoulder at ${bearing}/${sign}`);
      assert.equal(contacts(bed,detached),0,`Detached bed at ${bearing}/${sign}`);
      reports.push({bearing,sign,base,support,bladePairs,negative:0});
    }
  }
  assert.equal(reports.length,6);
  t.diagnostic(JSON.stringify(reports));
});


test('both compact shield links on each port remain mounted to the corresponding stock socket',()=>{
  const raw=buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true});
  raw.updateMatrixWorld(true);
  const compact=assembledStation();compact.updateMatrixWorld(true);
  const hull=compact.getObjectByName('Docking ring / Titanium');
  const retained=new Set(triangleRecords(hull).map(r=>r.key));
  for(const bearing of [0,120,240]){
    const mount=raw.getObjectByName('Primary docking port '+bearing+'°').getObjectByName('Primary port shoulder and stops');
    const links=mount.children.filter(o=>o.name==='Compact keyed shield link');
    const sockets=mount.children.filter(o=>o.name==='Shield tie socket');
    const center=mesh=>new Box3().setFromBufferAttribute(mesh.geometry.attributes.position).getCenter(new Vector3());
    assert.equal(links.length,2);
    for(const link of links){
      const p=center(link);
      const socket=sockets.find(o=>Math.sign(center(o).y)===Math.sign(p.y)&&Math.sign(center(o).z)===Math.sign(p.z));
      assert.ok(socket);
      const linkTriangles=triangleRecords(link),carrier=triangleRecords(socket);
      assert.equal(linkTriangles.length,12);
      assert.ok(linkTriangles.every(r=>retained.has(r.key)));
      const direct=contacts(linkTriangles,carrier);
      assert.ok(direct>0,'Detached compact shield link at '+[bearing,p.y,p.z]);
      const radial=new Vector3(Math.cos(bearing*Math.PI/180),0,Math.sin(bearing*Math.PI/180));
      const lifted=linkTriangles.map(({triangle:r})=>record(new Triangle(...[r.a,r.b,r.c].map(v=>v.clone().addScaledVector(radial,100)))));
      assert.equal(contacts(lifted,carrier),0);
    }
  }
});


test('each compact inner cheek fold reaches its own half shield',()=>{
  const raw=buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true});
  raw.updateMatrixWorld(true);
  const compact=assembledStation(),dark=compact.getObjectByName('Docking ring / Oxidized metal');
  compact.updateMatrixWorld(true);
  const retained=new Set(triangleRecords(dark).map(r=>r.key));
  for(const bearing of [0,120,240]){
    const mount=raw.getObjectByName('Primary docking port '+bearing+'°').getObjectByName('Primary port shoulder and stops');
    const folds=mount.children.filter(o=>o.name==='Compact inner cheek return');
    const shields=mount.children.filter(o=>o.name==='Shoulder half shield');
    const center=mesh=>new Box3().setFromBufferAttribute(mesh.geometry.attributes.position).getCenter(new Vector3());
    assert.equal(folds.length,4);
    for(const fold of folds){
      const p=center(fold),support=shields.find(o=>Math.sign(center(o).y)===Math.sign(p.y)&&Math.sign(center(o).z)===Math.sign(p.z));
      assert.ok(support);
      const faces=triangleRecords(fold),carrier=triangleRecords(support);
      assert.equal(faces.length,12);
      assert.ok(faces.every(row=>retained.has(row.key)));
      assert.ok(contacts(faces,carrier)>0);
      const radial=new Vector3(Math.cos(bearing*Math.PI/180),0,Math.sin(bearing*Math.PI/180));
      const lifted=faces.map(({triangle:r})=>record(new Triangle(...[r.a,r.b,r.c].map(v=>v.clone().addScaledVector(radial,100)))));
      assert.equal(contacts(lifted,carrier),0);
    }
  }
});
