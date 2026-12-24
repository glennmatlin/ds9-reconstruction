import {Box3,Vector3} from 'three';

const scale = 10;
const floorBand = 0.045;
const standing = 2;
const epsilon = 1e-5;
const cellReach = 0.5 + epsilon;
const footClearance = 0.08;
const verticalHeight = 0.20;

function spanSamples(floor, heightAt, riseAt, maxRise) {
  const rows = new Map();
  const ordered = [...floor.spans()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let offset = 0, minX = Infinity, maxX = -Infinity;
  for (const [z, first, last] of ordered) {
    if (!rows.has(z)) rows.set(z, []);
    rows.get(z).push({ first, last, offset });
    offset += last - first + 1;
    minX = Math.min(minX, first);
    maxX = Math.max(maxX, last);
  }
  return {
    rows, minX, maxX, minZ: ordered[0][0], maxZ: ordered.at(-1)[0],
    bed: new Float32Array(offset).fill(-Infinity),
    roof: new Float32Array(offset).fill(Infinity),
    bedPart: new Uint32Array(offset),
    roofPart: new Uint32Array(offset),
    labels: ['no surface'], heightAt, riseAt, maxRise,
    vertical: new Map(),
  };
}

function meshLabel(mesh, root) {
  const path = [];
  for (let node = mesh; node; node = node.parent) {
    if (node.name) path.unshift(node.name);
    if (node === root) break;
  }
  return [...path, mesh.material?.name].filter(Boolean).join(' / ') || mesh.type;
}

const rounded = value => Number(value.toFixed(3));

function clipToCell(triangle, x, z) {
  let polygon = triangle;
  for (const [axis, edge, sign] of [
    [0, x - cellReach, -1], [0, x + cellReach, 1],
    [2, z - cellReach, -1], [2, z + cellReach, 1],
  ]) {
    const inside = [];
    let a = polygon.at(-1), da = (a[axis] - edge) * sign;
    for (const b of polygon) {
      const db = (b[axis] - edge) * sign;
      if ((da > 0) !== (db > 0)) {
        const t = da / (da - db);
        inside.push(a.map((value, i) => value + t * (b[i] - value)));
      }
      if (db <= 0) inside.push(b);
      a = b;
      da = db;
    }
    if (!inside.length) return [];
    polygon = inside;
  }
  return polygon;
}

// Projected wall triangles can be too thin to hit a sample center. Check
// their area inside the cell square for a sustained standing-height intrusion.
function probeWall(grid, triangle, label, y) {
  if (grid.vertical.has(label)) return;
  const xs = triangle.map(point => point[0]);
  const zs = triangle.map(point => point[2]);
  const left = Math.max(grid.minX, Math.ceil(Math.min(...xs) - cellReach));
  const right = Math.min(grid.maxX, Math.floor(Math.max(...xs) + cellReach));
  const near = Math.max(grid.minZ, Math.ceil(Math.min(...zs) - cellReach));
  const far = Math.min(grid.maxZ, Math.floor(Math.max(...zs) + cellReach));
  if (left > right || near > far) return;
  for (let z = near; z <= far; z++) {
    for (const { first, last } of grid.rows.get(z) ?? []) {
      if (first > right) break;
      for (let x = Math.max(first, left); x <= Math.min(last, right); x++) {
        const heights = clipToCell(triangle, x, z).map(point => point[1]);
        const px = x / scale, pz = z / scale;
        const rise = grid.riseAt?.(px, pz) ?? 0;
        const low = Math.max(rise + footClearance, Math.min(...heights));
        const body = grid.heightAt?.([px, pz]) ?? standing;
        const high = Math.min(rise + body + floorBand, Math.max(...heights));
        if (high - low < verticalHeight - epsilon) continue;
        grid.vertical.set(label, {
          surface: grid.labels[label],
          point: [px, rounded(y + rise), pz],
          triangle: triangle.map(([x, h, z]) => [rounded(x / scale), rounded(h + y), rounded(z / scale)]),
        });
        return;
      }
    }
  }
}

function paint(mesh, grid, y, roofLimit, label, exterior) {
  const { index, attributes: { position } } = mesh.geometry;
  const points = new Float64Array(position.count * 3);
  const world = new Vector3();
  for (let i = 0; i < position.count; i++) {
    world.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    points[3 * i] = world.x * scale;
    points[3 * i + 1] = world.y - y;
    points[3 * i + 2] = world.z * scale;
  }
  const { rows, bed, roof, bedPart, roofPart, riseAt, maxRise } = grid;
  const count = index?.count ?? position.count;
  const ids = index?.array;
  for (let i = 0; i < count; i += 3) {
    const a = 3 * (ids ? ids[i] : i), b = 3 * (ids ? ids[i + 1] : i + 1), c = 3 * (ids ? ids[i + 2] : i + 2);
    const ay = points[a + 1], by = points[b + 1], cy = points[c + 1];
    const low = Math.min(ay, by, cy), high = Math.max(ay, by, cy);
    if (high < -floorBand - epsilon || low > roofLimit + epsilon) continue;
    const ax = points[a], az = points[a + 2];
    const bx = points[b], bz = points[b + 2];
    const cx = points[c], cz = points[c + 2];
    const dx = bx - ax, dz = bz - az, ex = cx - ax, ez = cz - az;
    const area = dx * ez - dz * ex;
    if (Math.min(maxRise + standing + floorBand, high) - Math.max(footClearance, low) >= verticalHeight - epsilon
        && Math.abs(area) <= 0.05 * Math.max(Math.hypot(dx, dz), Math.hypot(ex, ez))) {
      probeWall(grid, [[ax, ay, az], [bx, by, bz], [cx, cy, cz]], label, y);
    }
    if (Math.abs(area) < 1e-8 || (exterior && high <= floorBand)) continue;
    const left = Math.max(grid.minX, Math.ceil(Math.min(ax, bx, cx) - epsilon));
    const right = Math.min(grid.maxX, Math.floor(Math.max(ax, bx, cx) + epsilon));
    if (left > right) continue;
    const near = Math.max(grid.minZ, Math.ceil(Math.min(az, bz, cz) - epsilon));
    const far = Math.min(grid.maxZ, Math.floor(Math.max(az, bz, cz) + epsilon));
    for (let z = near; z <= far; z++) {
      for (const { first, last, offset } of rows.get(z) ?? []) {
        if (first > right) break;
        const start = Math.max(left, first), end = Math.min(right, last);
        for (let x = start, p = offset + start - first; x <= end; x++, p++) {
          if (low > maxRise + floorBand && low >= roof[p]) continue;
          const u = ((x - ax) * ez - (z - az) * ex) / area;
          const v = (dx * (z - az) - dz * (x - ax)) / area;
          if (u < -epsilon || v < -epsilon || u + v > 1 + epsilon) continue;
          const height = ay + (by - ay) * u + (cy - ay) * v;
          const band = floorBand + (riseAt?.(x / scale, z / scale) ?? 0);
          if (!exterior && height <= band && height > bed[p]) {
            bed[p] = height;
            bedPart[p] = label;
          }
          if (height > band && height <= roofLimit + epsilon && height < roof[p]) {
            roof[p] = height;
            roofPart[p] = label;
          }
        }
      }
    }
  }
}

function scan(root, grid, y, top, exterior = false) {
  const pad = cellReach / scale;
  const limit = new Box3(
    new Vector3(grid.minX / scale - pad, y - floorBand - epsilon, grid.minZ / scale - pad),
    new Vector3(grid.maxX / scale + pad, top + epsilon, grid.maxZ / scale + pad),
  );
  const bounds = new Box3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible(mesh => {
    if (!mesh.isMesh || !mesh.geometry?.attributes.position) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!limit.intersectsBox(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld))) return;
    const label = grid.labels.length;
    grid.labels.push(meshLabel(mesh, root));
    paint(mesh, grid, y, top - y, label, exterior);
  });
}

