import assert from 'node:assert/strict';
import test from 'node:test';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import {batch} from '../src/parts.js';
import {addPylonRackBraces} from '../src/pylon-rack-braces.js';

function counts(pylons){
  const output={draws:0,triangles:0};
  for(const axis of pylons.children){
    batch(axis).traverse(obj=>{
      if(!obj.isMesh)return;
      output.draws++;
      output.triangles+=obj.geometry.index.count/3;
    });
  }
  return output;
}

test('the six lower fitted braces add sixty triangles and use the existing alloy batch',()=>{
  const mat=materials();
  const stock=buildPylons(mat,{pocketDetail:'preview',fitRootCladding:true});
  const before=counts(stock);
  assert.equal(addPylonRackBraces(stock,mat),6);
  const after=counts(stock);
  assert.deepEqual(after,{draws:before.draws,triangles:before.triangles+60});
  for(const axis of stock.children){
    for(const blade of axis.children){
      const webs=blade.children.filter(x=>x.name==='Diagonal lower rack web');
      assert.equal(webs.length,blade.name.startsWith('Lower')?2:0);
      for(const web of webs)assert.equal(web.material,mat.light);
    }
  }
});
