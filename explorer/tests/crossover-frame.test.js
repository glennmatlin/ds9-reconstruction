import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import layout from '../blender/src/exterior-crossover-frame.json' with {type:'json'};
import crossing from '../src/habitat-crossing115-profile.json' with {type:'json'};
import {assembledStation} from '../src/assembled-station.js';

const totals=root=>{
  const names=[];
  let triangles=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    names.push(mesh.name);
    triangles+=mesh.geometry.index.count/3;
  });
  return {names,triangles};
};

test('all frame pieces are closed castings and match the stock crossover envelope',()=>{
  for(const part of layout.parts){
    const edges=new Set();
    for(const face of part.triangles){
      for(const [i,a] of face.entries()){
        const b=face[(i+1)%3];
        const key=a+'/'+b;
        assert.ok(a!==b&&!edges.has(key));
        edges.add(key);
      }
    }
    for(const edge of edges)assert.ok(edges.has(edge.split('/').reverse().join('/')));
    for(const [x,y,z] of part.vertices){
      assert.ok(x>308&&x<466&&Math.abs(y)<40);
      assert.ok(z<35);
    }
  }
});

test('the four mounted frame pieces share the compact batches and preserve existing geometry',()=>{
  const control=assembledStation({finishCrossoverFrames:false}),candidate=assembledStation();
  const a=totals(control),b=totals(candidate);
  assert.deepEqual(a.names,b.names);
  assert.equal(b.triangles-a.triangles,3*layout.parts.reduce((n,p)=>n+p.triangles.length,0));
  assert.ok(b.triangles<500000&&b.names.length<180);
  for(let axis=1;axis<=3;axis++){
    for(const material of ['Titanium','Oxidized metal']){
      const key='Crossover '+axis+' / '+material;
      const base=control.getObjectByName(key).geometry,next=candidate.getObjectByName(key).geometry;
      // The underside Habitat cover is appended after grading in both builds.
      // The older frame castings sit between the stock prefix and that common tail.
      const tail=material==='Titanium'?crossing.triangles.length*3:0;
      const oldEnd=base.attributes.position.count-tail,newEnd=next.attributes.position.count-tail;
      for(const [tag,attr] of Object.entries(base.attributes)){
        const oldSize=oldEnd*attr.itemSize,newSize=newEnd*attr.itemSize;
        assert.deepEqual(next.attributes[tag].array.slice(0,oldSize),attr.array.slice(0,oldSize));
        assert.deepEqual(next.attributes[tag].array.slice(newSize),attr.array.slice(oldSize));
      }
      const oldIndexEnd=base.index.count-tail,newIndexEnd=next.index.count-tail;
      assert.deepEqual(next.index.array.slice(0,oldIndexEnd),base.index.array.slice(0,oldIndexEnd));
      assert.deepEqual(Array.from(next.index.array.slice(newIndexEnd),i=>i-newEnd),
        Array.from(base.index.array.slice(oldIndexEnd),i=>i-oldEnd));
      for(let i=oldEnd;i<newEnd;i++)assert.equal(next.attributes.crossoverCoord.getZ(i),0);
    }
  }
});

test('every added casting has a seat on the actual compact ventral surfaces',()=>{
  const root=assembledStation({finishCrossoverFrames:false});
  root.updateMatrixWorld(true);
  for(let axis=1;axis<=3;axis++){
    const hull=root.getObjectByName('Crossover '+axis+' / Titanium');
    const objects=['Titanium','Pale alloy','Oxidized metal'].map(tag=>root.getObjectByName('Crossover '+axis+' / '+tag));
    for(const part of layout.parts){
      let seen=0;
      for(let i=0;i<part.vertices.length;i+=8){
        const [x,y,z]=part.vertices[i];
        const lower=part.vertices[i+1][2];
        const position=hull.localToWorld(new Vector3(x,-100,-y));
        const ray=new Raycaster(position,new Vector3(0,1,0));
        const hit=ray.intersectObjects(objects,false)[0];
        assert.ok(hit,part.label);
        const local=hull.worldToLocal(hit.point.clone());
        // Compare the exact stock surface against the embedded cross-section.
        assert.ok(local.y>=lower-.004&&local.y<=z+.004,part.label+' '+x+' '+local.y+' '+z+' '+lower);
        seen++;
      }
      assert.ok(seen>=2);
    }
  }
});
