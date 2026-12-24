import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {habitatCladding,habitatPlateUV,restoreHabitatPlateUV} from '../src/habitat-cladding.js';
import {batch} from '../src/parts.js';
import {plateMap} from '../src/habitat-plate-map.js';
import {panes} from '../src/housing-plan.js';
import {residentialSkin} from '../src/residential-skin.js';
import {materials,station} from '../src/station.js';

const name='Habitat residential cladding';
const close=(a,b,tol=2e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);

function skins(palette,finishHabitatCladding){
  const group=new T.Group();
  residentialSkin(group,palette,panes,{finishHabitatCladding});
  return group.children;
}

function textureCheck(texture,bytes,width,height,rgba){
  assert.equal(texture.image.width,width);
  assert.equal(texture.image.height,height);
  assert.equal(texture.flipY,false);
  assert.equal(texture.wrapS,T.RepeatWrapping);
  assert.equal(texture.wrapT,T.ClampToEdgeWrapping);
  assert.equal(texture.colorSpace,T.NoColorSpace);
  assert.equal(texture.generateMipmaps,true);
  const {data}=texture.image;
  assert.equal(data.length,bytes.length*(rgba?4:1));
  for(let i=0;i<bytes.length;i++){
    if(rgba){
      const offset=4*i;
      assert.equal(data[offset],bytes[i]);
      assert.equal(data[offset+1],bytes[i]);
      assert.equal(data[offset+2],bytes[i]);
      assert.equal(data[offset+3],255);
    }else assert.equal(data[i],bytes[i]);
  }
}

function uvCheck(geometry){
  const {position,uv}=geometry.attributes;
  assert.equal(uv.count,position.count);
  const coincident=new Map();
  let seamPairs=0;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const theta=T.MathUtils.radToDeg(Math.atan2(-z,x));
    const [expectedU,expectedV]=habitatPlateUV(x,y,z,theta);
    const turn=(uv.getX(i)-expectedU)/12;
    close(turn,Math.round(turn));
    close(uv.getY(i),expectedV);
    const key=[x,y,z].map(v=>Math.round(v*1e5)).join('/');
    if(coincident.has(key)&&Math.abs(Math.abs(uv.getX(i)-coincident.get(key))-12)<1e-5)seamPairs++;
    else coincident.set(key,uv.getX(i));
  }
  assert.ok(seamPairs>0);
  const index=geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const corners=[uv.getX(index[i]),uv.getX(index[i+1]),uv.getX(index[i+2])];
    assert.ok(Math.max(...corners)-Math.min(...corners)<.15,'Triangle crosses UV seam');
  }
  return seamPairs;
}

test('the original field is linear, periodic, bottom-up, deterministic and optionally bumped',()=>{
  const palette=materials();
  const map=plateMap(),repeat=plateMap();
  assert.deepEqual(repeat,map);
  assert.deepEqual([map.width,map.height],[2048,384]);
  const finish=habitatCladding(palette.hull);
  for(const channel of ['r','g','b'])close(finish.color[channel],1.14*palette.hull.color[channel]);
  assert.equal(finish.metalness,palette.hull.metalness);
  assert.equal(finish.roughness,palette.hull.roughness);
  assert.equal(finish.bumpScale,.1);
  textureCheck(finish.map,map.tone,map.width,map.height,true);
  textureCheck(finish.bumpMap,map.heightField,map.width,map.height,false);
  assert.equal(habitatCladding(palette.hull,{bump:false}).bumpMap,null);
  assert.equal(palette.hull.map,null);
});

test('all stock skin positions, oriented triangles and normals survive; only stock hull and seam receive cladding',t=>{
  const palette=materials();
  const control=skins(palette,false),candidate=skins(palette,true);
  let changed=0;
  for(let i=0;i<2;i++){
    const before=control[i],after=candidate[i];
    assert.equal(before.name,after.name);
    for(const attribute of ['position','normal'])assert.deepEqual(after.geometry.attributes[attribute].array,before.geometry.attributes[attribute].array);
    assert.deepEqual(after.geometry.index.array,before.geometry.index.array);
    assert.deepEqual(after.geometry.groups,before.geometry.groups);
    for(const part of before.geometry.groups){
      const original=before.material[part.materialIndex],revised=after.material[part.materialIndex];
      if(original===palette.hull||original===palette.seam){
        assert.equal(revised.name,name);
        changed+=part.count/3;
      }else assert.equal(revised,original);
    }
    t.diagnostic(before.name+' UV seam pairs '+uvCheck(after.geometry));
  }
  assert.ok(changed>0);
  t.diagnostic(changed+' selected stock triangles');
  assert.equal(candidate[0].material.find(m=>m.name===name),candidate[1].material.find(m=>m.name===name));
});

