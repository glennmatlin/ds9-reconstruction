import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BackSide, Box3, BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, Ray, Vector3,
} from 'three';
import {depth,panes} from '../src/housing-plan.js';
import {locate} from '../src/ring-layout.js';

const cellSize = 4;
const tolerance = 1e-5;
const skinTolerance = .35;
const innerHalf = [1.08, .94];
const outerHalf = [.98, .83];
const samples = [[0, 0], [-.21, 0], [.21, 0], [0, -.24], [0, .24],
  [-.87, -.87], [-.87, .87], [.87, -.87], [.87, .87]];

function windowProbe(pane, index, [u, v], skinPoint) {
  const { room, side, theta, y } = pane;
  const [x, z] = locate(room.pose, pane.u + side * u * innerHalf[0], depth);
  const wall = new Vector3(x, y + v * innerHalf[1], z);
  const skin = new Vector3(...skinPoint(side, theta, u * outerHalf[0], y + v * outerHalf[1]));
  const outside = Math.hypot(skin.x, skin.z) - Math.hypot(wall.x, wall.z);
  assert.ok(outside * side > 0, 'Skin is on the wrong side of the wall for ' + room.id);
  const heading = skin.clone().sub(wall).normalize();
  return {
    pane: index, room: room.id, side, theta, sample: [u, v], skin,
    start: wall.clone().addScaledVector(heading, -.95),
    end: skin.clone().addScaledVector(heading, 2),
  };
}

class WindowBuckets {
  rows = new Map();
  bounds = new Box3();

  constructor(probes) {
    const bounds = new Box3();
    for (const probe of probes) {
      bounds.setFromPoints([probe.start, probe.end]).expandByScalar(tolerance);
      this.bounds.union(bounds);
      probe.buckets = [];
      this.range(bounds, (y, x, z) => {
        const row = this.rows.get(y) ?? new Map();
        this.rows.set(y, row);
        const column = row.get(x) ?? new Map();
        row.set(x, column);
        const bucket = column.get(z) ?? [];
        column.set(z, bucket);
        probe.buckets.push(bucket);
      });
    }
  }

  range(bounds, visit) {
    const cell = coordinate => Math.floor(coordinate / cellSize);
    const { min, max } = bounds;
    for (let y = cell(min.y); y <= cell(max.y); y++) {
      for (let x = cell(min.x); x <= cell(max.x); x++) {
        for (let z = cell(min.z); z <= cell(max.z); z++) visit(y, x, z);
      }
    }
  }

  insert(a, b, c, material, label, bounds) {
    if (!this.bounds.intersectsBox(bounds)) return;
    bounds.intersect(this.bounds);
    const cell = coordinate => Math.floor(coordinate / cellSize);
    const { min, max } = bounds;
    let triangle;
    // Iterate only columns that the finite sight lines actually use.
    for (let y = cell(min.y); y <= cell(max.y); y++) {
      const row = this.rows.get(y);
      if (!row) continue;
      for (let x = cell(min.x); x <= cell(max.x); x++) {
        const column = row.get(x);
        if (!column) continue;
        for (let z = cell(min.z); z <= cell(max.z); z++) {
          const bucket = column.get(z);
          if (!bucket) continue;
          triangle ??= { a: a.clone(), b: b.clone(), c: c.clone(), material, label };
          bucket.push(triangle);
        }
      }
    }
  }

  scan(root) {
    root.updateWorldMatrix(true, true);
    const bounds = new Box3(), a = new Vector3(), b = new Vector3(), c = new Vector3();
    const point = new Vector3();
    root.traverseVisible(mesh => {
      if (!mesh.isMesh || !mesh.geometry.attributes.position) return;
      const geo = mesh.geometry;
      geo.boundingBox ?? geo.computeBoundingBox();
      if (!this.bounds.intersectsBox(bounds.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld))) return;
      const { index, attributes: { position }, drawRange } = geo;
      const count = index?.count ?? position.count;
      const groups = Array.isArray(mesh.material) ? geo.groups : [{ start: 0, count, materialIndex: 0 }];
      const positions = new Float64Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(positions, 3 * i);
      }
      for (const group of groups) {
        const material = Array.isArray(mesh.material) ? mesh.material[group.materialIndex] : mesh.material;
        if (!material?.visible || (material.transparent && material.opacity === 0)) continue;
        const names = [material.name];
        for (let part = mesh; part; part = part.parent) if (part.name) names.unshift(part.name);
        const label = names.filter(Boolean).join(' / ');
        const first = Math.max(drawRange.start, group.start);
        const last = Math.min(count, drawRange.start + drawRange.count, group.start + group.count);
        for (let i = first; i + 2 < last; i += 3) {
          a.fromArray(positions, 3 * (index ? index.getX(i) : i));
          b.fromArray(positions, 3 * (index ? index.getX(i + 1) : i + 1));
          c.fromArray(positions, 3 * (index ? index.getX(i + 2) : i + 2));
          bounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
          this.insert(a, b, c, material, label, bounds);
        }
      }
    });
  }
}

