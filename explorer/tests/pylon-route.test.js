import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {buildBridges} from '../src/bridges.js';
import {buildCore} from '../src/core.js';
import {lines,pylonRoute} from '../src/pylon-layout.js';
import {buildPylons} from '../src/pylons.js';
import {deck} from '../src/ring-layout.js';
import {materials,station} from '../src/station.js';

const V = (x, y, z) => new Vector3(x, y, z);
const body = new Box3(V(-1.425, -.16, -1.425), V(1.425, 2.66, 1.425));
const interval = .15;
const cellSize = 8;
const key = (x, y, z) => x + ',' + y + ',' + z;
const indexOf = n => Math.floor(n / cellSize);
const rounded = v => v.toArray().map(n => Number(n.toFixed(3)));

const stationModel = station();
stationModel.updateWorldMatrix(true, true);

function worldTriangles(mesh, transform, emit) {
  const {index, attributes: {position}} = mesh.geometry;
  const values = new Float64Array(position.count * 3);
  const point = V();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(transform).toArray(values, i * 3);
  }
  const a = V(), b = V(), c = V();
  const ids = index?.array;
  for (let i = 0; i < (ids?.length ?? position.count); i += 3) {
    a.fromArray(values, (ids ? ids[i] : i) * 3);
    b.fromArray(values, (ids ? ids[i + 1] : i + 1) * 3);
    c.fromArray(values, (ids ? ids[i + 2] : i + 2) * 3);
    emit(a, b, c);
  }
}

// The nominal closed shells give an independent containment check even if a
// carved station triangle leaves a hole. Slice each loft by height, then count
// distinct +X crossings in that section at the point's Y and Z.
function nominalShell(mesh) {
  mesh.geometry.computeBoundingBox();
  mesh.updateMatrix();
  const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix);
  const slices = new Map();
  worldTriangles(mesh, mesh.matrix, (a, b, c) => {
    const dy = b.y - a.y, dz = b.z - a.z;
    const ey = c.y - a.y, ez = c.z - a.z;
    const determinant = dy * ez - dz * ey;
    if (Math.abs(determinant) < 1e-9) return;
    const face = [Math.min(a.z,b.z,c.z), Math.max(a.z,b.z,c.z), Math.max(a.x,b.x,c.x),
      a.x, a.y, a.z, b.x - a.x, c.x - a.x, dy, dz, ey, ez, 1 / determinant];
    for (let i = indexOf(Math.min(a.y,b.y,c.y)); i <= indexOf(Math.max(a.y,b.y,c.y)); i++) {
      if (!slices.has(i)) slices.set(i, []);
      slices.get(i).push(face);
    }
  });
  return (x, y, z) => {
    if (x < bounds.min.x || y < bounds.min.y || z < bounds.min.z
        || x > bounds.max.x || y > bounds.max.y || z > bounds.max.z) return false;
    const hits = [];
    for (const face of slices.get(indexOf(y)) ?? []) {
      if (z < face[0]-1e-8 || z > face[1]+1e-8 || x >= face[2]) continue;
      const [, , , ax,ay,az,dx,ex,dy,dz,ey,ez,inv] = face;
      const yy = y - ay, zz = z - az;
      const u = (yy*ez - zz*ey)*inv, v = (dy*zz - dz*yy)*inv;
      if (u < -1e-7 || v < -1e-7 || u + v > 1 + 1e-7) continue;
      const crossing = ax + dx*u + ex*v;
      if (crossing > x && !hits.some(q => Math.abs(q - crossing) < 1e-5)) hits.push(crossing);
    }
    return hits.length % 2 === 1;
  };
}

const palette = materials();
const core = nominalShell(buildCore(palette).getObjectByName('Upper core pressure shell'));
const bridge = nominalShell(buildBridges(palette).getObjectByName('Crossover 1').children[0]);
const blade = nominalShell(buildPylons(palette).getObjectByName('Tapered curved hull'));

function cells(bounds, visit) {
  for(let x=indexOf(bounds.min.x);x<=indexOf(bounds.max.x);x++) {
    for(let y=indexOf(bounds.min.y);y<=indexOf(bounds.max.y);y++) {
      for(let z=indexOf(bounds.min.z);z<=indexOf(bounds.max.z);z++) visit(key(x,y,z));
    }
  }
}

function interpolate(leg, f) {
  if (leg.sample) return leg.sample(f);
  return Object.fromEntries(['x','y','z','angle'].map(k => [k, leg.start[k]+(leg.end[k]-leg.start[k])*f]));
}

function samples(line, toAxis) {
  const result = [], seen = new Set();
  // Each terminal-to-terminal trip concatenates these same directed legs.
  // Reverse yaw easing differs, so both directions need checking.
  for (const [from,to] of [[0,1],[1,0],[0,2],[2,0]]) {
    const trip = pylonRoute(line, from, to, true);
    trip.legs.forEach((leg, phase) => {
      const routeKey = JSON.stringify([leg.start,leg.end]);
      if (seen.has(routeKey)) return;
      seen.add(routeKey);
      const name = line.stops[from].name + ' → ' + line.stops[to].name
        + ' leg ' + (phase + 1) + (leg.sample ? ' (blade)' : leg.start.x === leg.end.x
          && leg.start.z === leg.end.z ? ' (shaft)' : ' (crossover)');
      const count = Math.max(1, Math.ceil(leg.length / interval));
      for (let i = 0; i <= count; i++) {
        const f = i / count;
        const pose = interpolate(leg, f);
        const foot = V(pose.x, pose.y + deck, pose.z);
        const origin = foot.clone().applyMatrix4(toAxis);
        const yaw = pose.angle - line.axis.angle;
        const extent = 1.425 * (Math.abs(Math.sin(yaw)) + Math.abs(Math.cos(yaw)));
        const bounds = new Box3(V(origin.x-extent, origin.y+body.min.y, origin.z-extent),
          V(origin.x+extent, origin.y+body.max.y, origin.z+extent));
        result.push({name, f, foot, origin, yaw, bounds, worldYaw: pose.angle});
      }
    });
  }
  return result;
}

