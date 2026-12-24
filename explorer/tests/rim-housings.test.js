import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';

test('all twelve rim sections carry the fitted housings with four recessed grilles apiece',()=>{
  const ring=buildDocking(materials());
  ring.updateMatrixWorld(true);
  const sections=ring.children.filter(group=>/^Docking ring hull section \d+$/.test(group.name));
  assert.equal(sections.length,12);
  const counts=[4,5,5,4];
  const ray=new Raycaster(),origin=new Vector3(),direction=new Vector3(),vertex=new Vector3();
  for(let section=0;section<12;section++){
    const label='Docking ring hull section '+(section+1);
    const shell=sections.find(group=>group.name===label);
    assert.ok(shell,label+' missing');
    const housings=shell.children.filter(group=>/^Rim housing \d+$/.test(group.name));
    const count=counts[section%counts.length];
    assert.deepEqual(housings.map(group=>group.name),
      Array.from({length:count},(_,i)=>'Rim housing '+(i+1)),label);
    for(const housing of housings){
      const id=label+' / '+housing.name,width=housing.userData.faceWidth;
      assert.ok(Number.isFinite(width)&&width>0,id+' missing face width');
      const center=housing.getWorldPosition(vertex);
      assert.ok(Math.abs(Math.hypot(center.x,center.z)-723.86)<.01,id+' front radius');
      assert.ok(Math.abs(center.y-.80)<.01,id+' front height');
      origin.set(center.x,0,center.z).normalize();
      direction.set(1,0,0).transformDirection(housing.matrixWorld);
      assert.ok(direction.dot(origin)>.99999,id+' outward axis');
      direction.negate();
      function depth(fraction){
        origin.set(5,0,fraction*width).applyMatrix4(housing.matrixWorld);
        ray.set(origin,direction);
        ray.far=7;
        const [hit]=ray.intersectObject(housing,true);
        assert.ok(hit,id+' missing surface at '+fraction+' of face width');
        return -housing.worldToLocal(hit.point).x;
      }
      for(const fraction of [-.375,-.125,.125,.375]){
        const recess=depth(fraction);
        assert.ok(recess>=.35&&recess<=1.2,id+' grille depth '+recess+' m at '+fraction);
      }
      for(const fraction of [-.25,0,.25]){
        const mullion=depth(fraction);
        assert.ok(Math.abs(mullion)<.015,id+' face depth '+mullion+' m at '+fraction);
      }
      let radius=0;
      housing.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const positions=mesh.geometry.attributes.position;
        for(let i=0;i<positions.count;i++){
          vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
          radius=Math.max(radius,Math.hypot(vertex.x,vertex.z));
        }
      });
      assert.ok(radius<=725.912,id+' exceeds the radial envelope at '+radius+' m');
    }
  }
});
