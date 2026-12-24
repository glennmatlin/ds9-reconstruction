import {holoPath,officePath} from './upper-paths.js';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshStandardMaterial } from 'three';
import { letters } from './fronts.js';
import { batch, box, group, put } from './parts.js';

const entry = 1.37, entryHeight = 2.48, seam = -.065;
const deckGrid = new MeshStandardMaterial({
  name: 'Holosuite inactive emitter lattice', color: 0x666d49, emissive: 0x555d35,
  emissiveIntensity: .58, roughness: .63, side: DoubleSide,
});
const emitter = new MeshStandardMaterial({
  name: 'Holosuite green-grey emitter panels', color: 0x3a463c, roughness: .78, side: DoubleSide,
});

function edge(g, name, a, b) {
  const segment = group(name);
  segment.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  segment.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  g.add(segment);
  return [segment, Math.hypot(b[0] - a[0], b[1] - a[1])];
}

function line(g, material, a, b, width, height) {
  const [span, length] = edge(g, 'Surface strip', a, b);
  box(span, material, 0, height, 0, length, .008, width);
}

function barrier(g, m, walls, a, b, height, thick = .16) {
  const [part, length] = edge(g, 'Fitted partition', a, b);
  box(part, m.wall, 0, height / 2, 0, length, height, thick);
  box(part, m.charcoal, 0, .13, 0, length, .26, thick + .035);
  walls.push([...a, ...b, thick / 2 + .021]);
}

function portal(g, m, walls, a, b, opening, top, label, head = 2.55) {
  const [part, width] = edge(g, label + ' threshold', a, b);
  const frame = top - head;
  box(part, m.wall, 0, head + frame / 2, 0, width, frame, .172);
  box(part, m.bronze, 0, head + .091, 0, 2 * opening + .32, .182, .232);
  box(part, m.charcoal, 0, head + .231, -.13, 2 * opening - .10, .235, .046);
  const sign = group('Approach label');
  sign.rotation.y = Math.PI;
  part.add(sign);
  letters(sign, label, m.trim, 2 * opening - .26, head + .23, .114, .157);
  for (const side of [-1, 1]) {
    const x = (opening + .102) * side;
    box(part, m.bronze, x, head / 2, 0, .204, head, .229);
    box(part, m.amber, x, head - .195, -.124, .063, .178, .018);
    const fraction = .5 + opening * side / width;
    const jamb = a.map((n, i) => n + (b[i] - n) * fraction);
    barrier(g, m, walls, side < 0 ? a : jamb, side < 0 ? jamb : b, top);
  }
}

function shell(g, m, walls, half, depth, roof) {
  const ceiling = roof - .14;
  box(g, m.deck, 0, -.08, (depth + seam) / 2, 2 * half, .16, depth - seam);
  box(g, m.charcoal, 0, roof - .07, (depth + seam) / 2, 2 * half, .14, depth - seam);
  const end = depth - .100;
  for (const s of [-1, 1]) {
    const x = s * (half - .104);
    barrier(g, m, walls, [x, .094], [x, end], ceiling, .156);
    for (let z = 2.25; z < depth - .5; z += 3.18) {
      box(g, m.bronze, s * (half - .186), 1.47, z, .065, 2.94, .174);
      box(g, m.amber, s * (half - .224), 2.74, z, .022, .141, .082);
    }
    const mid = s * ((half + entry) / 2);
    box(g, m.wall, mid, ceiling / 2, .096, half - entry, ceiling, .188);
    box(g, m.bronze, s * (entry + .086), entryHeight / 2, .106, .172, entryHeight, .211);
    walls.push([s * entry, .096, x, .096, .117]);
  }
  box(g, m.wall, 0, (entryHeight + ceiling) / 2, .094, 2 * entry, ceiling - entryHeight, .19);
  box(g, m.bronze, 0, entryHeight + .079, .021, 2 * entry + .362, .158, .156);
  box(g, m.charcoal, 0, (3.30 + 3.20) / 2, seam / 2, 3.36, .10, -seam);
  barrier(g, m, walls, [-half + .104, end], [half - .104, end], ceiling, .149);
  return ceiling;
}

function footprint(walls, x, z, width, depth, r = .035) {
  const l = x - width / 2, a = z - depth / 2, b = z + depth / 2, h = x + width / 2;
  walls.push([l, a, h, a, r], [h, a, h, b, r], [h, b, l, b, r], [l, b, l, a, r]);
}

