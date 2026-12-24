import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {strapMap,pitch} from '../src/habitat-strap-map.js';
import {exteriorRibMap,neutralU,lanes,reliefDepth,capPitch} from '../src/exterior-rib-map.js';
import {station} from '../src/station.js';

const tags=['Service band','Bronze'];
function signature(geometry){
  const digest=createHash('sha256');
  const bytes=array=>Buffer.from(array.buffer,array.byteOffset,array.byteLength);
  digest.update(bytes(geometry.index.array));
  for(const attribute of Object.values(geometry.attributes))digest.update(bytes(attribute.array));
  return digest.digest('hex');
}
function triangles(geometry){
  const points=new Float32Array(geometry.index.count*6);
  let k=0;
  for(const id of geometry.index.array)for(const name of ['position','normal']){
    const a=geometry.attributes[name];
    points[k++]=a.getX(id); points[k++]=a.getY(id); points[k++]=a.getZ(id);
  }
  return points;
}
function meshes(root){
  const result=[];
  root.traverse(mesh=>{if(mesh.isMesh)result.push(mesh);});
  return result;
}
function target(mesh){return tags.find(tag=>mesh.name===`Habitat ring / ${tag}`);}



test('the strap field is repeatable and neutral outside the strap',()=>{
  const {width,height,tone,heightField}=strapMap();
  assert.deepEqual(strapMap(),{width,height,tone,heightField});
  assert.equal(pitch,1.65);
  assert.deepEqual([width,height],[128,64]);
  for(let j=0;j<height;j++)for(let i=0;i<8;i++){
    assert.equal(tone[j*width+i],255);
    assert.equal(heightField[j*width+i],128);
  }
});

test('the exterior rib map retains the neutral lane',()=>{
  const {width,height,tone,heightField}=exteriorRibMap();
  for(let j=0;j<height;j++){
    assert.equal(tone[j*width+4],255);
    assert.equal(heightField[j*width+4],128);
  }
});


test('legacy browser rib diagnostic only alters the existing twelve wall and cap bands',t=>{
  const baseline=meshes(station({finishHabitatStraps:false}));
  const current=meshes(station({relocateHabitatBands:false}));
  assert.equal(current.length,baseline.length);
  assert.ok(current.length<180);
  const shown=current.reduce((total,mesh)=>total+mesh.geometry.index.count/3,0);
  assert.equal(shown,baseline.reduce((total,mesh)=>total+mesh.geometry.index.count/3,0));
  assert.ok(shown<500000);
  let affected=0;
  for(const [i,after] of current.entries()){
    const before=baseline[i],tag=target(after);
    assert.equal(after.name,before.name);
    assert.equal(after.material.name,before.material.name);
    if(!tag){
      assert.equal(signature(after.geometry),signature(before.geometry));
      continue;
    }
    const {position,uv}=after.geometry.attributes;
    assert.deepEqual(triangles(after.geometry),triangles(before.geometry));
    assert.equal(before.material.map,null);
    assert.equal(before.material.bumpMap,null);
    assert.equal(after.material.bumpScale,reliefDepth);
    assert.equal(after.material.color.getHex(),before.material.color.getHex());
    assert.equal(after.material.roughness,before.material.roughness);
    assert.equal(after.material.metalness,before.material.metalness);
    const selected={wall:0,cap:0,knee:0};
    for(let k=0;k<after.geometry.index.count;k+=3){
      const ids=after.geometry.index.array.slice(k,k+3);
      const course=Object.keys(lanes).find(name=>{
        const {start,end}=lanes[name];
        return ids.every(id=>uv.getX(id)>start/512&&uv.getX(id)<(end+1)/512);
      });
      if(course){
        selected[course]++;
        for(const id of ids){
          const x=position.getX(id),z=position.getZ(id),y=position.getY(id);
          const a=Math.atan2(-z,x)*180/Math.PI,distance=Math.abs(y);
          const offset=((a-25+15)%30+30)%30-15;
          assert.ok(Math.abs(offset)<=.801);
          if(course==='wall'){
            const rise=Math.sign(y)*(Math.min(distance,11)+Math.max(0,distance-11)*Math.hypot(1,12.5/10.95));
            assert.ok(distance<=13.2001);
            assert.ok(Math.abs(uv.getY(id)*pitch-rise)<2e-6);
          }else if(course==='cap'){
            assert.ok(Math.abs(distance-21.95)<.002);
            assert.ok(Math.abs(uv.getY(id)*capPitch-(277.06-Math.hypot(x,z)))<.002);
          }else assert.equal(uv.getY(id),0);
        }
      }else for(const id of ids){
        assert.ok(Math.abs(uv.getX(id)-neutralU)<1e-8);
        assert.equal(uv.getY(id),0);
      }
    }
    assert.deepEqual(selected,{wall:1704,cap:tag==='Bronze'?111:72,knee:432});
    affected++;
  }
  assert.equal(affected,2);
  t.diagnostic(`${shown} triangles, ${current.length} unchanged draws`);
});

test('the production export keeps its existing stock, with the finish applied later in Blender',()=>{
  const stock=meshes(station({fullDetail:true})).filter(target);
  assert.equal(stock.length,2);
  for(const mesh of stock){assert.equal(mesh.material.map,null);assert.equal(mesh.material.bumpMap,null);}
});
