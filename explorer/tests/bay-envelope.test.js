import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {bayRoom} from '../src/bay.js';
import {finishes} from '../src/interior-finishes.js';
import {landings} from '../src/hangar-layout.js';
import {interior} from '../src/interior.js';
import {deck,locate,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {resolve,wallIndex} from '../src/walk.js';

const axis=new Matrix4();
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));

test('both hangar variants have a level floor, full-height aperture and two unobstructed service rectangles',()=>{
  for(const boarding of [true,false]){
    const walls=[];
    const shell=bayRoom(finishes(),(...edge)=>walls.push(edge),boarding);
    const annex=shell.getObjectByName('Launch service annex shell');
    const check=indexStructure(shell);
    const testSpace=(...coords)=>assert.deepEqual(check(axis,clearanceBox(...coords)),[]);
    testSpace(18.725,18.775,.04,11.995,-15.76,7.76);
    testSpace(19.35,31.85,.002,5.40,-15.55,-8.05);
    testSpace(19.35,31.85,.002,5.40,.15,7.65);
    testSpace(18.655,32.359,.003,1.90,-15.859,7.859);
    for(const x of [18.751,23.1,32.35])for(const z of [-15.81,-4,7.81]){
      for(const side of [-1,1]){
        const y=side<0?0:12;
        ray.set(new Vector3(x,y-side*.4,z),new Vector3(0,side,0));
        const first=ray.intersectObject(annex)[0];
        assert.ok(first&&Math.abs(first.point.y-y)<.00001,'Finished surface at '+[x,y,z]);
      }
    }
    assert.ok(shell.getObjectByName('High east maintenance ledge'));
    for(const edge of [[18.75,-16,32.5,-16,.14],[32.5,-16,32.5,8,.14],[32.5,8,18.75,8,.14]]){
      assert.ok(walls.some(w=>w.every((value,i)=>value===edge[i])),'Missing exterior collision edge '+edge);
    }
  }
});

test('all six annex envelopes clear the neighboring pressure hull and the return lanes',()=>{
  const geo=interior(),hull=station(),root=geo.network.root;
  const rooms=landings.map(({letter})=>root.getObjectByName('Launch bay '+letter));
  const check=indexStructure(hull,root);
  const annex=clearanceBox(18.752,32.681,-.201,12.189,-16.181,8.181);
  const near=wallIndex(geo.walls[ringLevel]);
  for(const {pose,letter} of landings){
    const frame=new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,deck,pose.z);
    assert.deepEqual(check(frame,annex,rooms),[],'Neighboring structure at bay '+letter);
    for(const z of [-12,3.5]){
      const a=locate(pose,17.68,z),b=locate(pose,25.4,z);
      const d=b.map((value,i)=>value-a[i]);
      const end=resolve(a,d,near(a,d));
      assert.ok(Math.hypot(end[0]-b[0],end[1]-b[1])<.01,'Annex walks from bay '+letter);
    }
  }
});
