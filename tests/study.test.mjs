import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faces, parts, wavefront } from '../src/model.mjs';
import { plate, assembly, slice } from '../src/plate.mjs';
import { measureCamera } from '../measurement/measure.mjs';
import { cut } from '../measurement/profiles.mjs';
import { edgePaths } from '../measurement/edges.mjs';

test('the checked-in OBJ and illustration rebuild from the same input', () => {
  const file = name => readFileSync(new URL('../models/' + name, import.meta.url), 'utf8');
  assert.equal(wavefront(), file('jaws.obj'));
  assert.equal(plate(), file('jaws.svg'));
});

test('each OBJ group is independently indexed and all triangles have area', () => {
  let base = 0, count = 0, groups = 0, triangles = 0;
  for (const line of wavefront().trim().split('\n')) {
    const [tag, ...fields] = line.split(' ');
    if (tag === 'o') { groups++; base = count; }
    if (tag === 'v') {
      count++;
      assert.equal(fields.length, 3);
      assert(fields.every(n => Number.isFinite(Number(n))));
    }
    if (tag === 'f') {
      triangles++;
      assert.equal(new Set(fields).size, 3);
      for (const i of fields.map(Number)) assert(Number.isInteger(i) && i > base && i <= count);
    }
  }
  assert.deepEqual([groups, count, triangles], [6, 228, 408]);
  assert(faces.every(({ n }) => Math.abs(Math.hypot(...n) - 1) < 1e-9));
});

test('flanks meet their caps, and the two jaws leave the centre open', () => {
  for (const sign of [-1, 1]) {
    const side = parts.filter(p => Math.sign(p.vertices[0][2]) === sign);
    assert.equal(side.length, 3);
    assert(side.every(p => p.vertices.every(v => sign * v[2] > 0)));
    const [flank, nose] = side;
    assert.deepEqual(flank.vertices.slice(40, 48), nose.vertices.slice(0, 8));
    const edges = new Map();
    for (const { vertices, triangles } of side) {
      for (const t of triangles) {
        for (let i = 0; i < 3; i++) {
          const a = vertices[t[i]].join(','), b = vertices[t[(i + 1) % 3]].join(',');
          const key = [a, b].sort().join('/');
          const directions = edges.get(key) ?? [];
          directions.push(a < b ? 1 : -1);
          edges.set(key, directions);
        }
      }
    }
    for (const values of edges.values()) assert.deepEqual(values.sort(), [-1, 1]);
  }
});

test('edges come from the visible surface and sections intersect actual triangles', () => {
  assert(assembly().area > 100000);
  assert.equal(slice().length, 166);
  const triangle = [[0,0,0], [2,0,0], [0,2,0]];
  assert.deepEqual(cut(triangle, 0, 1), [[1,0,0], [1,1,0]]);
  assert.equal(cut(triangle, 0, 3), null);
  assert.deepEqual(edgePaths(new Float32Array(32 * 32), 32, 32).strokes, [0,0,0]);
});

test('held-out reprojection errors stay separate from fitted landmarks', () => {
  const fit = [{ point: [0,0,-5], observed: [100,50], projected: [100,50] }];
  const held = [{ point: [1,0,-5], observed: [143,54], projected: [140,50], label: 'rib' }];
  const camera = {
    eye: [0,0,0], axes: [[1,0,0],[0,1,0],[0,0,1]], lens: 36, shift: [0,0],
    reference: { dimensions: [200,100], fit, held_out: held }
  };
  assert.deepEqual(measureCamera(camera), { fit: 0, held: 5, heldPoints: ['rib'] });
});
