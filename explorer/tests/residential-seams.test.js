import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {materials} from '../src/station.js';
import {residentialSkin,skirtEdge} from '../src/residential-skin.js';
import {panes} from '../src/housing-plan.js';

test('the merged housing strips share each crease, window edge and angle seam in both directions',t=>{
  const ring=new Group();
  residentialSkin(ring,materials(),panes);
  assert.equal(ring.children.length,2);
  let total=0;
  for(const mesh of ring.children){
    const {index,attributes:{position,normal},groups}=mesh.geometry;
    let offset=0;
    for(const part of groups){
      assert.equal(part.start,offset);
      assert.equal(part.count%3,0);
      assert.ok(mesh.material[part.materialIndex]&&part.count>0);
      offset+=part.count;
    }
    assert.equal(offset,index.count);
    assert.ok(normal.array.every(Number.isFinite));
    // The two copies of the zero meridian have the same point with a
    // sine round-off at 360 degrees. Weld only for the adjacency audit.
    const weld=new Map(),edges=new Map(),limit=position.count;
    const ids=Array.from({length:limit},(_,i)=>{
      const p=new Vector3().fromBufferAttribute(position,i);
      const k=p.toArray().map(x=>Math.round(x*1e6)).join('/');
      if(!weld.has(k))weld.set(k,i);
      return weld.get(k);
    });
    for(let j=0;j<index.count;j+=3){
      for(let k=0;k<3;k++){
        const a=ids[index.getX(j+k)],b=ids[index.getX(j+(k+1)%3)];
        assert.notEqual(a,b);
        const key=Math.min(a,b)*limit+Math.max(a,b);
        const item=edges.get(key)??{count:0,order:0};
        item.count++;item.order+=a<b?1:-1;
        edges.set(key,item);
      }
    }
    for(const [key,{count,order}] of edges){
      if(count===2){assert.equal(order,0);continue;}
      const a=Math.floor(key/limit),b=key%limit;
      assert.equal(count,1);
      assert.equal(position.getY(a),position.getY(b));
      assert.ok(Math.abs(Math.abs(position.getY(a))-skirtEdge)<.00001);
    }
    total+=index.count/3;
  }
  assert.ok(total<45500,'Housing skin triangles '+total);
  t.diagnostic(total+' faces on both residential skins');
});