function getFaces(toAxis, sweep) {
  const grid = new Map(), bounds = new Box3();
  for (const {bounds: region} of sweep) {
    bounds.union(region);
    cells(region, id => { if (!grid.has(id)) grid.set(id, []); });
  }
  const triBounds = new Box3();
  stationModel.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const transform = toAxis.clone().multiply(mesh.matrixWorld);
    if (!bounds.intersectsBox(mesh.geometry.boundingBox.clone().applyMatrix4(transform))) return;
    const names = [];
    for (let p=mesh; p && p !== stationModel; p=p.parent) {
      if (p.name) names.unshift(p.name);
    }
    const name = names.join(' / ');
    worldTriangles(mesh, transform, (a,b,c) => {
      triBounds.setFromPoints([a,b,c]);
      if (!bounds.intersectsBox(triBounds)) return;
      let face;
      cells(triBounds, id => {
        if (!grid.has(id)) return;
        face ??= {triangle: new Triangle(a.clone(),b.clone(),c.clone()), bounds: triBounds.clone(), name, stamp: -1};
        grid.get(id).push(face);
      });
    });
  });
  return grid;
}

function carReport(sample) {
  const bounds = body.clone().applyMatrix4(new Matrix4().makeRotationY(sample.worldYaw).setPosition(sample.foot));
  return {phase: sample.name, fraction: Number(sample.f.toFixed(4)), feet: rounded(sample.foot),
    yaw: Number(sample.worldYaw.toFixed(4)), carAabb: [rounded(bounds.min), rounded(bounds.max)]};
}

function fits(sample) {
  const c = Math.cos(sample.yaw), s = Math.sin(sample.yaw);
  for (const h of [body.min.y, 1.25, body.max.y]) {
    for (const u of [body.min.x,0,body.max.x]) for (const d of [body.min.z,0,body.max.z]) {
      const x = sample.origin.x + c*u+s*d, y = sample.origin.y + h, z = sample.origin.z - s*u+c*d;
      if (!(core(x,y,z) || bridge(x,y,z) || (y >= 0 ? blade(x,y,z) : blade(x,-y,-z)))) {
        return V(x,y,z);
      }
    }
  }
  return null;
}

for (const line of lines) {
  test('Pylon ' + line.number + ' cars stay within the exterior in both directions', () => {
    const toAxis = new Matrix4().makeRotationY(-line.axis.angle);
    const toStation = toAxis.clone().invert();
    const sweep = samples(line,toAxis);
    assert.ok(sweep.length > 10000);
    const grid = getFaces(toAxis,sweep);
    const warnings = new Map();
    let collisions = 0, escapes = 0;
    const collisionBounds = new Map();
    const cTri = new Triangle(), transform = new Matrix4();
    sweep.forEach((sample, i) => {
      const outside = fits(sample);
      if (outside) {
        escapes++;
        if (!warnings.has('Outside nominal shell ' + sample.name)) {
          warnings.set('Outside nominal shell ' + sample.name,
            {...carReport(sample), outside: rounded(outside.applyMatrix4(toStation))});
        }
      }
      transform.makeRotationY(sample.yaw).setPosition(sample.origin).invert();
      let hit;
      cells(sample.bounds, id => {
        for (const face of grid.get(id)) {
          if (face.stamp === i) continue;
          face.stamp = i;
          if (!sample.bounds.intersectsBox(face.bounds)) continue;
          cTri.copy(face.triangle);
          for (const v of [cTri.a,cTri.b,cTri.c]) v.applyMatrix4(transform);
          if (!body.intersectsTriangle(cTri)) continue;
          hit = true;
          const reportKey = sample.name + ' / ' + face.name;
          if (!warnings.has(reportKey)) warnings.set(reportKey, {
            ...carReport(sample), mesh: face.name, triangle: [face.triangle.a,face.triangle.b,face.triangle.c]
              .map(v => rounded(v.clone().applyMatrix4(toStation))),
          });
        }
      });
      if (hit) {
        collisions++;
        if (!collisionBounds.has(sample.name)) collisionBounds.set(sample.name,new Box3());
        collisionBounds.get(sample.name).union(sample.bounds);
      }
    });
    assert.equal(collisions + escapes, 0,
      collisions + ' exterior collisions and ' + escapes + ' outside samples out of ' + sweep.length
      + '\n' + [...collisionBounds].map(([phase,bounds]) => JSON.stringify({phase,
        pylonAxisBounds: [rounded(bounds.min), rounded(bounds.max)]})).join('\n')
      + '\n' + [...warnings.values()].slice(0,12).map(report => JSON.stringify(report)).join('\n'));
    console.log('Pylon', line.number, 'car poses checked', sweep.length);
  });
}
