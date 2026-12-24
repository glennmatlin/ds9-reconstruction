import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {primary} from '../src/primary-plan.js';
import {materials} from '../src/station.js';
import {deck,doorX} from '../src/ring-layout.js';
import {transit} from '../src/transit-plan.js';

const radius=primary.face,axis=deck+transit.axis;
const rim=buildDocking(materials());
rim.updateMatrixWorld(true,true);
function make(theta){
  const degrees=Math.round(theta*180/Math.PI);
  const root=rim.getObjectByName('Primary docking port '+degrees+'°');
  const gate=root.getObjectByName('Primary recessed oval docking collar');
  return {root,gate};
}


test('both return edges of each arch sit in the gate and the front surfaces remain exposed',()=>{
  for(const theta of [0,2*Math.PI/3,4*Math.PI/3]){
    const {root,gate}=make(theta);
    const outward=new Vector3(Math.cos(theta),0,Math.sin(theta));
    const plate=gate.getObjectByName('Closed 81.5 by 36.7 metre swing panel');
    const ray=new Raycaster();
    const crowns=gate.children.filter(part=>part.name==='Gate arch crown');
    assert.equal(crowns.length,2);
    const n=crowns[0].geometry.attributes.position.count/2;
    assert.ok(Number.isInteger(n)&&n>=15);
    assert.equal(crowns[1].geometry.attributes.position.count,2*n);
    let feet=0,faces=0,direct=0;
    for(const part of gate.children){
      if(!['Gate arch return','Gate arch crown'].includes(part.name))continue;
      const p=part.geometry.attributes.position;
      const v=i=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(part.matrixWorld);
      assert.equal(p.count%n,0);
      if(part.name==='Gate arch crown'){
        for(let i=0;i<n-1;i++){
          const target=v(i).lerp(v(i+1+n),.5);
          ray.set(target.addScaledVector(outward,9),outward.clone().negate());
          const first=ray.intersectObject(root)[0];
          assert.equal(first.object.name,part.name);
          faces++;
        }
        continue;
      }
      for(let i=0;i<p.count;i++){
        if(Math.hypot(v(i).x,v(i).z)>radius)continue;
        const verify=point=>{
          ray.set(point.addScaledVector(outward,10),outward.clone().negate());
          const hit=ray.intersectObject(plate)[0];
          assert.ok(hit&&hit.distance<10&&hit.distance>9.3,'An arch foot missed the panel');
        };
        verify(v(i));
        if(i%n<n-1)for(const s of [.25,.50,.75])verify(v(i).lerp(v(i+1),s));
        const next=i<n?i+n:i-n;
        assert.ok(next>=0&&next<p.count);
        const root=v(i),edge=v(next).sub(root),length=edge.length();
        ray.set(root,edge.normalize());ray.far=length;
        assert.ok(ray.intersectObject(plate)[0],'An arch return does not cross its panel');
        ray.far=Infinity;
        feet++;direct++;
      }
    }
    assert.equal(feet,4*n);assert.equal(direct,4*n);assert.equal(faces,2*(n-1));
  }
});

test('the small service ring is on the closed seal behind all 13.71 metres of clear bore',()=>{
  const {root}=make(0);
  const ray=new Raycaster(),back=new Vector3(-1,0,0);
  for(let i=0;i<24;i++){
    const angle=2*Math.PI*(i+.21)/24;
    const at=r=>{
      ray.set(new Vector3(730,axis+Math.sin(angle)*r,Math.cos(angle)*r),back);
      return ray.intersectObject(root)[0];
    };
    const trim=at(3.62);
    assert.equal(trim.object.name,'Seal face ring');
    assert.equal(trim.object.material.name,'Docking receiver / Ochre');
    assert.equal(trim.object.material.emissive.getHex(),0);
    assert.ok(trim.point.x>doorX+.27&&trim.point.x<transit.seal+.56);
    for(const r of [2.08,4.66,transit.inner-.12])assert.ok(at(r).point.x<transit.seal+.58);
    assert.ok(Math.abs(Math.hypot(at(transit.inner+.16).point.x,at(transit.inner+.16).point.z)-primary.receiverLip)<.003);
  }
});

test('only the inner receiver and raised shoulder plates change finish on the three ports',()=>{
  const base=buildDocking(materials({finishReceivers:false}));
  const changed=[];
  const rendered=[],stock=[];
  for(const [model,parts] of [[rim,rendered],[base,stock]]){
    model.traverse(obj=>{if(obj.isMesh)parts.push(obj);});
  }
  assert.equal(rendered.length,stock.length);
  for(let i=0;i<rendered.length;i++){
    const a=rendered[i],b=stock[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array);
    if(a.material.name===b.material.name)continue;
    changed.push(a.name);
    if(a.name==='Seal face ring'){
      assert.equal(b.material.name,'Service band');
      assert.deepEqual(a.material.color.toArray(),[.80,.52,.09]);
      assert.equal(a.material.metalness,.10);
    }else{
      assert.equal(a.name,'Raised shoulder escutcheon');
      assert.equal(b.material.name,'Titanium');
      assert.equal(a.material.name,'Oxidized metal');
    }
  }
  assert.equal(changed.filter(name=>name==='Seal face ring').length,3);
  assert.equal(changed.length,15);
});
