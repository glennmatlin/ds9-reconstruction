import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {cafeTransporter,padDepth,padPath,padView,padWidth} from '../src/cafe-transporter.js';
import {deckGrid} from '../src/deck-grid.js';
import {finishes} from '../src/interior-finishes.js';
import {box} from '../src/parts.js';
import {resolve,visitorRadius} from '../src/walk.js';
import {surveyServiceDeck} from './service-survey.js';

const m = finishes(), walls = [];
const room = cafeTransporter(m,(x1,z1,x2,z2,r) => walls.push({x1,z1,x2,z2,r}),1);
room.updateWorldMatrix(true,true);
const ray = new Raycaster();
function hit(root,position,direction) {
  ray.set(new Vector3(...position),new Vector3(...direction).normalize());
  return ray.intersectObject(root,true)[0];
}

test('the Stage 17 room fits its measured axes and has an open 3.20 m entrance', () => {
  assert.deepEqual([padWidth,padDepth],[4.46,4.24]);
  const bounds = new Box3().setFromObject(room,true);
  assert.ok(bounds.min.distanceTo(new Vector3(-2.23,0,0))<1e-5);
  assert.ok(bounds.max.distanceTo(new Vector3(2.23,3.18,4.24))<1e-5);
  for (const y of [.10,1.64,2.05]) {
    for (const x of [-1.585,-.82,0,.82,1.585]) {
      assert.ok(hit(room,[x,y,-.19],[0,0,1]).point.z>3.75,[x,y]);
    }
    for (const s of [-1,1]) {
      assert.ok(hit(room,[s*1.615,y,-.19],[0,0,1]).point.z<.10,[s,y]);
    }
  }
});

test('the six side piers and paired triangular stations are modeled in the fitted shell', () => {
  for (const s of [-1,1]) {
    for (const z of [.445,2.21,3.93]) {
      const pier = hit(room,[0,1.57,z],[s,0,0]);
      assert.ok(pier && Math.abs(pier.point.x)<1.75,[s,z]);
    }
    for (const z of [1.30,3.03]) {
      const bay = hit(room,[0,1.57,z],[s,0,0]);
      assert.ok(bay && Math.abs(bay.point.x)>1.91,[s,z]);
    }
  }

  for (const d of [.96,2.76]) {
    for (const [shift,offset] of [[0,0],[.32,.61]]) {
      for (const center of [-1.14,0,1.14]) {
        const x = center+shift, z = d+offset;
        const floor = hit(room,[x,2.17,z],[0,-1,0]);
        const ceiling = hit(room,[x,2.17,z],[0,1,0]);
        assert.equal(floor?.object.material,m.metal,[x,z]);
        assert.ok(Math.abs(floor.point.y-.024)<1e-5);
        assert.equal(ceiling?.object.material,m.teal,[x,z]);
        assert.ok(Math.abs(ceiling.point.y-2.745)<1e-5);
      }
    }
  }
});

test('the measured room supports the full return route and nearby sightlines', t => {
  const home = [0,-.65];
  assert.deepEqual(padPath[0],home);
  assert.deepEqual(padPath.at(-1),home);
  assert.ok(padPath.includes(padView.point));
  const approaches = [[-1.6,-1.23,-1.6,0],[1.6,-1.23,1.6,0],[-1.6,-1.23,1.6,-1.23]];
  const enclosing = walls.concat(approaches.map(([x1,z1,x2,z2]) => ({x1,z1,x2,z2,r:.042})));
  const floor = deckGrid(enclosing,home,visitorRadius);
  assert.ok(!floor.leak && floor.pending.length>1000);
  const root = new Group();
  root.add(room);
  box(root,m.deck,0,-.05,-.615,3.20,.10,1.23);
  box(root,m.charcoal,0,3.129,-.615,3.20,.10,1.23);
  const survey = surveyServiceDeck(floor,0,3.19,root,new Group());
  assert.ok(!survey.missingBed && !survey.missingRoof && !survey.low && !survey.vertical.length,
    JSON.stringify(survey));
  for (const [z,first,last] of floor.spans()) {
    for (let x=first;x<=last;x++) {
      const overhead = hit(root,[x/10,.047,z/10],[0,1,0]);
      assert.ok(overhead?.point.y>=2.05,[x/10,z/10]);
    }
  }
  for (let i=1;i<padPath.length;i++) {
    const from = padPath[i-1], to = padPath[i];
    const motion = to.map((v,j) => v-from[j]);
    const [x,z] = resolve(from,motion,enclosing);
    assert.ok(Math.hypot(x-to[0],z-to[1])<1e-6,to);
  }
  const [x,z] = padView.point, [dx,dz] = padView.target.map((v,i)=>v-padView.point[i]);
  const overview = hit(room,[x,1.64,z],[dx,Math.tan(padView.pitch)*Math.hypot(dx,dz),dz]);
  assert.ok(overview?.point.z>3.80 && overview.point.y>1);
  const close = hit(room,[0,1.64,3.41],[0,.14,.43]);
  assert.equal(close?.object.material,m.glassDark);
  t.diagnostic(survey.checked+' reachable floor and headroom samples');
});
