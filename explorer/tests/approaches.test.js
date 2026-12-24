import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {interior} from '../src/interior.js';
import {eastDoor,eastPath,eastRun,westDoor,westPath,westRun} from '../src/promenade-plan.js';
import {materials} from '../src/station.js';
import {visitorRadius} from '../src/walk.js';

const geo = interior();
for (const door of geo.roomDoors) door.move(1);
geo.root.updateWorldMatrix(true, true);

const V = (x, y, z) => new Vector3(x, y, z);
const slice = 0.002;

function probe(label, [x, z], [endX, endZ], y, halfWidth) {
  const length = Math.hypot(endX - x, endZ - z);
  const c = (endX - x) / length, s = (endZ - z) / length;
  const local = new Matrix4().set(c, 0, s, -c*x-s*z, 0, 1, 0, 0,
    -s, 0, c, s*x-c*z, 0, 0, 0, 1);
  const box = new Box3(V(0, y - slice, -halfWidth), V(length, y + slice, halfWidth));
  const bounds = box.clone().applyMatrix4(local.clone().invert());
  return {label, local, box, bounds};
}

function doorway(label, [a, b], widths) {
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
  const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[1] - a[1]) / width, dz = (a[0] - b[0]) / width;
  return widths.map(([height, clear]) => probe(label,
    [x - dx*.35, z - dz*.35], [x + dx*.35, z + dz*.35], height, clear/2));
}

function walk(label, path) {
  return path.slice(1).flatMap((point, i) => [0.25, 1.02, 1.64, 2.01, 2.25].map(y =>
    probe(label + ' leg ' + (i + 1), path[i], point, y, visitorRadius)));
}

// Intersect the probe boxes with real rendered triangles. The narrow horizontal
// slices include vertical jamb and wall faces, which a downward ray can miss.
function ensureClear(checks) {
  const toRoom = geo.root.matrixWorld.clone().invert();
  const triangle = new Triangle();
  const a = V(), b = V(), c = V();
  const point = V();
  const triBox = new Box3();
  geo.root.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const {geometry} = mesh;
    const toWorld = toRoom.clone().multiply(mesh.matrixWorld);
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const roomBounds = geometry.boundingBox.clone().applyMatrix4(toWorld);
    const possible = checks.filter(check => check.bounds.intersectsBox(roomBounds));
    if (!possible.length) return;
    const {index, attributes: {position}} = geometry;
    const positions = new Float64Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(toWorld).toArray(positions, i*3);
    }
    const ids = index?.array;
    for (let i = 0; i < (ids?.length ?? position.count); i += 3) {
      a.fromArray(positions, (ids ? ids[i] : i)*3);
      b.fromArray(positions, (ids ? ids[i+1] : i+1)*3);
      c.fromArray(positions, (ids ? ids[i+2] : i+2)*3);
      triBox.setFromPoints([a,b,c]);
      for (const {label, local, box, bounds} of possible) {
        if (!bounds.intersectsBox(triBox)) continue;
        triangle.set(a,b,c);
        for (const vertex of [triangle.a, triangle.b, triangle.c]) vertex.applyMatrix4(local);
        if (box.intersectsTriangle(triangle)) {
          assert.fail(label + ' is obstructed at y=' + ((box.min.y + box.max.y)/2).toFixed(2)
            + ' by ' + [mesh.parent.name, mesh.name, mesh.material.name].filter(Boolean).join(' / ')
            + ' near local [' + triangle.getMidpoint(point).applyMatrix4(local.clone().invert())
              .toArray().map(n => n.toFixed(2)).join(', ') + ']');
        }
      }
    }
  });
}

test('both Promenade approaches and their four openings clear the rendered walls', () => {
  const market = [[.25, 1.5], [1.64, 1.5], [2.05, 1.4], [2.25, 1.30]];
  const school = [[.25, 2.45], [1.64, 2.45], [2.05, 2.4], [2.25, 2.30]];
  const arcade = [[.25, 3.0], [1.64, 3.0], [2.05, 2.85], [2.25, 2.70]];
  ensureClear([
    ...walk('Market passage', eastPath), ...walk('School passage', westPath),
    ...doorway('Stage 17 to Market', eastDoor, market),
    ...doorway('Stage 17 to School', westDoor, school),
    ...doorway('Market to circuit', eastRun.slice(5, 7), arcade),
    ...doorway('School to circuit', westRun.slice(3, 5), arcade),
  ]);
});

test('the concourse, tenants and four gallery linings fit inside the upper-core hull', () => {
  const core = buildCore(materials());
  core.updateWorldMatrix(true, true);
  const shell = core.getObjectByName('Upper core pressure shell');
  assert.ok(shell, 'The upper core pressure shell is missing');
  const toShell = shell.matrixWorld.clone().invert();
  const {points, segments, phiLength} = shell.geometry.parameters;
  const maxRadius = y => {
    let radius = -Infinity;
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      if (y < Math.min(a.y,b.y) || y > Math.max(a.y,b.y)) continue;
      const r = a.y === b.y ? Math.max(a.x,b.x) : a.x + (b.x-a.x)*(y-a.y)/(b.y-a.y);
      radius = Math.max(radius,r);
    }
    return radius * Math.cos(phiLength / (2*segments));
  };

  // The apothem is a conservative limit at any angle around the core.
  const bays = ['Promenade architecture', 'Garden court', 'Observation hall', 'Exchange gallery'];
  for (const name of ['MARKET approach', 'SCHOOL approach', 'Promenade circuit', 'Schoolroom', 'Garak’s Clothiers', ...bays]) {
    const section = geo.root.getObjectByName(name);
    assert.ok(section, 'Missing ' + name);
    let gap = Infinity, offender;
    section.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const transform = toShell.clone().multiply(mesh.matrixWorld);
      const {position} = mesh.geometry.attributes;
      const p = V();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position,i).applyMatrix4(transform);
        if (bays.includes(name)) {
          // The Ops landings are in a different part of the pressure vessel.
          if (position.getY(i)>10) continue;
          // Only the flared reveal passes through the shell to the outer glazing.
          const x = position.getX(i), y = position.getY(i);
          if (position.getZ(i)>6 && mesh.material.name==='Brushed pewter' &&
            [-10.49,0,10.49].some(c=>Math.hypot((x-c)/2,(y-5.1)/2.67)<1.001)) continue;
        }
        const clearance = maxRadius(p.y) - Math.hypot(p.x,p.z);
        if (clearance < gap) {
          gap = clearance;
          offender = p.toArray().map(n => n.toFixed(2));
        }
      }
    });
    assert.ok(Number.isFinite(gap) && gap >= 0.05, name + ' reaches the hull near '
      + JSON.stringify(offender) + ' (margin ' + gap.toFixed(2) + ' m)');
  }
});
