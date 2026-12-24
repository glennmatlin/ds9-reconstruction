import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Raycaster,Vector3} from 'three';
import {lookout,sightAngles} from '../src/lookout-band.js';
import {buildOperationsShoulderPreview} from '../src/operations-shoulder.js';
import {materials} from '../src/station.js';
import profile from '../src/operations-shoulder-profile.json' with {type: 'json'};
import {frame} from '../src/transport.js';
import {cy,paneRadius,promenadePanes} from '../src/window-frames.js';

function radial(radius, angle, height) {
  return new Vector3(radius * Math.cos(angle), height, radius * Math.sin(angle));
}

test('the browser shoulder keeps the existing upper and lower gallery sightlines open', t => {
  const preview = new Group();
  buildOperationsShoulderPreview(preview, materials());
  preview.updateMatrixWorld(true);
  const centers = sightAngles.flatMap(row => row.map(
    angle => radial(lookout.radius, angle, lookout.eye)
  ));
  for (const {angle, cx} of promenadePanes) {
    const r = Math.sqrt(paneRadius(cy) ** 2 - cx ** 2);
    const c = Math.cos(angle), s = Math.sin(angle);
    centers.push(new Vector3(c * cx + s * r, frame.deck + cy, c * r - s * cx));
  }
  assert.equal(centers.length, 100);
  const ray = new Raycaster();
  ray.far = 65;
  let count = 0;
  for (const center of centers) {
    const angle = Math.atan2(center.z, center.x);
    for (const yaw of [-20, 0, 20]) {
      for (const pitch of [-6, 0, 10, 25, 45]) {
        const direction = radial(1, angle + yaw * Math.PI / 180, Math.tan(pitch * Math.PI / 180)).normalize();
        ray.set(center.clone().addScaledVector(direction, .12), direction);
        assert.equal(ray.intersectObjects(preview.children, false).length, 0, ray.ray.origin.toArray());
        count++;
      }
    }
  }
  t.diagnostic(count + ' open paths from existing pane centers');
});

test('preview rails preserve both clipped ends of every louver and seam', t => {
  const preview = new Group();
  buildOperationsShoulderPreview(preview, materials());
  const parts = preview.children.filter(part => part.name.startsWith('Pressure wall '));
  const runs = [...profile.wallLouverRuns, ...profile.wallSeamRuns];
  assert.equal(profile.schema, 2);
  assert.equal(parts.length, 216);
  assert.equal(parts.length, runs.length);
  const vertex = new Vector3();
  let checked = 0;
  for (const [index, part] of parts.entries()) {
    const {rings} = runs[index];
    const points = part.geometry.attributes.position;
    for (const end of [rings[0], rings.at(-1)]) {
      for (let k = 0; k < end.length; k += 3) {
        const expected = new Vector3().fromArray(end, k);
        let error = Infinity;
        for (let i = 0; i < points.count; i++) {
          vertex.fromBufferAttribute(points, i);
          error = Math.min(error, vertex.distanceTo(expected));
        }
        assert.ok(error < .00003, part.name + ' run ' + index + ' end error ' + error);
        checked++;
      }
    }
  }
  assert.equal(checked, 2592);
  t.diagnostic(checked + ' clipped end vertices at gallery openings');
});
