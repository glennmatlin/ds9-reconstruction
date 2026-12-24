import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildCore,shoulder} from '../src/core.js';
import {lookout,lookoutGlass} from '../src/lookout-band.js';
import {materials} from '../src/station.js';

import {shoulderName} from '../src/operations-shoulder.js';
import profile from '../src/operations-shoulder-profile.json' with {type:'json'};

const core=buildCore(materials());
core.updateMatrixWorld(true);
const pieces=name=>{
  const all=[];
  core.traverse(m=>{if(m.name===name)all.push(m);});
  return all;
};

test('the fifty apertures share every edge with the pressure course, reveals and panes',()=>{
  const edges=new Map();
  const pos=v=>[v.x,v.y,v.z].map(x=>Math.round(x*1000)).join(',');
  const normal=new Vector3(),side=new Vector3();
  function inspect(mesh,joining=false){
    const attr=mesh.attributes.position;
    const point=i=>new Vector3().fromBufferAttribute(attr,mesh.index?mesh.index.getX(i):i);
    const inBand=y=>y>=lookout.low-.001&&y<=lookout.high+.001;
    for(let i=0;i<(mesh.index?.count??attr.count);i+=3){
      const p=[point(i),point(i+1),point(i+2)];
      if(joining&&!p.some(v=>inBand(v.y)))continue;
      normal.subVectors(p[1],p[0]).cross(side.subVectors(p[2],p[0]));
      assert.ok(normal.length()>.0001,'collapsed face '+p.map(pos));
      for(let j=0;j<3;j++){
        const a=p[j],b=p[(j+1)%3];
        if(joining&&!(inBand(a.y)&&inBand(b.y)))continue;
        const key=pos(a)+' / '+pos(b);
        assert.ok(!edges.has(key),'repeated directed edge '+key);
        edges.set(key,pos(b)+' / '+pos(a));
      }
    }
  }
  inspect(core.getObjectByName('Upper core pressure shell').geometry,true);
  for(const name of ['Observation gallery facets','Tapered gallery reveals'])inspect(core.getObjectByName(name).geometry);
  inspect(lookoutGlass());
  assert.ok(edges.size>8000);
  for(const reverse of edges.values())assert.ok(edges.has(reverse),'open edge '+reverse);
});

test('six paired grilles and thirty covers share the fitted film bearings',()=>{
  const pads=pieces('Circular inspection cover');
  assert.equal(pads.length,30);
  assert.equal(pieces('Shoulder cross slat').length,174);
  assert.equal(pieces('Pressure wall louver').length + pieces('Pressure wall louver rail').length,116);
  assert.equal(pieces('Pressure wall seam return').length,100);
  assert.equal(pieces('Grille side rail').length,24);
  assert.equal(pieces('Jamb joint').length,120);
  assert.equal(pieces('Roof shoulder radial stiffener').length,10);
  assert.equal(core.getObjectByName(shoulderName).parent,core);
  for(const [i,pad] of pads.entries()){
    const panel=6*Math.floor(i/5)+(i%5)+1;
    const bearing=shoulder.first+panel*Math.PI/18;
    const center=new Vector3(...pad.userData.center);
    assert.ok(Math.hypot(center.x-shoulder.radius*Math.cos(bearing),center.z-shoulder.radius*Math.sin(bearing))<.001);
    const [rim,lid]=pad.children;
    assert.equal(rim.geometry.attributes.position.count,profile.coverSegments*7);
    assert.equal(lid.geometry.attributes.position.count,profile.coverSegments*7);
    lid.geometry.computeBoundingSphere();
    assert.ok(lid.geometry.boundingSphere.radius>3);
  }
});

test('all thirty original cover seats have positive overlap with their respective plates',t=>{
  const ray=new Raycaster(),position=new Vector3();
  const plates=pieces('Cast shoulder panel');
  let total=0;
  for(const pad of pieces('Circular inspection cover')){
    const rim=pad.getObjectByName('Seated cover rim');
    const points=rim.geometry.attributes.position;
    const center=new Vector3(...pad.userData.center);
    const side=new Vector3(center.x,0,center.z).normalize();
    const normal=side.multiplyScalar((58.68-57.48)/(116.79-114)).setY(1).normalize();
    let support=0;
    for(let i=0;i<profile.coverSegments;i++){
      position.fromBufferAttribute(points,i).applyMatrix4(rim.matrixWorld);
      ray.set(position.clone().addScaledVector(normal,2),normal.clone().negate());
      ray.far=2;
      const [hit]=ray.intersectObjects(plates,false);
      if(hit&&hit.distance<1.99) support++;
    }
    assert.equal(support,profile.coverSegments,'Unseated cover '+pad.userData.center);
    total+=support;
  }
  t.diagnostic(total+' support points on 30 original seats');
});