function overhead(g, m, ceiling, runs, width) {
  for (const z of runs) {
    box(g, m.charcoal, 0, ceiling - .041, z, width, .086, .369);
    box(g, m.bronze, 0, ceiling - .083, z, width - .16, .063, .281);
    for (const side of [-1, 1]) {
      box(g, m.luminous, side * width * .235, ceiling - .118, z, width * .42, .025, .122);
    }
  }
}

function readout(g, m, x, y, z, angle = 0) {
  const screen = group('Desk display');
  screen.position.set(x, y, z);
  screen.rotation.set(-.36, angle, 0, 'YXZ');
  g.add(screen);
  box(screen, m.charcoal, 0, 0, 0, .67, .39, .075);
  box(screen, m.glassDark, 0, 0, .044, .579, .311, .017);
  for (const [i, w] of [.236, .334, .172, .285].entries()) {
    box(screen, i === 1 ? m.amber : m.teal, -.217 + w / 2, .093 - i * .059, .055, w, .015, .009);
  }
  box(screen, m.bronze, .221, -.036, .058, .036, .183, .007);
}

function desk(g, m, walls, x, z, width, depth, turn = false) {
  footprint(walls, x, z, width, depth);
  box(g, m.charcoal, x, .499, z, width - .108, .998, depth - .13);
  box(g, m.rust, x, .57, z, width - .02, .64, depth - .092);
  box(g, m.bronze, x, .966, z, width, .115, depth);
  box(g, m.metal, x, 1.041, z, width - .09, .046, depth - .086);
  box(g, m.amber, x, .902, z + depth / 2 - .027, width * .70, .027, .031);
  readout(g, m, x - width * .17, 1.245, z, turn ? Math.PI / 2 : 0);
  box(g, m.cream, x + width * .222, 1.070, z - .041, .383, .016, .292).rotation.y = .149;
}

function bench(g, m, walls, x, z, width, depth) {
  footprint(walls, x, z, width, depth);
  box(g, m.charcoal, x, .201, z, width - .081, .402, depth - .06);
  box(g, m.bronze, x, .419, z, width, .106, depth);
  for (const s of [-1, 1]) box(g, m.rust, x + s * width / 4, .512, z + .028, width / 2 - .049, .091, depth - .16);
  box(g, m.rust, x, .725, z - depth / 2 + .105, width - .063, .391, .164);
}

function shelf(g, m, walls, x, z, width, depth, stock = false) {
  footprint(walls, x, z, width, depth);
  box(g, m.charcoal, x, .093, z, width, .186, depth);
  for (const s of [-1, 1]) {
    box(g, m.bronze, x + s * (width - .09) / 2, 1.333, z, .09, 2.666, depth);
    box(g, m.charcoal, x, 1.312, z + s * (depth - .06) / 2, width - .14, 2.624, .061);
  }
  for (let k = 0; k < 4; k++) {
    const y = .27 + k * .648;
    box(g, m.metal, x, y, z, width - .08, .061, depth - .039);
    for (let i = 0; i < Math.max(1, Math.floor(width / .38)); i++) {
      if ((i * 2 + k) % 7 === 5) continue;
      const at = x - width / 2 + .23 + i * .38;
      const h = (stock ? .30 : .238) + .044 * ((i + k * 2) % 4);
      box(g, [m.cream, m.rust, m.metal, m.wall][(i + 2 * k) % 4], at, y + .032 + h / 2, z + .017, .292, h, depth * .65);
      box(g, m.charcoal, at, y + .07 + h * .63, z + depth * .34, .151, .057, .031);
      if (stock) box(g, m.trim, at, y + .07 + h * .65, z + depth * .361, .078, .021, .012);
    }
  }
}

function sideShelf(g, m, walls, x, z, width, depth, side) {
  const rack = group('Aisle-facing inventory rack');
  rack.position.set(x, 0, z);
  rack.rotation.y = -side * Math.PI / 2;
  g.add(rack);
  const edges = [];
  shelf(rack, m, edges, 0, 0, width, depth, true);
  for (const [a, b, c, d, r] of edges) walls.push([x - side * b, z + side * a, x - side * d, z + side * c, r]);
}

const profile = [[0, .065], [.54, .22], [1.02, .075], [3.58, .075], [4.22, .18], [5.08, .78]];

