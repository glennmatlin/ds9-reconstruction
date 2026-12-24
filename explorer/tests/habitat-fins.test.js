import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {finAngles,finHeight,noseRadius} from '../src/habitat-fins.js';
import {buildHabitat} from '../src/habitat.js';
import {materials} from '../src/station.js';
import {batch,rad} from '../src/parts.js';
import {panes} from '../src/housing-plan.js';

const housing=buildHabitat(materials(),panes);
housing.updateMatrixWorld(true);
const yAxis=new Vector3(0,1,0);
const local=(a,...xyz)=>new Vector3(...xyz).applyAxisAngle(yAxis,-a*rad);
const fins=finAngles.map(a=>housing.getObjectByName('Vane '+a));


test('three middle noses and six castings land on intact Habitat shoulders',t=>{
  assert.equal(fins.length,3);
  const ring=housing.children.filter(m=>!fins.includes(m));
  let landings=0;
  for(const [i,a] of finAngles.entries()){
    const box=new Box3().setFromObject(fins[i],true);
    assert.ok(Math.abs(box.max.y-box.min.y-finHeight)<.002);
    assert.equal(finHeight,192.02);
    for(const sign of [-1,1]){
      for(const r of [248,258,273])for(const z of [-5.4,.29,5.4]){
        const ray=new Raycaster(local(a,r,24*sign,z),local(a,0,-sign,0),0,8);
        const skin=ray.intersectObjects(ring,true)[0];
        assert.ok(skin&&Math.abs(skin.point.y)>19,'Roof seat '+[a,sign,r,z]);
        const foot=ray.intersectObject(fins[i],true).find(o=>
          o.object.name==='Tapered fin casing'&&Math.abs(o.point.y-18.72*sign)<.001);
        assert.ok(foot&&foot.distance>skin.distance+2.8,'Unseated foot '+[a,sign,r,z]);
        landings++;
      }
      for(const z of [-4.43,.01,4.43]){
        const ray=new Raycaster(local(a,315,sign*.55,z),local(a,-1,0,0),0,29);
        const skin=ray.intersectObjects(ring,true)[0],hits=ray.intersectObject(fins[i],true);
        assert.ok(Math.abs(315-hits[0].distance-noseRadius)<.02);
        assert.ok(skin&&hits.at(-1).distance>skin.distance+.15,'Nose seat '+[a,z]);
        landings++;
      }
    }
  }
  t.diagnostic(landings+' seat samples against the original Habitat shell.');
});

test('the raised rim surrounds a recessed panel and all 174 ridges survive batching',t=>{
  let strips=0;
  for(const [i,a] of finAngles.entries()){
    const fin=fins[i];
    const joined=batch(fin);
    joined.rotation.copy(fin.rotation);
    joined.updateMatrixWorld(true);
    for(const sign of [1,-1]){
      for(const side of [1,-1]){
        const face=(r,y)=>new Raycaster(local(a,r,y*sign,15*side),local(a,0,0,-side)).intersectObject(fin,true);
        const center=face(279,69.881),border=face(276.6,71);
        assert.equal(center[0].object.name,'Recessed red panel');
        assert.equal(border[0].object.name,'Inset border');
        assert.ok(center[0].distance>border[0].distance+.31);
        assert.ok(center[1].distance-center[0].distance<.15);
        assert.equal(face(279,45.8)[0].object.name,'Cheek reveal');
      }
      for(const [lo,hi,count] of [[27.48,37.45,8],[54.73,80.75,21]]){
        for(let k=0;k<count;k++){
          const scan=t=>{
            const y=lo+(hi-lo)*(k+t)/count;
            const ray=new Raycaster(local(a,330,y*sign,.2),local(a,-1,0,0));
            const hit=ray.intersectObject(fin,true)[0];
            const merged=ray.intersectObject(joined,true)[0];
            assert.equal(hit.object.material,merged.object.material);
            assert.ok(Math.abs(hit.distance-merged.distance)<.001);
            return hit;
          };
          const ridge=scan(.47),joint=scan(.012);
          assert.equal(ridge.object.name,'Outboard fin ridges');
          assert.equal(joint.object.name,'Fin folds');
          assert.ok(joint.distance>ridge.distance+.65);
          strips++;
        }
      }
    }
  }
  assert.equal(strips,174);
  t.diagnostic(strips+' relief crests and adjacent folds on the assembled pairs.');
});