function probeHits(probe) {
  const delta = probe.end.clone().sub(probe.start);
  const length = delta.length();
  const dir = delta.divideScalar(length);
  const outward = new Ray(probe.start, dir);
  const inward = new Ray(probe.end, dir.clone().negate());
  const bothWays = [
    { direction: 'outward', ray: outward, glass: null, solid: null },
    { direction: 'inward', ray: inward, glass: null, solid: null },
  ];
  const point = new Vector3(), seen = new Set();
  for (const bucket of probe.buckets) for (const triangle of bucket) {
    if (seen.has(triangle)) continue;
    seen.add(triangle);
    const { a, b, c, material, label } = triangle;
    const isGlass = material.transparent && material.opacity < 1;
    for (const hit of bothWays) {
      const culled = isGlass && material.side !== DoubleSide;
      const collision = isGlass && material.side === BackSide
        ? hit.ray.intersectTriangle(c, b, a, culled, point)
        : hit.ray.intersectTriangle(a, b, c, culled, point);
      if (!collision) continue;
      const distance = point.distanceTo(hit.ray.origin);
      if (distance > length + tolerance) continue;
      if (isGlass) {
        const gap = point.distanceTo(probe.skin);
        if (!hit.glass || gap < hit.glass.gap) {
          hit.glass = { label, gap, material: material.name, point: point.toArray() };
        }
      } else if (!hit.solid || distance < hit.solid.distance) {
        hit.solid = { label, distance, point: point.toArray() };
      }
    }
  }
  return bothWays;
}

const concise = point => point.map(number => Number(number.toFixed(3)));

function inspectWindows(probes) {
  let failed = 0;
  const examples = [];
  for (const probe of probes) for (const { direction, glass, solid } of probeHits(probe)) {
    const missingGlass = glass?.material !== 'Habitat residential glazing' || glass.gap > skinTolerance;
    if (!solid && !missingGlass) continue;
    failed++;
    if (examples.length >= 10) continue;
    examples.push({
      room: probe.room, pane: probe.pane, theta: Number(probe.theta.toFixed(5)),
      side: probe.side, sample: probe.sample, direction,
      expectedSkin: concise(probe.skin.toArray()),
      glass: glass ? { surface: glass.label, point: concise(glass.point) } : null,
      solid: solid ? { surface: solid.label, point: concise(solid.point) } : null,
    });
  }
  return { failed, examples };
}

test('all 2264 Habitat windows clear room returns, the hull and crossovers in both directions', async t => {
  assert.equal(panes.length, 2264);
  assert.ok(panes.some(pane => pane.side === 1) && panes.some(pane => pane.side === -1));
  const [{ skinPoint }, { station }] = await Promise.all([
    import('../src/residential-skin.js'), import('../src/station.js'),
  ]);
  const probes = panes.flatMap((pane, i) => samples.map(sample => windowProbe(pane, i, sample, skinPoint)));
  const buckets = new WindowBuckets(probes);
  buckets.scan(station());
  const {interior}=await import('../src/interior.js');
  buckets.scan(interior().network.housing.root);
  const report = inspectWindows(probes);
  assert.equal(report.failed, 0, JSON.stringify(report.examples, null, 2));
  t.diagnostic((2 * probes.length).toLocaleString('en-US') + ' directed sight lines across ' + panes.length + ' windows');
});

test('window sight lines recognize two-sided glass and flag an opaque crossover behind it', () => {
  const hull = new Group();
  const pane = new Mesh(new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ transparent: true, opacity: .12, side: DoubleSide }));
  const crossing = new Group();
  crossing.name = 'Crossover';
  crossing.position.set(3.98, 0, 1);
  hull.add(pane, crossing);
  pane.position.x = 3.98;
  const sample = {
    start: new Vector3(3.98, 0, -1),
    end: new Vector3(3.98, 0, 2),
    skin: new Vector3(3.98, 0, 0),
  };
  const clear = new WindowBuckets([sample]);
  clear.scan(hull);
  assert.ok(probeHits(sample).every(hit => hit.glass?.gap === 0 && !hit.solid));
  const panel = new Mesh(new BoxGeometry(.3, .3, .08), new MeshBasicMaterial());
  crossing.add(panel);
  const blocked = new WindowBuckets([sample]);
  blocked.scan(hull);
  assert.ok(probeHits(sample).every(hit => hit.glass && hit.solid?.label.includes(crossing.name)));
});
