import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Triangle,Vector3} from 'three';
import {ascent,landings,top} from '../src/hangar-layout.js';
import {collar,slideRoof,coverTop} from '../src/launch-roof.js';
import {deck,locate} from '../src/ring-layout.js';
import {danube,sill} from '../src/runabout.js';
import {materials,station} from '../src/station.js';

const model=station(),belt=model.getObjectByName('Habitat ring');
const roofOf=letter=>belt.getObjectByName('Bay '+letter+' pressure covers');
const V=(x,y,z)=>new Vector3(x,y,z);
const active=['A','B','D'];
const ray=new Raycaster();
function atSky(pose,u,d){
  const [x,z]=locate(pose,u,d);
  ray.set(V(x,17,z),V(0,1,0));
  ray.far=13;
  return ray.intersectObject(belt)[0];
}

function obstruction(pose){
  // Conservatively sweep the full 29.98 x 21.77 m platform footprint
  // through the platform stroke and the height of a loaded runabout.
  // Allow 45 mm of clearance to the sides and 25 mm at the front/back.
  const shaft=new Box3(V(-15.035,deck-sill-1.725,-10.910),V(15.035,top+danube.height,10.910));
  const world=new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,0,pose.z);
  const local=world.clone().invert(),limit=shaft.clone().applyMatrix4(world);
  const box=new Box3(),face=new Triangle();
  let hit;
  model.traverseVisible(mesh=>{
    if(hit||!mesh.isMesh)return;
    const {geometry,matrixWorld}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    if(!limit.intersectsBox(box.copy(geometry.boundingBox).applyMatrix4(matrixWorld)))return;
    const points=geometry.attributes.position.clone().applyMatrix4(local.clone().multiply(matrixWorld));
    const ids=geometry.index?.array;
    for(let i=0;i<(ids?.length??points.count);i+=3){
      face.a.fromBufferAttribute(points,ids?ids[i]:i);
      face.b.fromBufferAttribute(points,ids?ids[i+1]:i+1);
      face.c.fromBufferAttribute(points,ids?ids[i+2]:i+2);
      if(!shaft.intersectsTriangle(face))continue;
      hit={mesh:mesh.name,points:[face.a,face.b,face.c].map(p=>p.toArray())};
      return;
    }
  });
  return hit;
}

test('each launch cover independently clears its loaded elevator stroke and restores its seal',()=>{
  assert.ok(Math.abs(ascent-25.34)<1e-8);
  assert.deepEqual(landings.filter(({letter})=>roofOf(letter)).map(({letter})=>letter),active);
  model.updateMatrixWorld(true);
  for(const {letter,pose} of landings){
    for(const u of [-10,0,10])for(const d of [-8,0,8]){
      const sealed=atSky(pose,u,d);
      assert.ok(sealed?.point.y>coverTop-.85&&sealed.point.y<coverTop+.35,letter+' closed at '+[u,d]);
    }
    const roof=roofOf(letter);
    if(!roof)continue;
    assert.equal(roof.children.length,4);
    const original=roof.children.map(o=>o.position.toArray());
    const parked=new Map(active.filter(l=>l!==letter).map(other=>[other,roofOf(other).children.map(o=>o.position.toArray())]));
    for(const t of [.12,.25,.48,.79,1]){
      slideRoof(roof,t);
      roof.updateWorldMatrix(true,true);
      const bounds=roof.children.map(leaf=>new Box3().setFromObject(leaf,true));
      assert.ok(bounds.every(b=>b.min.y>=20.7&&b.max.y<coverTop+.12),letter+' left the roof pocket at '+t);
    }
    for(const u of [-14.96,-10,0,10,14.96])for(const d of [-10.87,-7,0,7,10.87]){
      assert.equal(atSky(pose,u,d),undefined,letter+' open at '+[u,d]);
    }
    assert.deepEqual(obstruction(pose),undefined,letter+' swept shaft collision');
    for(const [other,positions] of parked){
      assert.deepEqual(roofOf(other).children.map(o=>o.position.toArray()),positions);
    }
    for(const {letter:other,pose:neighbor} of landings)if(other!==letter){
      assert.ok(atSky(neighbor,0,0),other+' cover moved with '+letter);
    }
    slideRoof(roof,0);
    roof.updateWorldMatrix(true,true);
    assert.deepEqual(roof.children.map(o=>o.position.toArray()),original);
    assert.ok(atSky(pose,0,0),letter+' did not reseal');
  }
});

const colorKey=(r,g,b)=>[r,g,b].map(x=>x.toFixed(6)).join(',');

test('moving covers preserve every coating, emissive lamp, and leaf hierarchy within the draw budget',t=>{
  const m=materials();
  const fixed=collar(m,landings[0].pose,'A',false).getObjectByName('Bay A pressure covers');
  const allotted=[];
  for(const letter of active){
    const roof=roofOf(letter);
    for(const [i,leaf] of roof.children.entries()){
      assert.equal(leaf.children.length,3);
      const expected=fixed.children[i].children;
      const merge=leaf.children.find(mesh=>mesh.material.vertexColors);
      const {color,position}=merge.geometry.attributes;
      assert.equal(color.count,position.count);
      const actual=new Set();
      for(let j=0;j<color.count;j++)actual.add(colorKey(color.getX(j),color.getY(j),color.getZ(j)));
      const coatings=new Set(expected.filter(mesh=>mesh.material!==m.gold&&mesh.material!==m.lamp)
        .map(({material:{color:{r,g,b}}})=>colorKey(r,g,b)));
      assert.deepEqual(actual,coatings);
      assert.ok(leaf.children.every(mesh=>mesh.parent.parent===roof));
      const gold=leaf.children.find(mesh=>mesh.material.name===m.gold.name)?.material;
      const lamp=leaf.children.find(mesh=>mesh.material.name===m.lamp.name)?.material;
      assert.equal(gold?.color.getHex(),m.gold.color.getHex());
      assert.equal(gold?.roughness,m.gold.roughness);
      assert.equal(lamp?.emissive.getHex(),m.lamp.emissive.getHex());
      assert.equal(lamp?.emissiveIntensity,m.lamp.emissiveIntensity);
      allotted.push(...leaf.children);
    }
  }
  assert.equal(new Set(allotted).size,36);
  let draws=0,triangles=0;
  model.traverse(o=>{
    if(!o.isMesh)return;
    draws++;
    triangles+=o.geometry.index.count/3;
  });
  assert.ok(draws<180&&triangles<500000,JSON.stringify({draws,triangles}));
  t.diagnostic(draws+' exterior draws, '+triangles+' triangles');
});
