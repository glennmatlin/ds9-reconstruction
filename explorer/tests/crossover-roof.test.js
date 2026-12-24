import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildBridges} from '../src/bridges.js';
import {materials} from '../src/station.js';
import {assembledStation as station} from '../src/assembled-station.js';
import layout from '../blender/src/exterior-crossover-roof.json' with {type:'json'};

function extent(mesh){
  mesh.updateMatrix();
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix);
}

test('all arms have five mounted covers and centered paired slats',()=>{
  const root=buildBridges(materials(),{exteriorRoof:true});
  for(const arm of root.children.filter(g=>g.name.startsWith('Crossover '))){
    const panels=arm.children.filter(obj=>obj.name.startsWith('Crossover access plate'));
    const ribs=arm.children.filter(obj=>obj.name.startsWith('Crossover service strip rib'));
    assert.equal(panels.length,5);
    assert.equal(ribs.length,46);
    for(const panel of panels){
      const index=Number(panel.name.split(' ').at(-1))-1;
      const p=layout.panels[index],bounds=extent(panel);
      assert.ok(Math.abs(bounds.min.y-layout.panel_bottom)<1e-5);
      assert.ok(Math.abs(bounds.max.y-layout.panel_top)<1e-5);
      assert.ok(bounds.min.y<19.8&&bounds.max.y>19.8);
      assert.ok(Math.abs(bounds.getSize(new Vector3()).x-p.length)<1e-5);
      assert.ok(Math.abs(bounds.getSize(new Vector3()).z-p.width)<1e-5);
      assert.ok(bounds.min.z< -5&&bounds.max.z>5);
      const onPanel=ribs.map(extent).filter(r=>bounds.containsPoint(new Vector3(
        r.getCenter(new Vector3()).x,bounds.max.y,r.getCenter(new Vector3()).z)));
      assert.equal(onPanel.length,p.count);
      const intervals=onPanel.map(r=>[r.min.x,r.max.x]).sort((a,b)=>a[0]-b[0]);
      const expected=Array.from({length:18},(_,i)=>p.center+(i-8.5)*1.29);
      for(const x of expected)assert.ok(intervals.some(([a,b])=>x-.39>=a-1e-5&&x+.39<=b+1e-5));
      const probe=new Raycaster(),inward=new Vector3(0,-1,0);
      for(const r of onPanel){
        assert.ok(Math.abs(r.getCenter(new Vector3()).z)<1e-6);
        assert.ok(r.min.y<bounds.max.y&&r.max.y>bounds.max.y);
        assert.ok(r.min.x>bounds.min.x+layout.panel_taper&&r.max.x<bounds.max.x-layout.panel_taper);
        assert.ok(r.min.z>bounds.min.z+layout.panel_taper&&r.max.z<bounds.max.z-layout.panel_taper);
        // Every slat bottom lies inside the verified solid roof panel. Its
        // compact lower face can be discarded while the mounted walls remain.
        panel.updateWorldMatrix(true,false);
        for(const x of [r.min.x,r.max.x])for(const z of [r.min.z,r.max.z]){
          const local=new Vector3(x,50,z).applyMatrix4(arm.matrixWorld);
          probe.set(local,inward);
          const hit=probe.intersectObject(panel,false)[0];
          assert.ok(hit&&Math.abs(hit.point.y-layout.panel_top)<1e-5);
        }
      }
    }
  }
});

function census(root){
  let draws=0,triangles=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    draws++;
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
  });
  return {draws,triangles};
}

test('the graded compact roof preserves the station draw budget and the full-detail source',()=>{
  const before=census(station({finishCrossoverRoof:false}));
  const after=census(station());
  assert.equal(after.draws,before.draws);
  assert.equal(after.triangles,before.triangles+6-3*13*2);
  assert.ok(after.draws<=179&&after.triangles<=500000);
  const original=buildBridges(materials());
  assert.equal(original.getObjectByName('Crossover access plate 1'),undefined);
  for(const g of original.children.filter(g=>g.name.startsWith('Crossover ')))assert.ok(
    g.children.some(o=>o.geometry?.type==='BoxGeometry'&&o.scale.x===4.6&&o.scale.z===6));
});