function latticeFace(g, a, b) {
  const [bay, width] = edge(g, 'Folded emitter walls', a, b);
  const points = [], indices = [];
  const half = width / 2;
  for (const [i, [y, z]] of profile.entries()) {
    points.push(-half, y, z, half, y, z);
    if (i) indices.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  put(bay, geo, emitter);
  for (const [y, z] of profile.slice(1, -1)) {
    box(bay, deckGrid, 0, y, z + .011, width - .03, .025, .022);
  }
  const bays = Math.max(1, Math.round(width / .87));
  for (let j = 0; j <= bays; j++) {
    const x = (j / bays - .5) * (width - .065);
    for (let k = 1; k < profile.length; k++) {
      const [y, z] = profile[k - 1], [v, d] = profile[k];
      const rail = box(bay, deckGrid, x, (y + v) / 2, (z + d) / 2 + .013, .023, Math.hypot(v - y, d - z), .022);
      rail.rotation.x = Math.atan2(d - z, v - y);
    }
  }
}

function latticePlane(g, plan, y) {
  for (const axis of [0, 1]) {
    const other = 1 - axis;
    const coordinates = plan.map(p => p[axis]);
    const min = Math.ceil(Math.min(...coordinates) / .87), max = Math.floor(Math.max(...coordinates) / .87);
    for (let i = min; i <= max; i++) {
      const at = i * .87;
      const hits = [];
      for (const [j, a] of plan.entries()) {
        const b = plan[(j + 1) % plan.length];
        if ((at >= a[axis] && at < b[axis]) || (at >= b[axis] && at < a[axis])) {
          hits.push(a[other] + (b[other] - a[other]) * (at - a[axis]) / (b[axis] - a[axis]));
        }
      }
      if (hits.length !== 2) continue;
      const lo = Math.min(...hits), hi = Math.max(...hits);
      const ends = [lo, hi].map(p => axis === 0 ? [at, p] : [p, at]);
      line(g, deckGrid, ...ends, .016, y);
    }
  }
}

function holo(g, m, walls, ceiling) {
  const entryZ = 3.42;
  const plan = [[-3.85, entryZ], [3.85, entryZ], [5.86, 5.43], [5.86, 11.54],
    [3.73, 13.67], [-3.73, 13.67], [-5.86, 11.54], [-5.86, 5.43]];
  const opening = 1.37;
  portal(g, m, walls, plan[0], plan[1], opening, ceiling, 'EMITTER CHAMBER', 2.64);
  for (let i = 1; i < plan.length; i++) {
    const a = plan[i], b = plan[(i + 1) % plan.length];
    latticeFace(g, a, b);
    walls.push([...a, ...b, .248]);
  }
  for (const side of [-1, 1]) {
    const a = side < 0 ? plan[0] : [opening + .226, entryZ];
    const b = side < 0 ? [-opening - .226, entryZ] : plan[1];
    const start = [a[0], entryZ + .16], end = [b[0], entryZ + .16];
    latticeFace(g, start, end);
    walls.push([...start, ...end, .248]);
    const face = [side * 6.158, entryZ];
    barrier(g, m, walls, side < 0 ? face : plan[1], side < 0 ? plan[0] : face, ceiling);
  }
  latticePlane(g, plan, .006);
  latticePlane(g, plan.map(([x, z]) => [x * .895, 8.545 + (z - 8.545) * .895]), 5.066);
  box(g, m.charcoal, 0, 3.269, 1.679, 12.32, .16, 3.488);
  overhead(g, m, 3.19, [1.27, 2.77], 7.80);
  desk(g, m, walls, -4.15, 1.72, 2.22, 1.19);
  shelf(g, m, walls, 4.72, 1.07, 1.74, .64);
  box(g, m.ink, 0, .003, 1.69, 2.24, .006, 3.35);
  return {
    path: holoPath,
    views: [
      { name: 'Holosuite control bay', point: [-2.02, 1.57], target: [-4.15, 1.72], pitch: -.12 },
      { name: 'Offline holosuite', point: [0, 5.42], target: [0, 12.7], pitch: .12 },
      { name: 'Faceted emitter walls', point: [-3.48, 10.17], target: [3.90, 11.83], pitch: .21 },
    ],
  };
}

function office(g, m, walls, top) {
  const z = 3.84;
  portal(g, m, walls, [-4.96, z], [0, z], 1.11, top, 'ADMINISTRATION');
  portal(g, m, walls, [0, z], [4.96, z], 1.11, top, 'RECORDS');
  barrier(g, m, walls, [0, z], [0, 5.40], top);
  barrier(g, m, walls, [0, 7.23], [0, 10.42], top);
  box(g, m.bronze, 0, 2.91, 6.315, .19, .68, 1.83);
  desk(g, m, walls, -3.30, 1.78, 2.12, .91);
  bench(g, m, walls, 3.52, 1.64, 1.87, .67);
  desk(g, m, walls, -3.74, 7.19, 1.62, 2.40, true);
  shelf(g, m, walls, -2.72, 9.91, 3.40, .64);
  shelf(g, m, walls, 2.87, 9.91, 3.77, .64);
  footprint(walls, 3.23, 7.50, 1.79, 1.88);
  box(g, m.charcoal, 3.23, .397, 7.50, .984, .794, 1.158);
  box(g, m.bronze, 3.23, .813, 7.50, 1.79, .135, 1.88);
  box(g, m.metal, 3.23, .892, 7.50, 1.65, .034, 1.74);
  bench(g, m, walls, 3.23, 5.65, 1.63, .66);
  overhead(g, m, top, [1.67, 5.45, 8.71], 7.76);
  return {
    path: officePath,
    views: [
      { name: 'Promenade office reception', point: [0, 1.57], target: [-3.3, 1.78], pitch: -.12 },
      { name: 'Administrative desk', point: [-1.56, 7.32], target: [-3.74, 7.19], pitch: -.16 },
      { name: 'Records and meeting area', point: [1.24, 8.70], target: [3.22, 7.5], pitch: -.12 },
    ],
  };
}

function retailStore(g, m, walls, top) {
  portal(g, m, walls, [-4.758, 3.91], [4.758, 3.91], 1.46, top, 'STOCKROOM');
  desk(g, m, walls, -3.20, 2.19, 2.14, 1.02);
  footprint(walls, 3.16, 2.015, 2.11, 1.79);
  box(g, m.charcoal, 3.16, .098, 2.015, 2.11, .196, 1.79);
  for (const [dx, dz, width, height, length] of [[-.47, .10, .69, .44, 1.14], [.43, -.26, .86, .58, .73], [.49, .53, .80, .41, .53]]) {
    const x = 3.16 + dx, z = 2.015 + dz;
    box(g, m.rust, x, .196 + height / 2, z, width, height, length);
    box(g, m.bronze, x, .196 + height, z, width, .042, length);
    box(g, m.charcoal, x, .196 + height / 2, z, .07, height + .01, length + .02);
  }
  for (const s of [-1, 1]) {
    for (const z of [4.91, 6.69, 8.47]) sideShelf(g, m, walls, s * 4.24, z, 1.67, .85, s);
    for (const z of [5.40, 6.86, 8.32]) sideShelf(g, m, walls, s * .393, z, 1.40, .78, -s);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
    box(g, m.brass, s * 1.49, .005, 4.46 + i * .467, .096, .01, .171);
  }
  overhead(g, m, top, [1.46, 4.98, 6.76, 8.54], 7.83);
  return {
    path: [[0, -2.4], [0, 1.2], [-1.67, 2.87], [0, 3.22], [0, 4.29],
      [-2.10, 4.27], [-2.17, 7.29], [-2.17, 9.52], [2.15, 9.52], [2.15, 5.74],
      [2.15, 4.29], [0, 4.27], [0, 1.18], [0, -2.4]],
    views: [
      { name: 'Stockroom intake', point: [0, 1.74], target: [-3.20, 2.19], pitch: -.10 },
      { name: 'Retail inventory aisle', point: [-2.17, 7.29], target: [0, 8.32], pitch: -.11 },
      { name: 'Stockroom return aisle', point: [2.15, 9.52], target: [2.15, 4.39], pitch: -.08 },
    ],
  };
}

const suites = {
  holo: ['Promenade holosuite', 6.25, 14.0, 5.22, holo],
  office: ['Promenade office suite', 5.05, 10.50, 3.39, office],
  retailStore: ['Promenade retail stockroom', 4.85, 10.50, 3.39, retailStore],
};

export function commercialSuite(m, kind) {
  const [name, half, depth, roof, furnish] = suites[kind];
  const g = group(name), walls = [];
  const ceiling = shell(g, m, walls, half, depth, roof);
  const route = furnish(g, m, walls, ceiling);
  return { mesh: batch(g), walls, ...route };
}
