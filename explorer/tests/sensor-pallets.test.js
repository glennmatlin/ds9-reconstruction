import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {materials} from '../src/station.js';
import {buildPylons} from '../src/pylons.js';
import {batch} from '../src/parts.js';

const mat=materials(),model=buildPylons(mat);
model.updateMatrixWorld(true);
const blade=model.getObjectByName('Upper docking pylon 1');
const parts=blade.children.filter(o=>/^Sensor pallet /.test(o.name));
const beds=parts.filter(o=>o.name.endsWith(' bed'));
const side=o=>Math.sign(o.geometry.attributes.position.getZ(0));
const xyz=(mesh,i)=>new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i);


test('every bevel and return shares a reverse edge with its neighbor or the blade',()=>{
  const skin=blade.getObjectByName('Tapered curved hull');
  const edges=new Map();
  const walls=parts.filter(o=>!/ (housing|disk)$/.test(o.name));
  assert.equal(walls.length,16);
  for(const o of [skin,...walls]){
    const ids=o.geometry.index.array;
    for(let i=0;i<ids.length;i+=3){
      const q=[0,1,2].map(j=>xyz(o,ids[i+j]));
      for(let j=0;j<3;j++){
        const a=q[j],b=q[(j+1)%3];
        if(Math.min(a.y,b.y)<230||Math.max(a.y,b.y)>454)continue;
        const key=a.toArray()+'/'+b.toArray();
        assert.ok(!edges.has(key),key);
        edges.set(key,b.toArray()+'/'+a.toArray());
      }
    }
  }
  assert.ok(edges.size>7000);
  for(const rev of edges.values())assert.ok(edges.has(rev),'unpaired '+rev);
  for(const axis of model.children)for(const half of axis.children){
    const assembled=half.children.filter(o=>o.name.startsWith('Sensor pallet '));
    assert.deepEqual(assembled.map(o=>o.geometry.uuid),parts.map(o=>o.geometry.uuid));
  }
});

test('every fitted housing seats in the recessed bed and clears the pressure rooms',t=>{
  assert.equal(beds.length,4);
  const ray=new Raycaster();
  let minSeat=Infinity,minDepth=Infinity,points=0;
  for(const item of parts.filter(o=>/ (housing|disk)$/.test(o.name))){
    const sign=side(item);
    const bed=beds.find(b=>side(b)===sign&&b.name.split(' ')[2]===item.name.split(' ')[2]);
    const columns=new Map();
    for(let i=0;i<item.geometry.attributes.position.count;i++){
      const {x,y,z}=xyz(item,i),key=[x,y].join(',');
      if(!columns.has(key))columns.set(key,[x,y,Infinity,-Infinity]);
      const c=columns.get(key);
      c[2]=Math.min(c[2],sign*z);
      c[3]=Math.max(c[3],sign*z);
    }
    for(const [x,y,back,face] of columns.values()){
      ray.set(new Vector3(x,y,sign*35),new Vector3(0,0,-sign));
      const contact=ray.intersectObject(bed,false)[0];
      assert.ok(contact,'unsupported '+[x,y]);
      const depth=sign*contact.point.z;
      minSeat=Math.min(minSeat,depth-back);
      minDepth=Math.min(minDepth,back);
      assert.ok(face>depth+.18);
      points++;
    }
  }
  assert.equal(points,432);
  assert.ok(minSeat>.08);
  assert.ok(minDepth>16.4);
  t.diagnostic('Minimum seat '+minSeat.toFixed(3)+' m. Smallest distance from blade center plane '+minDepth.toFixed(3)+' m.');
});

test('the recessed panels and raised edges remain exposed in the merged model',()=>{
  const assembly=batch(model.children[0]);
  assembly.updateMatrixWorld(true);
  const ray=new Raycaster();
  let checks=0;
  for(const lip of parts.filter(o=>o.name.endsWith(' rolled edge'))){
    const sign=side(lip),ids=lip.geometry.index.array;
    // The bevel quads are twisted. Sample each emitted triangle on its
    // own plane to avoid interpolating through the diagonal crease.
    for(let i=0;i<ids.length;i+=3)for(const [a,b] of [[.04,.48],[.46,.33],[.26,.63]]){
      const q=xyz(lip,ids[i]).multiplyScalar(a)
        .addScaledVector(xyz(lip,ids[i+1]),b).addScaledVector(xyz(lip,ids[i+2]),1-a-b);
      ray.set(new Vector3(q.x,q.y,32*sign),new Vector3(0,0,-sign));
      const hit=ray.intersectObject(assembly,true)[0];
      assert.equal(hit.object.material,mat.light);
      assert.ok(hit.point.distanceTo(q)<.001);
      checks++;
    }
  }
  assert.equal(checks,516);
  for(const [x,y] of [[545,283],[524,324],[483,370],[441,413]]){
    for(const z of [-1,1])for(const h of [-1,1]){
      ray.set(new Vector3(x,y*h,32*z),new Vector3(0,0,-z));
      const hits=ray.intersectObject(assembly,true);
      assert.equal(hits[0].object.material,mat.red);
      assert.equal(hits.filter(r=>r.distance<32&&r.object.material===mat.hull).length,0);
    }
  }
});
