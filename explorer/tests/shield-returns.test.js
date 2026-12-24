import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {shelfPosition} from '../src/docking-root-shelf.js';
import {materials} from '../src/station.js';

const radial=p=>Math.hypot(p.x,p.z);
test('All six rear pressure returns stay behind the exposed lips and seated after fitting the shelf',()=>{
  const root=buildDocking(materials());
  root.updateMatrixWorld(true);
  const shell=root.children.filter(m=>m.name.startsWith('Docking ring hull section '));
  for(const section of shell)section.traverse(m=>{
    if(!m.isMesh||!['Titanium','Pale alloy'].includes(m.material.name))return;
    const p=m.geometry.attributes.position,inv=m.matrixWorld.clone().invert();
    for(let i=0;i<p.count;i++){
      const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
      v.set(...shelfPosition(v.x,v.y,v.z)).applyMatrix4(inv);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    m.geometry.computeBoundingSphere();
  });
  const probe=new Raycaster();
  for(const bearing of [0,120,240]){
    const theta=bearing*Math.PI/180;
    const out=new Vector3(Math.cos(theta),0,Math.sin(theta));
    const side=new Vector3(-out.z,0,out.x);
    const port=root.getObjectByName('Primary docking port '+bearing+'°');
    const mount=port.getObjectByName('Primary port shoulder and stops');
    const plates=mount.children.filter(m=>m.name==='Shoulder pressure return');
    assert.equal(plates.length,2);
    for(const plate of plates){
      const p=plate.geometry.attributes.position,n=p.count/2;
      assert.equal(n,27);
      const at=i=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(plate.matrixWorld);
      let depth=Infinity,min=Infinity,max=-Infinity;
      for(let i=0;i<n;i++)for(let j=0;j<12;j++){
        const k=(i+1)%n;
        const rear=at(i).lerp(at(k),j/12);
        const front=at(i+n).lerp(at(k+n),j/12);
        const start=out.clone().multiplyScalar(750).addScaledVector(side,rear.dot(side));
        start.y=rear.y;
        probe.set(start,out.clone().negate());
        const [hit]=probe.intersectObjects(shell);
        assert.ok(hit);
        const lap=radial(hit.point)-radial(rear);
        min=Math.min(min,lap);
        max=Math.max(max,lap);
        depth=Math.min(depth,radial(front)-radial(rear));
      }
      console.log({bearing,side:Math.sign(at(0).dot(side)),depth,min,max});
      assert.ok(depth>.45&&min>.45&&max<4);
    }
  }
});
