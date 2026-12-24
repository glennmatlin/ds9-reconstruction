import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import table from '../blender/src/auxiliary-berths.json' with {type:'json'};
import {assembledStation} from '../src/assembled-station.js';
import {flightSpace} from '../src/flight-space.js';
import {secondaryPorts} from '../src/port-layout.js';
import {deck} from '../src/ring-layout.js';

const station=assembledStation(),ring=station.getObjectByName('Docking ring');
station.updateWorldMatrix(true,true);
const up=new Vector3(0,1,0);
const local=(port,r,h,u)=>new Vector3(r,h+deck+1.36,u).applyAxisAngle(up,port.angle);

test('the finished auxiliary shelf exposes all ten webs and the two passive stops in the service draw',()=>{
  const mesh=ring.getObjectByName('Docking ring / Service band');
  assert.ok(mesh.material.vertexColors&&mesh.material.emissive.getHex()===0);
  const ray=new Raycaster();
  for(const port of secondaryPorts){
    const inward=new Vector3(-1,0,0).applyAxisAngle(up,port.angle);
    const metal=(r,h,u,paint)=>{
      ray.set(local(port,740,h,u),inward);
      const hit=ray.intersectObject(ring)[0];
      assert.ok(hit.object===mesh&&Math.abs(hit.distance-(740-r))<.002,port.label+' '+[h,u]);
      for(const i of [hit.face.a,hit.face.b,hit.face.c]){
        const actual=new Vector3().fromBufferAttribute(mesh.geometry.attributes.color,i);
        assert.ok(actual.distanceTo(new Vector3(...table.colors[paint]))<1e-6);
      }
    };
    assert.equal(table.webCenters.length,10);
    for(const u of table.webCenters)metal(675.805+table.sweep*u,14.10,u,'edge');
    metal(684.9,-1.08,-19.56,'red');
    metal(684.9,-1.08,11.18,'blue');
    for(const [u,material] of [[-11.82,'Guide light'],[11.82,'Beacon']]){
      for(const dh of [-.57,0,.57])for(const du of [-.68,0,.68]){
        ray.set(local(port,740,3.1+dh,u+du),inward);
        const hit=ray.intersectObject(ring)[0];
        assert.equal(hit.object.material.name,material);
        assert.ok(Math.abs(hit.distance-(740-678.805))<.002);
      }
    }
    // The old grille projects to 677.50 m / cos(2 degrees) on this section.
    const offset=2*Math.PI/180;
    ray.set(local(port,740,0,0).applyAxisAngle(up,offset),inward.applyAxisAngle(up,offset));
    const edge=ray.intersectObject(ring)[0];
    assert.ok(Math.abs(740-edge.distance-677.50/Math.cos(offset))<.002);
  }
});

test('manual flight reserves the 14.6 m sphere before the retracted clamps at all nine berths',()=>{
  const world=flightSpace(station);
  for(const port of secondaryPorts){
    const position=local(port,740,0,0),toward=new Vector3(-1,0,0).applyAxisAngle(up,port.angle);
    assert.ok(world.move(position,toward.clone().multiplyScalar(39)),port.label);
    assert.ok(!world.move(position,toward.clone().multiplyScalar(20)),port.label);
    assert.ok(world.clear(position));
    assert.ok(!world.clear(position.clone().addScaledVector(toward,1.5)));
  }
});
