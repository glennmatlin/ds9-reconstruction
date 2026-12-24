import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3,Raycaster} from 'three';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';

test('each omitted ventilation sill panel sits inside solid ring plating',t=>{
  const model=buildDocking(materials());
  model.updateMatrixWorld(true);
  const sample=new Vector3(),up=new Vector3(0,1,0),down=new Vector3(0,-1,0),ray=new Raycaster();
  const sections=model.children.filter(o=>o.name.startsWith('Docking ring hull section '));
  let omitted=0,exposed=0,minimum=Infinity;
  assert.equal(sections.length,12);
  for(const [i,section] of sections.entries()){
    const crown=section.getObjectByName('Dorsal ventilation');
    const geo=crown.getObjectByName('Ventilation sill').geometry,position=geo.attributes.position;
    const skin=section.children[0],n=3*crown.children.filter(o=>o.name.startsWith('Louvres ')).length;
    const read=id=>new Vector3().fromBufferAttribute(position,id);
    const starts=new Set();
    for(let j=0;j<geo.index.count;j+=3)starts.add(geo.index.getX(j));
    for(let j=0;j<n;j++){
      const [a,b,c,d]=[0,1,2,3].map(k=>read(2*j+k));
      // Each sweep strip has its own vertices and independent shading.
      const keep=starts.has(2*j);
      if(keep)exposed++;
      else omitted++;
      let open=0;
      function checkSample(){
        for(const axis of [up,down]){
          ray.set(sample,axis);
          const hit=ray.intersectObject(skin,false)[0];
          if(!hit)open++;
          else if(!keep)minimum=Math.min(minimum,hit.distance);
        }
      }
      for(const s of [.00001,.33,.67,.99999])for(const r of [.00001,.25,.50,.75,.99999]){
        sample.lerpVectors(a,c,s).lerp(b.clone().lerp(d,s),r);
        checkSample();
      }
      // The tapered shoulder is not planar. Test the actual a-d diagonal
      // used by the sweep as well as the smooth interpolation above.
      for(const s of [.00001,.33,.65,.67,.80,.99999])for(const r of [.00001,.25,.50,.70,.75,.80,.99999]){
        if(r>=s)sample.copy(a).multiplyScalar(1-r).addScaledVector(b,r-s).addScaledVector(d,s);
        else sample.copy(a).multiplyScalar(1-s).addScaledVector(d,r).addScaledVector(c,s-r);
        checkSample();
      }
      assert.equal(open>0,keep,'unexpected sill coverage '+[i,j]);
    }
  }
  assert.equal(exposed,15);
  assert.equal(omitted,219);
  assert.ok(minimum>.85);
  t.diagnostic('Retained '+exposed+' returns. Minimum sampled cover '+minimum.toFixed(3)+' m.');
});
