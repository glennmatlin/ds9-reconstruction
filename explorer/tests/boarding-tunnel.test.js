import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {bayRoom} from '../src/bay.js';
import {boardingDimensions,boardingTunnel} from '../src/boarding-tunnel.js';
import {departure} from '../src/flight.js';
import {finishes} from '../src/interior-finishes.js';
import {group} from '../src/parts.js';
import {hatch,runabout} from '../src/runabout-09.js';
import {resolve} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),dock=group('Test berth'),walls=[];
const move=boardingTunnel(dock,m,(x1,z1,x2,z2,r)=>walls.push({x1,z1,x2,z2,r}),hatch);
const tunnel=dock.children[0],stock=tunnel.children.filter(g=>g.name.startsWith('Nested'));
const pocket=tunnel.children[0],tread=tunnel.getObjectByName('Spooling tread');
const ray=new Raycaster(),identity=new Matrix4();
const V=(...xyz)=>new Vector3(...xyz);

function intersections(object,at,heading){
  ray.set(V(...at),V(...heading));
  return ray.intersectObject(object).map(hit=>hit.distance);
}

test('deployed pressure passage provides a continuous flat tread and 2.05 m body envelope',()=>{
  move(0);
  const structure=indexStructure(dock);
  const crouchFree=clearanceBox(hatch-.24,hatch+.24,.006,2.05,3.257,12.59);
  assert.deepEqual(structure(identity,crouchFree),[]);
  for(let z=3.26;z<10.95;z+=.046){
    const point=[hatch,z];
    assert.deepEqual(resolve(point,[0,.032],walls),[hatch,z+.032]);
    for(const x of [-.24,0,.24]){
      const at=hatch+x;
      const floor=intersections(tread,[at,.2,z],[0,-1,0])[0];
      const overhead=intersections(tunnel,[at,1.55,z],[0,1,0])[0];
      assert.ok(Math.abs(floor-.2)<1e-5,'Missing tread at '+z);
      assert.ok(overhead>=.5&&overhead<1.27,'Broken overhead casing at '+z);
    }
    for(const sign of [-1,1]){
      const wall=intersections(tunnel,[hatch,1.55,z],[sign,0,0])[0];
      assert.ok(wall>=.69&&wall<.86,'Broken side casing at '+z);
    }
  }
  assert.equal(stock.length,boardingDimensions.count);
  for(const side of [-1,1]){
    ray.set(V(hatch+side*.998,1.488,12.70),V(0,0,-1));
    assert.ok(ray.intersectObject(pocket).some(hit=>hit.object.material===m.rust),'Equalization grille');
  }
});

test('the pressure casings telescope without leaves crossing in storage',()=>{
  for(const f of [.35,.70,.92,1]){
    move(f);
    dock.updateMatrixWorld(true);
    for(let z=11.06;z<12.59;z+=.0273){
      for(const [at,heading] of [[[hatch,1.38,z],[1,0,0]],[[hatch,1.68,z],[0,1,0]]]){
        let previous=0;
        for(const group of [...stock,pocket]){
          const hits=intersections(group,at,heading);
          if(!hits.length)continue;
          assert.ok(hits[0]>previous+.0001,'Nested casing contact at '+[f,z,group.name]);
          previous=hits.at(-1);
        }
      }
    }
  }
  assert.equal(tread.visible,false);
  assert.ok([pocket,...stock].every(g=>new Box3().setFromObject(g,true).min.z>10.975));
});

test('hatch sweep, guard posts and rising pad stay outside the pressure tunnel',()=>{
  const ship=runabout(m,()=>{}),bay=bayRoom(m,()=>{});
  ship.body.rotation.y=Math.PI/2;
  const guard=indexStructure(bay);
  for(let i=0;i<=36;i++){
    const t=i*13.2/36,phase=departure(t);
    move(phase.bridge);
    ship.close(phase.hatch);
    ship.body.position.y=phase.pos.y-departure(0).pos.y;
    dock.updateMatrixWorld(true);
    const vessel=indexStructure(ship.body);
    for(const unit of [pocket,...stock]){
      const bounds=new Box3().setFromObject(unit,true);
      bounds.min.y=Math.max(.019,bounds.min.y);
      assert.deepEqual(vessel(identity,bounds),[],'Hatch or passenger hull at '+t.toFixed(2));
      // The sleeve toes lean in below the rails, where the existing
      // safety-light housings protrude farther than the posts above.
      const above=bounds.clone();
      above.min.y=.130;
      if(unit!==pocket)for(const [base,top,width] of [[.019,.064,.792],[.064,.130,.811]]){
        const below=clearanceBox(hatch-width,hatch+width,base,top,bounds.min.z,bounds.max.z);
        assert.deepEqual(guard(identity,below),[],'Guard foot at '+t.toFixed(2));
      }
      assert.deepEqual(guard(identity,above),[],'Hangar guard at '+t.toFixed(2));
      if(phase.lift>0)assert.ok(bounds.min.z>10.885+.085,'Lift pad travel at '+t.toFixed(2));
    }
  }
});
