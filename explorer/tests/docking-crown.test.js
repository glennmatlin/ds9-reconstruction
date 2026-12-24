import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';

function inventory(fitCrown){
  const ring=buildDocking(materials(),{fitCrown});
  ring.updateMatrixWorld(true);
  const meshes=[];
  ring.traverse(o=>{if(o.isMesh)meshes.push(o);});
  return meshes;
}

test('twelve lowered vent crowns preserve the pressure spine, port seats and machinery',()=>{
  const old=inventory(false),next=inventory(true);
  assert.equal(old.length,next.length);
  const peak=Array(12).fill(-Infinity),p=new Vector3(),q=new Vector3();
  let moved=0;
  for(const [i,ob] of old.entries()){
    const changed=next[i];
    assert.equal(ob.name,changed.name);
    const before=ob.geometry,after=changed.geometry;
    assert.deepEqual(before.index?.array,after.index?.array);
    const a=before.attributes.position,b=after.attributes.position;
    assert.equal(a.count,b.count);
    const allowed=ob.parent.name==='Dorsal ventilation'||
      ob.parent.name.startsWith('Docking ring hull section ');
    if(!allowed)assert.deepEqual(a.array,b.array,ob.name);
    for(let j=0;j<a.count;j++){
      p.fromBufferAttribute(a,j).applyMatrix4(ob.matrixWorld);
      q.fromBufferAttribute(b,j).applyMatrix4(changed.matrixWorld);
      assert.equal(p.x,q.x);
      assert.equal(p.z,q.z);
      const angle=(Math.atan2(p.z,p.x)*180/Math.PI+360)%360;
      const sector=Math.floor(angle/30),radius=Math.hypot(p.x,p.z);
      if(Math.abs(angle-sector*30-15)<1 && radius>=640&&radius<=675)
        peak[sector]=Math.max(peak[sector],q.y);
      if(q.y===p.y)continue;
      if(p.y-q.y>1e-5)moved++;
      assert.ok(q.y>23.4&&q.y<p.y&&p.y-q.y<=5.318);
      // The straight chord between crest controls extends slightly into the taper.
      if(Math.abs(angle-Math.round(angle/30)*30)<=2.3||
        Math.abs(angle-Math.round(angle/120)*120)<=8)assert.ok(p.y-q.y<.075);
      assert.ok(radius>638&&radius<671);
    }
  }
  assert.equal(moved,18195);
  for(const y of peak)assert.ok(Math.abs(y-28.8)<.001);
});
