import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferGeometry,Float32BufferAttribute,Raycaster,Vector3} from 'three';
import {batch,compact} from '../src/parts.js';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import pattern from '../blender/src/s1-pylon-lids.json' with {type:'json'};

const legacyMaterial = materials(), browserMaterial = materials();
const legacy = buildPylons(legacyMaterial);
const preview = buildPylons(browserMaterial, {pocketDetail: 'preview'});
const detail = buildPylons(browserMaterial, {pocketDetail: 'detail'});
for (const model of [preview,detail]) model.updateMatrixWorld(true);
const plateName = 'Stepped pylon root plates';
const finishName = 'Pylon / engraved access covers';
const plating = half => half.children.filter(mesh => mesh.name === plateName);
const finish = plating(preview.children[0].children[0]).find(mesh => mesh.material.name===finishName).material;

const near = (a,b,tolerance=1e-6) => assert.ok(Math.abs(a-b)<tolerance, [a,b].join(' != '));

test('both browser modes retain the original faces and the two base finishes on all six blades', () => {
  for (const mode of [preview,detail]) {
    for (const axis of mode.children) for (const [side,half] of axis.children.entries()) {
      const stock = plating(legacy.children[0].children[side]);
      const next = plating(half);
      assert.equal(next.length, stock.length);
      for (const [i,mesh] of next.entries()) {
        const source = stock[i], original = source.material;
        const {position,uv,color} = mesh.geometry.attributes;
        assert.deepEqual(position.array, source.geometry.attributes.position.array);
        assert.equal(mesh.geometry.index, source.geometry.index);
        if (![legacyMaterial.hull,legacyMaterial.light].includes(original)) {
          assert.equal(mesh.material.name,original.name);
          assert.equal(uv,undefined);
          continue;
        }
        assert.equal(mesh.material.name,finishName);
        assert.equal(mesh.material.vertexColors,true);
        assert.equal(mesh.material.roughness,original.roughness);
        assert.equal(mesh.material.metalness,original.metalness);
        const sign = side===0 ? 1 : -1;
        for (let j=0;j<position.count;j++) {
          near(color.getX(j),original.color.r);
          near(color.getY(j),original.color.g);
          near(color.getZ(j),original.color.b);
          near(uv.getX(j),.5 + sign*position.getZ(j)/128);
          near(uv.getY(j),.5 + sign*position.getY(j)/208);
        }
      }
    }
  }
  assert.ok(plating(legacy.children[0].children[0]).every(mesh=>mesh.material.name!==finishName));
});

function sample(lateral,height) {
  const {data,width,height:rows}=finish.map.image;
  const x=(.5+lateral/128)*width-.5,y=(.5+height/208)*rows-.5;
  const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
  const tone=(a,b)=>data[4*(b*width+a)]/255;
  return (1-fy)*((1-fx)*tone(i,j)+fx*tone(i+1,j)) +
    fy*((1-fx)*tone(i,j+1)+fx*tone(i+1,j+1));
}

test('each modeled border and internal branch is present in metric sheet coordinates', () => {
  let checked=0;
  for (const [key,panels] of Object.entries(pattern)) {
    const sign = key.endsWith('Port') ? 1 : -1;
    const half = key.startsWith('upper') ? 1 : -1;
    for (const {border,joints} of panels) {
      for (const path of [[...border,border[0]],...joints]) {
        for (let k=1;k<path.length;k++) {
          const a=path[k-1],b=path[k];
          for (const t of [0,.13,.37,.71,1]) {
            const x=(a[0]+(b[0]-a[0])*t)*sign,y=(a[1]+(b[1]-a[1])*t)*half;
            assert.ok(sample(x,y)<.50, 'Missing seam at '+[key,x,y]);
            checked++;
          }
        }
      }
    }
  }
  assert.ok(checked>=250);
  assert.ok(sample(38.8,46.1)<.3 && sample(38.8,-46.1)>.95);
  assert.ok(sample(31.65,-55.9)<.3 && sample(-31.65,-55.9)>.95);
  assert.ok(sample(35,47.1)>.95);
});

test('all traced points remain on the visible plate face even across the two bevel materials', () => {
  const ray = new Raycaster(), direction = new Vector3(), origin = new Vector3();
  for (const model of [preview,detail]) for (const axis of model.children) {
    direction.set(-1,0,0).transformDirection(axis.matrixWorld);
    for (const [key,panels] of Object.entries(pattern)) {
      const sign = key.endsWith('Port') ? 1 : -1;
      const half = key.startsWith('upper') ? 1 : -1;
      const blade = axis.children[half>0 ? 0 : 1];
      for (const {border,joints} of panels) {
        for (const path of [[...border,border[0]],...joints]) {
          for (let k=1;k<path.length;k++) for (const t of [0,.37,1]) {
            const a=path[k-1],b=path[k];
            const u=sign*(a[0]+(b[0]-a[0])*t),v=half*(a[1]+(b[1]-a[1])*t);
            origin.set(740,v,u).applyMatrix4(axis.matrixWorld);
            ray.set(origin,direction);
            const hit=ray.intersectObjects(blade.children,false)[0];
            assert.ok(hit, 'Missing cover at '+[key,u,v]);
            assert.equal(hit.object.material.name,finishName);
            near(hit.uv.x,.5+u/128);
            near(hit.uv.y,.5+v/208);
            assert.ok(sample((hit.uv.x-.5)*128,(hit.uv.y-.5)*208)<.5);
          }
        }
      }
    }
  }
});