test('a housing aperture on the zero meridian still produces one continuous 360-degree UV strip',()=>{
  const group=new T.Group();
  const openings=[1,-1].flatMap(side=>[0,97,220].map(theta=>({side,theta,y:0})));
  residentialSkin(group,materials(),openings,{finishHabitatCladding:true});
  for(const skin of group.children){
    const material=skin.material.find(m=>m.name===name);
    assert.notEqual(material.userData.plateSeams[1],0);
    assert.notEqual(material.userData.plateSeams[-1],0);
    uvCheck(skin.geometry);
  }
  const plate=batch(group).children.find(m=>m.material.name===name);
  restoreHabitatPlateUV(plate);
  uvCheck(plate.geometry);
});

function sceneStats(root){
  let draws=0,triangles=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    draws++;
    triangles+=mesh.geometry.index.count/3;
  });
  return {draws,triangles};
}

function geometryHash(geometry){
  const digest=createHash('sha256');
  for(const a of [geometry.attributes.position,geometry.attributes.normal,geometry.index]){
    digest.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  }
  return digest.digest('hex');
}
function signatures(root){
  const entries=[];
  root.traverse(mesh=>{if(mesh.isMesh)entries.push([mesh.name,mesh.material.name,geometryHash(mesh.geometry)]);});
  return entries;
}

// Material batching reorders the selected faces. Compare the actual oriented
// triangles and normals independent of material partition or index numbering.
function habitatTriangles(root){
  const faces=[];
  root.getObjectByName('Habitat ring').traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {position,normal}=mesh.geometry.attributes;
    const ids=mesh.geometry.index.array;
    const v=i=>[position.getX(i),position.getY(i),position.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i)].map(n=>n===0?0:n).join(',');
    for(let j=0;j<ids.length;j+=3)faces.push([v(ids[j]),v(ids[j+1]),v(ids[j+2])].join('/'));
  });
  return faces.sort();
}

test('the finished preview retains every post-cut surface, the two seam branches, other materials and flight draw budget',t=>{
  const baseline=station({finishHabitatCladding:false});
  const current=station({relocateHabitatBands:false});
  const stock=sceneStats(baseline),finish=sceneStats(current);
  assert.equal(finish.triangles,stock.triangles);
  assert.equal(finish.draws,stock.draws+1);
  assert.ok(finish.draws<180&&finish.triangles<500000);
  for(const part of ['Core','Docking ring','Crossovers','Pylons'])assert.deepEqual(signatures(current.getObjectByName(part)),signatures(baseline.getObjectByName(part)));
  assert.deepEqual(habitatTriangles(current),habitatTriangles(baseline));
  const ring=current.getObjectByName('Habitat ring');
  assert.ok(ring.getObjectByName('Habitat ring / Recess'));
  assert.ok(ring.getObjectByName('Habitat ring / Titanium'));
  const plates=ring.getObjectByName('Habitat ring / '+name);
  t.diagnostic('Post-cut seam copies '+uvCheck(plates.geometry)+', '+plates.geometry.attributes.position.count+' UV vertices');
  t.diagnostic(JSON.stringify({stock,finish}));
});

test('full-detail browser uses the same finish, with only one extra draw against its own baseline',t=>{
  const options={fullDetail:true,browserPockets:true};
  const baseline=station({...options,finishHabitatCladding:false});
  const current=station(options);
  const stock=sceneStats(baseline),finish=sceneStats(current);
  assert.equal(finish.draws,stock.draws+1);
  assert.equal(finish.triangles,stock.triangles);
  const plate=current.getObjectByName('Habitat ring / '+name);
  assert.ok(plate);
  uvCheck(plate.geometry);
  assert.deepEqual(habitatTriangles(current),habitatTriangles(baseline));
  t.diagnostic(JSON.stringify({stock,finish}));
});
