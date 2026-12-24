import {compactDraws} from './exterior-topology.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,ShaderLib,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import {collectPointedCarriers,pointedBounds,pointedSpan,pointedWidth} from '../src/pylon-pointed-finish.js';

function meshes(model){
  const result=[];
  model.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}
const count=objects=>objects.reduce((n,mesh)=>n+mesh.geometry.index.count/3,0);
function signature(geometry,ids){
  const {position,normal}=geometry.attributes;
  return ids.map(i=>[position.getX(i),position.getY(i),position.getZ(i),
    normal.getX(i),normal.getY(i),normal.getZ(i)].join(',')).join('/');
}
function exact(old,next,tagged=false){
  assert.equal(old.name,next.name);
  assert.equal(old.material.name,next.material.name);
  assert.deepEqual(old.matrixWorld.elements,next.matrixWorld.elements);
  assert.equal(old.castShadow,next.castShadow);
  assert.equal(old.receiveShadow,next.receiveShadow);
  const a=old.geometry,b=next.geometry;
  assert.equal(a.index.count,b.index.count);
  if(!tagged){
    assert.deepEqual(a.index.array,b.index.array);
    assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes));
    for(const [name,attr] of Object.entries(a.attributes))assert.deepEqual(attr.array,b.attributes[name].array);
  }else{
    for(const [name,attr] of Object.entries(a.attributes)){
      const other=b.attributes[name];assert.ok(other);
      for(let i=0;i<a.index.count;i++){
        const u=a.index.getX(i),v=b.index.getX(i);
        assert.deepEqual(attr.array.subarray(u*attr.itemSize,(u+1)*attr.itemSize),
          other.array.subarray(v*other.itemSize,(v+1)*other.itemSize));
      }
    }
  }
}
function rayAt(axis,h,u,side){
  const local=new Vector3(350,h,side*u*pointedWidth(Math.abs(h)));
  const ray=new Raycaster(axis.localToWorld(local),new Vector3(1,0,0).transformDirection(axis.matrixWorld));
  return ray.intersectObject(axis,true)[0];
}
function taggedHit(hit){
  const tags=hit.object.geometry.attributes.pointedCoverTag;
  return tags&&[hit.face.a,hit.face.b,hit.face.c].every(i=>tags.getX(i)===1);
}
test('pointed finish tags only exact current inboard families and preserves every stock triangle',()=>{
  const stock=assembledStation({finishPylonPointed:false}),candidate=assembledStation();
  stock.updateWorldMatrix(true,true);candidate.updateWorldMatrix(true,true);
  const old=meshes(stock),next=meshes(candidate);
  assert.equal(old.length,compactDraws);
  assert.equal(next.length,compactDraws);
  assert.equal(count(old),count(next));
  assert.ok(count(next)<500000);
  const source=buildPylons(materials(),{pocketDetail:'preview'});
  const expected=collectPointedCarriers(source);
  const painted=next.filter(o=>o.geometry.attributes.pointedCoverTag);
  assert.equal(painted.length,6);
  for(const [i,obj] of next.entries())exact(old[i],obj,Boolean(obj.geometry.attributes.pointedCoverTag));
  let copies=0,total=0;
  const summaries={};
  for(const mesh of painted){
    const original=stock.getObjectByName(mesh.name);
    const g=mesh.geometry,k=g.attributes.pointedCoverTag,ids=g.index.array;
    const remaining=new Map(expected.get(mesh.parent.name).get(mesh.material.name));
    let top=0,bottom=0;
    copies+=k.count-original.geometry.attributes.position.count;
    assert.equal(k.normalized,false);
    assert.ok(k.array instanceof Uint8Array&&k.array.every(n=>n===0||n===1));
    assert.equal(next.filter(o=>o.material===mesh.material).length,3);
    assert.ok(mesh.material.color.equals(original.material.color));
    assert.equal(mesh.material.roughness,original.material.roughness);
    assert.equal(mesh.material.metalness,original.material.metalness);
    assert.equal(mesh.material.side,original.material.side);
    for(let i=0;i<ids.length;i+=3){
      const tri=[ids[i],ids[i+1],ids[i+2]],tags=tri.map(id=>k.getX(id));
      assert.ok(tags.every(tag=>tag===tags[0]));
      const sig=signature(g,tri),expectedCount=remaining.get(sig)??0;
      if(tags[0]){
        assert.ok(expectedCount,'Tag escaped named receiver');
        if(expectedCount===1)remaining.delete(sig);else remaining.set(sig,expectedCount-1);
        if(g.attributes.position.getY(tri[0])>0)top++;else bottom++;
      }else assert.equal(expectedCount,0,'Missing selected carrier tag');
    }
    assert.equal(remaining.size,0);
    assert.deepEqual([top,bottom],mesh.material.name==='Titanium'?[237,164]:[94,64]);
    total+=top+bottom;
    summaries[mesh.name]={top,bottom};
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/flat varying float pointedTag/);
    assert.match(shader.fragmentShader,/pointedTag\*smoothstep\(0.0,0.16,pointedEdge\)/);
    assert.match(shader.fragmentShader,/0.18\*pointedTag\*smoothstep/);
    assert.ok(shader.uniforms.pointedMetal.value);
  }
  let hits=0,controls=0;
  for(const number of [1,2,3]){
    const axis=candidate.getObjectByName('Docking pylon axis '+number);
    for(const [sign,range] of [[1,pointedBounds.upper],[-1,pointedBounds.lower]]){
      for(const side of [-1,1]){
        for(let h=range.lo+1;h<range.hi;h+=2){
          for(let u=pointedSpan[0]+.008;u<pointedSpan[1];u+=.024){
            const a=(u-pointedSpan[0])/(pointedSpan[1]-pointedSpan[0]);
            if(h<range.lo+range.start*a+.2||h>range.hi-range.stop*a-.2)continue;
            const hit=rayAt(axis,sign*h,u,side);
            assert.ok(hit&&taggedHit(hit),JSON.stringify({number,sign,side,h,u,mesh:hit?.object.name}));
            hits++;
          }
          // The central groove/guide and outer web/side rail lie outside the
          // new shader domain. Their actual near surfaces must not be tagged.
          for(const u of [.06,.12,.82,.95]){
            const hit=rayAt(axis,sign*h,u,side);
            assert.ok(hit);
            controls++;
            if(taggedHit(hit)){
              // A tagged face can span beyond the narrow field, but the
              // fragment mask's lateral distance is then strictly negative.
              assert.ok(u<pointedSpan[0]||u>pointedSpan[1]);
            }
          }
        }
      }
    }
  }
  assert.equal(total,1677);
  console.log({draws:next.length,triangles:count(next),taggedFaces:total,copies,hits,controls,summaries});
});

test('full film export never receives the compact pointed cover finish',()=>{
  const opts={fullDetail:true,fitCoreCastings:false,finishReceivers:false};
  const old=assembledStation({...opts,finishPylonPointed:false});
  const next=assembledStation({...opts,finishPylonPointed:true});
  old.updateWorldMatrix(true,true);next.updateWorldMatrix(true,true);
  const a=meshes(old),b=meshes(next);
  assert.equal(a.length,b.length);
  for(const [i,mesh] of b.entries()){
    exact(a[i],mesh);
    assert.equal(mesh.geometry.attributes.pointedCoverTag,undefined);
    assert.equal(mesh.material.userData.pointedCoverFinish,undefined);
  }
});