export function surveyServiceDeck(floor, y, top, interior, exterior, heightAt, { riseAt, maxRise = 0 } = {}) {
  const grid = spanSamples(floor, heightAt, riseAt, maxRise);
  scan(interior, grid, y, top);
  const missingRoof = grid.roof.reduce((count, height) => count + Number(!Number.isFinite(height)), 0);
  const exteriorTop = Math.min(top, y + maxRise + standing + floorBand);
  scan(exterior, grid, y, exteriorTop, true);

  const report = { checked: grid.bed.length, missingBed: 0, missingRoof, low: 0, examples: {}, vertical: [...grid.vertical.values()] };
  for (const [z, spans] of grid.rows) {
    for (const { first, last, offset } of spans) {
      for (let x = first, p = offset; x <= last; x++, p++) {
        const bed = grid.bed[p], roof = grid.roof[p];
        const px = x / scale, pz = z / scale;
        const rise = riseAt?.(px, pz) ?? 0;
        const missingBed = bed < rise - floorBand - epsilon;
        const body = heightAt?.([px, pz]) ?? standing;
        const low = roof < body + Math.max(rise, bed) - epsilon;
        if (missingBed) report.missingBed++;
        if (low) report.low++;
        const problem = missingBed ? 'missing floor' : low ? 'low overhead' : !Number.isFinite(roof) ? 'missing ceiling' : null;
        if (problem && !report.examples[problem]) {
          report.examples[problem] = {
            point: [px, rounded(y + rise), pz],
            bed: Number.isFinite(bed) ? rounded(bed - rise) : null,
            roof: Number.isFinite(roof) ? rounded(roof - rise) : null,
            bedSurface: grid.labels[grid.bedPart[p]],
            roofSurface: grid.labels[grid.roofPart[p]],
          };
        }
      }
    }
  }
  return report;
}
