import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {hatch,runabout,sill} from '../src/runabout.js';

function engines() {
  const {body}=runabout(finishes(),()=>{});
  body.updateMatrixWorld(true);
  return body.getObjectByName('Danube-class warp nacelles');
}

test('collectors face the bow and the paired nacelle casings reach the stern',()=>{
  const wing=engines();
  assert.equal(wing.userData.nacelleLayout,'bow-collectors-v1');
  const lens=wing.children.find(o=>o.material.name==='Runabout collector glow');
  const collectors=new Box3().setFromObject(lens,true);
  assert.ok(collectors.min.z>hatch && collectors.min.z<-2.25 && collectors.max.z<-1.5);
  assert.ok(collectors.min.x < -6.7 && collectors.max.x > 6.7);
  const bounds=new Box3().setFromObject(wing,true);
  assert.ok(bounds.max.z>11.44 && bounds.max.z<11.47);
  assert.ok(Math.abs(bounds.min.z-collectors.min.z)<1e-5);
  for(const mesh of wing.children){
    const {normal}=mesh.geometry.attributes;
    const n=new Vector3();
    for(let i=0;i<normal.count;i++)assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5);
  }
});

test('both arches have two recessed bronze cells with a raised diagonal divider',()=>{
  const wing=engines();
  for(const side of [-1,1]){
    const face=(x,y)=>{
      const origin=new Vector3(x*side,y-sill,hatch);
      const [hit]=new Raycaster(origin,new Vector3(0,0,1),0,8).intersectObject(wing,true);
      assert.ok(hit);
      return hit;
    };
    const top=face(3.92,2.58),bottom=face(4.64,1.69),bar=face(4.18,2.04);
    for(const aperture of [top,bottom]){
      assert.equal(aperture.object.material.name,'Aged bronze');
      assert.ok(aperture.face.normal.z<0);
    }
    assert.equal(bar.object.material.name,'Runabout ivory composite');
    // The first and last contacts lie on separate facets of a swept arch.
    for(const y of [1.57,2.52]) {
      const cell=face(4.18,y);
      assert.equal(cell.object.material.name,'Aged bronze');
      const inset=cell.distance-bar.distance;
      assert.ok(inset>0.020&&inset<0.040);
    }
  }
});
