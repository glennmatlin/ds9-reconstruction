import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {landings} from '../src/hangar-layout.js';
import {housingLines} from '../src/housing-plan.js';
import {deck,spokes} from '../src/ring-layout.js';
import {serviceLines} from '../src/service-plan.js';
import {station} from '../src/station.js';

const model=station();
const links=[1,2,3].map(i=>model.getObjectByName('Core link '+i));
const vector=([x,y,z])=>new Vector3(x,y,z);
const frame=(angle,x=0,y=0,z=0)=>new Matrix4().makeRotationY(angle).setPosition(x,y,z);
const bearingOf=link=>new Vector3(1,0,0).transformDirection(link.matrixWorld);


test('the closed pressure flanks and both crowns wrap the existing walkways',()=>{
  const check=indexStructure(model);
  const ray=new Raycaster(new Vector3(),new Vector3(0,1,0),0,29);
  for(const axis of spokes.filter(s=>!s.primary)){
    const transform=frame(axis.angle);
    const direction=new Vector3(1,0,0).transformDirection(transform);
    const link=links.find(o=>bearingOf(o).distanceTo(direction)<1e-8);
    assert.ok(link);
    const body=clearanceBox(80,271.9,deck+.016,deck+2.05,-.24,.24);
    assert.deepEqual(check(transform,body),[],'Walking envelope at '+axis.theta+'°');
    for(const x of [94,122,151,174,195,209,220,231]){
      for(const sign of [-1,1]){
        for(const [direction,offset] of [[[0,sign,0],1.85],[[0,0,sign],0]]){
          const origin=vector([x,deck,offset]).applyMatrix4(transform);
          ray.set(origin,vector(direction).transformDirection(transform));
          ray.far=direction[1]?16:44;
          const hit=ray.intersectObject(link)[0];
          assert.ok(hit&&hit.distance>2.61,'Broken pressure casing at '+axis.theta+'°, '+x+' m');
        }
      }
    }
  }
});

test('short shells stay outside launch wells, lift shafts and living volumes',()=>{
  const check=indexStructure(...links);
  for(const {pose,letter} of landings){
    const prism=clearanceBox(-15.061,15.061,-13.5,30,-10.961,10.961);
    assert.deepEqual(check(frame(pose.angle,pose.x,0,pose.z),prism),[],'Launch shaft '+letter);
  }
  for(const line of [...housingLines,...serviceLines]){
    const {x,z,angle}=line.stops[0].center;
    const vertical=line.stops.map(stop=>deck+stop.center.y);
    const prism=clearanceBox(-1.96,1.96,Math.min(...vertical)-.24,Math.max(...vertical)+3.40,-1.96,1.96);
    assert.deepEqual(check(frame(angle,x,0,z),prism),[],line.name);
  }
  for(const link of links){
    let radius=0;
    const p=new Vector3();
    link.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const {position}=mesh.geometry.attributes;
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        radius=Math.max(radius,Math.hypot(p.x,p.z));
      }
    });
    assert.ok(radius>=234.18&&radius<234.30,'The circular Habitat join lies in the unoccupied skin');
  }
});
