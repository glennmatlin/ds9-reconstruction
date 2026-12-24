import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {shelfHeight,shelfPosition} from '../src/docking-root-shelf.js';
import {transit} from '../src/transit-plan.js';
import {compactDraws,compactTriangles} from './exterior-topology.js';

test('Only the dormant high shoulder stock moves, with all ports and all draw budgets preserved',()=>{
  const get=root=>{
    const parts=[];
    root.traverse(o=>{if(o.isMesh)parts.push(o);});
    return parts;
  };
  const a=get(assembledStation({finishDockingRootShelf:false})),b=get(assembledStation());
  assert.equal(a.length,compactDraws);assert.equal(b.length,compactDraws);
  assert.equal(b.reduce((s,o)=>s+o.geometry.index.count/3,0),compactTriangles);
  const counts={};
  for(const [i,old] of a.entries()){
    const revised=b[i],g=old.geometry,h=revised.geometry;
    assert.equal(old.name,revised.name);
    assert.deepEqual(g.index.array,h.index.array);
    assert.equal(old.material.name,revised.material.name);
    if(!['Docking ring / Titanium','Docking ring / Pale alloy'].includes(old.name)){
      for(const key of Object.keys(g.attributes))assert.deepEqual(g.attributes[key].array,h.attributes[key].array);
      continue;
    }
    const p=g.attributes.position,q=h.attributes.position,n=g.attributes.normal,m=h.attributes.normal;
    const times=[0,0,0];
    let count=0;
    const pinned=[0,0,0];
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const expected=shelfPosition(x,y,z).map(Math.fround);
      assert.deepEqual([q.getX(j),q.getY(j),q.getZ(j)],expected);
      if(y===q.getY(j)){
        assert.equal(n.getX(j),m.getX(j));
        assert.equal(n.getY(j),m.getY(j));
        assert.equal(n.getZ(j),m.getZ(j));
      }else{
        assert.ok(y>23.75);
        const retreat=Math.hypot(x,z)-Math.hypot(q.getX(j),q.getZ(j));
        const radius=Math.hypot(x,z);
        const wall=radius>=transit.hall.right&&radius<=transit.mouth;
        assert.ok(Math.abs(retreat-(wall?0:.2)*(y-q.getY(j)))<.0001);
        assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(m,j).length()-1)<1e-5);
        const axis=((Math.round(Math.atan2(z,x)*180/Math.PI/120)%3)+3)%3;
        if(wall){
          assert.equal(q.getX(j),x);assert.equal(q.getZ(j),z);
          pinned[axis]++;
        }
        times[axis]++;
        count++;
      }
    }
    assert.ok(times.every(n=>n>0));
    assert.deepEqual(pinned,old.name==='Docking ring / Titanium'?[2,2,2]:[0,0,0]);
    counts[old.name]={count,times};
    for(const key of Object.keys(g.attributes))if(key!=='normal'&&key!=='position')assert.deepEqual(g.attributes[key].array,h.attributes[key].array);
  }
  assert.equal(Object.keys(counts).length,2);
  console.log(counts);
});

test('The gate tops, the 6.35 degree ventilation sill and the lower pressure skirt are invariant',()=>{
  for(const angle of [0,2*Math.PI/3,4*Math.PI/3]){
    const point=(offset,y)=>[676*Math.cos(angle+offset*Math.PI/180),y,676*Math.sin(angle+offset*Math.PI/180)];
    for(const offset of [-4.4,0,4.4]){
      assert.equal(shelfHeight(...point(offset,23.7)),23.7);
      assert.ok(Math.abs(shelfHeight(...point(offset,32))-24.575)<1e-9);
      assert.equal(shelfHeight(...point(offset,-32)),-32);
    }
    for(const offset of [-6.35,6.35])assert.equal(shelfHeight(...point(offset,32)),32);
  }
});
