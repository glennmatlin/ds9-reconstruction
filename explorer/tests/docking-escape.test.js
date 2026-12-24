import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {escapeBanks,escapeHalf,escapeOffsets} from '../src/docking-escape.js';
import {locate} from '../src/ring-layout.js';
import {materials,station} from '../src/station.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const world=(pose,x,y,z)=>{
  const [u,v]=locate(pose,x,z);
  return V(u,y,v);
};
const near=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' != '+b);

test('three independent five-tube ASRV banks join the fitted sloping docking hull',t=>{
  const dock=buildDocking(materials());
  const rows=dock.getObjectByName('Docking Ring escape tubes');
  assert.equal(rows.children.length,3);
  assert.equal(escapeOffsets.length,5);
  for(const [i,{theta,pose}] of escapeBanks.entries()){
    const row=rows.children[i];
    near(row.position.length(),661);
    near(row.rotation.y,theta*Math.PI/180);
    const center=world(pose,0,0,0);
    assert.ok(row.position.distanceTo(center)<.0001,i+' bank at incorrect radius or azimuth');
    assert.equal(row.children.filter(part=>part.name==='Solid inter-tube web').length,4);
    for(const [j,offset] of escapeOffsets.entries()){
      if(j)near(offset-escapeOffsets[j-1],3.55);
    }
  }

  const root=station(),ring=root.getObjectByName('Docking ring');
  const scan=indexStructure(root);
  const rays=new Raycaster();
  function cast(pose,x,y,z,dy,far){
    rays.set(world(pose,x,y,z),V(0,dy,0));
    rays.far=far;
    return rays.intersectObject(ring)[0];
  }

  const clear=escapeHalf-.001;
  const volume=clearanceBox(-clear,clear,-27.376,-19.358,-clear,clear);
  for(const {theta,pose} of escapeBanks){
    for(const offset of escapeOffsets){
      const matrix=new Matrix4().makeRotationY(pose.angle).setPosition(world(pose,0,0,offset));
      const label=theta+' / '+offset;
      assert.deepEqual(scan(matrix,volume),[],label+' hull collision within the ASRV movement envelope');
      for(const x of [-1.60,0,1.60])for(const z of [-1.60,.043,1.60]){
        const outer=cast(pose,x,-33,offset+z,1,6);
        assert.ok(outer,label+' open or obstructed docking closure');
        assert.ok(outer.face.normal.y<-.999,label+' closure must face out');
        assert.ok(outer.point.y>=-27.59&&outer.point.y<=-27.55,label+' recess lost');
      }
      const top=cast(pose,0,-19.48,offset,-1,9);
      assert.ok(top,label+' missing interior pressure backing');
      near(top.point.y,-27.382);

      for(const shoulder of [-2.05,2.05]){
        const skin=cast(pose,shoulder,-33,offset,1,7);
        assert.ok(skin&&skin.point.y<=-26.70,label+' missing adjacent ventral plating');
      }
    }
    for(let i=1;i<escapeOffsets.length;i++){
      const web=(escapeOffsets[i-1]+escapeOffsets[i])/2;
      const divider=cast(pose,0,-32,web,1,3);
      assert.ok(divider,theta+' missing divider at '+web);
      near(divider.point.y,-29.795);
    }
  }
  t.diagnostic('15 watertight 3.30 m bores with 2.22 m recessed outward faces');
});