test('the batched axis keeps texture coordinates and original finish colors through vertex compaction', () => {
  const axis = preview.children[0];
  const combined = batch(axis);
  const mesh = combined.children.find(obj=>obj.material===finish);
  assert.ok(mesh && mesh.material.map.isDataTexture);
  const {position,uv,color}=mesh.geometry.attributes;
  assert.equal(position.count,uv.count);
  assert.equal(position.count,color.count);
  const colors=new Set(), point=new Vector3();
  let engraved=0, plain=0;
  const expected=[
    browserMaterial.light.color.toArray().map(Math.fround).join(','),
    browserMaterial.hull.color.toArray().map(Math.fround).join(',')
  ];
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    const tone=color.getX(i)+','+color.getY(i)+','+color.getZ(i);
    if(uv.getX(i)===.5 && uv.getY(i)===.5){
      assert.equal(tone,expected[0]);
      plain++;
    }else{
      near(uv.getX(i),.5+point.z/128);
      near(uv.getY(i),.5+point.y/208);
      engraved++;
    }
    colors.add(tone);
  }
  assert.ok(engraved>0 && plain>0);
  assert.equal(sample(0,0),1);
  assert.deepEqual([...colors].sort(),expected.sort());
});

// Every face of the joined mesh must match one of the old batches exactly.
function triangleSignatures(mesh, plainOnly) {
  const {index,attributes:{position,normal,uv}}=mesh.geometry;
  const result=[],point=new Vector3();
  for(let i=0;i<index.count;i+=3){
    const ids=[i,i+1,i+2].map(vertex=>index.getX(vertex));
    if(plainOnly!==undefined){
      const neutral=ids.map(vertex=>uv.getX(vertex)===.5&&uv.getY(vertex)===.5);
      assert.ok(neutral.every(value=>value===neutral[0]));
      if(neutral[0]!==plainOnly)continue;
    }
    result.push(ids.map(vertex=>[
      ...point.fromBufferAttribute(position,vertex).toArray(),
      ...point.fromBufferAttribute(normal,vertex).toArray()
    ].join(',')).join('/'));
  }
  return result.sort();
}

test('the textured batch absorbs the original pale alloy draw without changing its surface triangles', () => {
  const axis=preview.children[0];
  const combined=batch(axis), joined=combined.children.find(mesh=>mesh.material===finish);
  assert.ok(!combined.children.some(mesh=>mesh.material===browserMaterial.light));

  // The cloned finish keeps the texture and vertex colors but has no
  // registered plain material, so it exposes the two original batches.
  const separate=axis.clone(), stockFinish=finish.clone();
  separate.traverse(mesh=>{
    if(mesh.isMesh && mesh.material===finish)mesh.material=stockFinish;
  });
  const stock=batch(separate);
  const unmarked=stock.children.find(mesh=>mesh.material===browserMaterial.light);
  const marked=stock.children.find(mesh=>mesh.material===stockFinish);
  assert.equal(stock.children.length,combined.children.length+1);
  assert.equal(unmarked.geometry.attributes.uv,undefined);
  assert.deepEqual(triangleSignatures(joined,true),triangleSignatures(unmarked));
  assert.deepEqual(triangleSignatures(joined,false),triangleSignatures(marked));
});

test('opt-in compaction removes unused vertices from the UV and color attributes too', () => {
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([
    0,0,0, 0,0,0, 2,0,0, 0,3,0
  ],3));
  geometry.setAttribute('color',new Float32BufferAttribute([
    1,1,1, 1,0,0, 0,1,0, 0,0,1
  ],3));
  geometry.setAttribute('uv',new Float32BufferAttribute([.1,.2, 0,0, 1,0, 0,1],2));
  geometry.setIndex([1,2,3]);
  geometry.computeVertexNormals();
  compact(geometry,['uv','color']);
  assert.deepEqual(Array.from(geometry.index.array),[0,1,2]);
  assert.deepEqual(Array.from(geometry.attributes.uv.array),[0,0,1,0,0,1]);
  assert.deepEqual(Array.from(geometry.attributes.color.array),[1,0,0,0,1,0,0,0,1]);
});
