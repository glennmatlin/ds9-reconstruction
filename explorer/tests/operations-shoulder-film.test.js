import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {lookout,sightAngles} from '../src/lookout-band.js';
import {shoulder,shoulderName} from '../src/operations-shoulder.js';
import {materials} from '../src/station.js';
import {frame} from '../src/transport.js';
import {cy,paneRadius,promenadePanes} from '../src/window-frames.js';
import film from './operations-shoulder-film-samples.json' with {type:'json'};

const core = buildCore(materials());
core.updateMatrixWorld(true);
const shared = core.getObjectByName(shoulderName);

function meshes(group) {
  const result = [];
  group.traverse(part => {if (part.isMesh) result.push(part);});
  return result;
}

const xyz = (r, a, h) => new Vector3(r*Math.cos(a), h, r*Math.sin(a));
const samples = group => meshes(group).flatMap(part => {
  const position = part.geometry.attributes.position;
  return Array.from({length:position.count}, (_, i) => new Vector3()
    .fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld));
});

// A glTF y-up point (x,y,z) imports to Blender as (x,-z,y). Test the
// inverse on samples recorded from the actual film mesh, before any
// changes to this JavaScript generator.
test('all seven shoulder families agree with real Blender vertex samples', t => {
  assert.deepEqual(Object.keys(film).sort(),
    ['bevels', 'covers', 'grilles', 'plating', 'rim', 'wall', 'wallSeams']);
  const step = .002;
  const key = (x, y, z) => [x, y, z].join(',');
  for (const [kind, saved] of Object.entries(film)) {
    assert.ok(saved.blenderLocal.length >= 300, kind + ' samples missing');
    const bins = new Map();
    for (const point of samples(shared.getObjectByName(kind))) {
      const bucket = key(...point.toArray().map(v => Math.floor(v / step)));
      if (!bins.has(bucket)) bins.set(bucket, []);
      bins.get(bucket).push(point);
    }
    let maximum = 0;
    for (const [x, y, z] of saved.blenderLocal) {
      const target = new Vector3(x, z, -y);
      const [a, b, c] = target.toArray().map(v => Math.floor(v / step));
      let closest = Infinity;
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          for (let k = -1; k <= 1; k++) {
            for (const p of bins.get(key(a+i, b+j, c+k)) ?? []) {
              closest = Math.min(closest, target.distanceTo(p));
            }
          }
        }
      }
      maximum = Math.max(maximum, closest);
      assert.ok(closest < .00014, kind + ' ' + target.toArray() + ' differs by ' + closest);
    }
    t.diagnostic(kind + ' ' + saved.blenderLocal.length + ' checks, max ' + maximum.toFixed(6) + ' m');
  }
});

test('the authored upper and lower glazing directions stay free of new shoulder structure', t => {
  const positions = sightAngles.flatMap(row => row.map(angle => xyz(lookout.radius, angle, lookout.eye)));
  for (const {angle, cx} of promenadePanes) {
    const r = Math.sqrt(paneRadius(cy)**2 - cx**2);
    const c = Math.cos(angle), s = Math.sin(angle);
    positions.push(new Vector3(c*cx+s*r, frame.deck+cy, c*r-s*cx));
  }
  assert.equal(positions.length,100);
  const parts = meshes(shared);
  const ray = new Raycaster();
  let checked = 0;
  for (const position of positions) {
    const r = Math.hypot(position.x, position.z);
    const phi = Math.atan2(position.z, position.x);
    assert.ok(r > 60);
    for (const yaw of [-20, 0, 20]) {
      for (const inclination of [-6, 0, 10, 25, 45]) {
        const angle = phi + yaw*Math.PI/180;
        const direction = xyz(1, angle, Math.tan(inclination*Math.PI/180)).normalize();
        const start = position.clone().addScaledVector(direction,.12);
        ray.set(start,direction);
        ray.far = 65;
        assert.equal(ray.intersectObjects(parts, false).length, 0, start.toArray());
        checked++;
      }
    }
  }
  t.diagnostic(checked + ' rays through the existing pane centers');
});

test('each dressing has a physically supported foot above the existing plate', t => {
  const ray = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const phase = shoulder.first, pitch = Math.PI * 2 / shoulder.panels;
  const bevels = meshes(shared.getObjectByName('bevels'));
  const plates = meshes(shared.getObjectByName('plating')).filter(o => o.name === 'Cast shoulder panel');
  let count = 0;
  for (let bay = 0; bay < shoulder.panels; bay++) {
    for (const side of [-1, 1]) {
      const angle = phase + (bay + .5) * pitch + side * .0064;
      for (const [r,h] of [[82,67],[99,67],[116,63],[126,52],[133,47],[137,43]]) {
        ray.set(xyz(r,angle,h),down);
        const [above] = ray.intersectObjects(plates,false);
        const foot = ray.intersectObjects(bevels,false);
        assert.ok(above && foot.length >= 2, 'Unseated edge');
        assert.ok(foot[0].point.y > above.point.y && foot.at(-1).point.y < above.point.y);
        count++;
      }
    }
  }
  t.diagnostic(count + ' mounted sections');
});

test('all castings retain closed, outward-facing shells after batching preparation', t => {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
  const vertexKey = (position, i) => [
    position.getX(i), position.getY(i), position.getZ(i),
  ].map(v => Math.round(v * 100000)).join(',');
  const parts = meshes(shared);
  let smallest = Infinity;
  for (const part of parts) {
    const {index, attributes:{position}} = part.geometry;
    const edges = new Set();
    let volume = 0;
    for (let i = 0; i < index.count; i += 3) {
      const face = [index.getX(i), index.getX(i+1), index.getX(i+2)];
      for (let j = 0; j < 3; j++) {
        const u = vertexKey(position,face[j]);
        const v = vertexKey(position,face[(j+1)%3]);
        const edge = u + '/' + v, back = v + '/' + u;
        assert.ok(u !== v && !edges.has(edge), 'Invalid triangle on ' + part.name);
        if (!edges.delete(back)) edges.add(edge);
      }
      a.fromBufferAttribute(position,face[0]);
      b.fromBufferAttribute(position,face[1]);
      c.fromBufferAttribute(position,face[2]);
      volume += a.dot(n.crossVectors(b,c)) / 6;
    }
    assert.equal(edges.size,0,'Open shell on ' + part.name);
    assert.ok(volume>0,'Inward shell on ' + part.name);
    smallest = Math.min(smallest,volume);
  }
  t.diagnostic(parts.length+' oriented shells, minimum '+smallest.toFixed(3)+' cubic metres');
});
