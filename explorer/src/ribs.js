import { ExtrudeGeometry, PlaneGeometry, Shape, Vector2 } from 'three';
import { box, group, put } from './parts.js';

const zones = {
  crossover: { rib: 'metal', plate: 'wall', stripe: 'rust', signal: 'amber' },
  habitat: { rib: 'trim', plate: 'wall', stripe: 'bronze', signal: 'teal' },
  docking: { rib: 'metal', plate: 'metal', stripe: 'rust', signal: 'red' },
};

function extrude(points, depth) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

// The manual's corridor section shows repeated frames, recessed panels and
// contrasting deck edges. The bay and arch dimensions are reconstruction choices.
export const arch = extrude([
  [-2.395, 0.018], [-2.395, 3.296], [2.395, 3.296], [2.395, 0.018],
  [2.134, 0.018], [2.134, 2.25], [1.545, 2.83], [1.34, 2.93],
  [-1.34, 2.93], [-1.545, 2.83], [-2.134, 2.25], [-2.134, 0.018],
], 0.275).rotateY(-Math.PI / 2);
const archInset = extrude([
  [-2.322, 0.055], [-2.322, 2.27], [-1.53, 3.022], [1.53, 3.022], [2.322, 2.27],
  [2.322, 0.055], [2.235, 0.055], [2.235, 2.24], [1.497, 2.953], [-1.497, 2.953],
  [-2.235, 2.24], [-2.235, 0.055],
], 0.02).rotateY(-Math.PI / 2);

function wallPlate(width, height, corner, depth) {
  const w = width / 2;
  const h = height / 2;
  return extrude([
    [-w, -h + corner], [-w + corner, -h], [w - corner, -h], [w, -h + corner],
    [w, h - corner], [w - corner, h], [-w + corner, h], [-w, h - corner],
  ], depth);
}

const recess = wallPlate(2.94, 1.93, 0.185, 0.072);
const cladding = wallPlate(2.74, 1.72, 0.145, 0.06);
const terminal = wallPlate(0.53, 0.63, 0.078, 0.102);

function wallBays(root, m, style, sign, activeSide) {
  const side = group(sign < 0 ? 'Port wall trim' : 'Starboard wall trim');
  root.add(side);
  box(side, m.charcoal, 0, 0.22, 2.35 * sign, 8, 0.32, 0.088);
  box(side, m.bronze, 0, 0.40, 2.337 * sign, 7.98, 0.06, 0.06);
  box(side, m.charcoal, 0, 2.655, 2.352 * sign, 8, 0.29, 0.09);
  box(side, m.trim, 0, 2.578, 2.29 * sign, 7.98, 0.055, 0.084);

  for (const x of [-1.72, 2.28]) {
    put(side, recess, m.charcoal, x, 1.49, 2.36 * sign);
    put(side, cladding, m[style.plate], x, 1.49, 2.315 * sign);
    box(side, m.bronze, x, 0.728, 2.279 * sign, 2.23, 0.023, 0.025);
    box(side, m.ink, x - 1.10, 1.49, 2.277 * sign, 0.021, 1.37, 0.023);
    box(side, m.ink, x + 1.10, 1.49, 2.277 * sign, 0.021, 1.37, 0.023);
    const xService = x + 1.63;
    box(side, m.bronze, xService, 1.27, 2.315 * sign, 0.17, 1.31, 0.08);
    box(side, m[style.signal], xService, 1.65, 2.262 * sign, 0.065, 0.37, 0.031);
  }

  if (!activeSide) return;
  const x = 2.95;
  put(side, terminal, m.charcoal, x, 1.63, 2.224 * sign);
  box(side, m.glassDark, x, 1.71, 2.158 * sign, 0.417, 0.30, 0.055);
  for (const [offset, width, height] of [[0.067, 0.209, 1.78], [0.04, 0.26, 1.71], [0.101, 0.14, 1.645]]) {
    box(side, m.teal, x - offset + 0.058, height, 2.123 * sign, width, 0.014, 0.016);
  }
  box(side, m[style.signal], x + 0.125, 1.48, 2.157 * sign, 0.056, 0.037, 0.041);
}

const floorTile = new PlaneGeometry().rotateX(-Math.PI / 2);

function markFloor(root, material, x, z, width, depth, y) {
  const mark = put(root, floorTile, material, x, y, z);
  mark.scale.set(width, 1, depth);
  return mark;
}

function fittings(root, m, style, docking) {
  for (const x of [-3.72, 0.28]) {
    put(root, arch, m.charcoal, x, 0, 0);
    put(root, archInset, m[style.rib], x - 0.146, 0, 0);
    put(root, archInset, m[style.rib], x + 0.146, 0, 0);
    box(root, m.charcoal, x, 2.985, 0, 0.327, 0.211, 1.13);
    box(root, m.luminous, x, 2.872, 0, 0.178, 0.021, 0.76);
    markFloor(root, m.ink, x, 0, 0.319, 3.85, 0.010);
    for (const z of [-1.78, 1.78]) {
      markFloor(root, m.brass, x, z, 0.26, 0.14, 0.014);
    }
    for (const sign of [-1, 1]) {
      box(root, m.bronze, x, 2.195, 2.13 * sign, 0.21, 0.13, 0.103);
      box(root, m[style.signal], x, 2.20, 2.063 * sign, 0.079, 0.067, 0.023);
    }
  }

  for (const sign of [-1, 1]) {
    markFloor(root, m[style.stripe], 0, 1.94 * sign, 8, 0.188, 0.008);
    markFloor(root, m.cream, 0, 1.818 * sign, 8, 0.025, 0.006);
    box(root, m.charcoal, 0, 3.278, 1.07 * sign, 7.30, 0.041, 0.3);
    for (const x of [-1.72, 2.28]) {
      box(root, m.luminous, x, 3.246, 1.07 * sign, 1.49, 0.027, 0.099);
    }
  }

  if (docking) {
    for (let i = 0; i < 7; i++) {
      markFloor(root, i % 2 === 0 ? m.brass : m.ink, 0.28,
        (i - 3) * 0.28, 0.216, 0.15, 0.014).rotation.y = Math.PI / 6;
    }
  }
}

export function ribs(m, zone, index) {
  const style = zones[zone];
  if (!style) throw new RangeError('Unknown corridor zone ' + zone);
  const root = group('Corridor fittings ' + zone + ' ' + index);
  fittings(root, m, style, zone === 'docking');
  const activeOnStarboard = index % 2 === 0;
  wallBays(root, m, style, -1, !activeOnStarboard);
  wallBays(root, m, style, 1, activeOnStarboard);
  return root;
}
