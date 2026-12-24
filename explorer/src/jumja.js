import { CylinderGeometry, ExtrudeGeometry, LatheGeometry, Shape, Vector2 } from 'three';
import { letters } from './fronts.js';
import { batch, box, group, put, rad, slab } from './parts.js';
import { mallPoint } from './promenade-plan.js';
import { locate, relative } from './ring-layout.js';

const bearing = 200;
const [x, z] = mallPoint(bearing, 105.98);
const pose = { x, z, angle: -bearing * rad };
const counter = [[-1.238,-.594],[1.238,-.594],[1.400,-.444],[1.400,.111],[1.267,.218],
  [-1.267,.218],[-1.400,.111],[-1.400,-.444]];
const crown = [[-1.545,2.374],[-1.265,2.609],[-.861,2.735],[-.313,2.772],[.313,2.772],
  [.861,2.735],[1.265,2.609],[1.545,2.374],[1.361,2.335],[-1.361,2.335]];

function profile(g, material, points, z, depth) {
  const shape = new Shape(points.map(p => new Vector2(...p)));
  return put(g, new ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material, 0, 0, z);
}

function edge(g, material, [x,y], [a,b], z, width, depth) {
  const beam = box(g, material, (x + a) / 2, (y + b) / 2, z, Math.hypot(a - x, b - y), width, depth);
  beam.rotation.z = Math.atan2(b - y, a - x);
}

function canopy(g, m) {
  profile(g, m.charcoal, crown, -.656, 1.287);
  profile(g, m.rust, crown.map(([x,y]) => [x * .961, 2.353 + (y - 2.353) * .941]), -.680, .032);
  for (const face of [-.684, .635]) {
    for (let i = 0; i < 7; i++) edge(g, m.brass, crown[i], crown[i + 1], face, .045, .024);
    box(g, m.bronze, 0, 2.374, face, 2.75, .080, .041);
  }
  for (const s of [-1,1]) {
    box(g, m.cream, s * 1.139, 2.492, -.696, .236, .075, .036).rotation.z = -s * .447;
    box(g, m.amber, s * 1.074, 2.494, -.715, .079, .031, .024);
    box(g, m.luminous, s * .745, 2.327, -.357, .954, .025, .081);
  }
  const sign = group('Jumja counter lettering');
  sign.rotation.y = Math.PI;
  sign.position.z = -.709;
  g.add(sign);
  box(sign, m.charcoal, 0, 2.566, 0, 1.36, .244, .045);
  letters(sign, 'JUMJA', m.trim, 1.12, 2.567, .155, .025);
}

function columns(g, m) {
  for (const s of [-1, 1]) {
    box(g, m.charcoal, s * 1.292, 1.207, -.438, .184, 2.334, .176);
    box(g, m.bronze, s * 1.280, 1.730, -.432, .136, 1.274, .117);
    box(g, m.brass, s * 1.281, 1.766, -.498, .050, 1.193, .028);
    box(g, m.bronze, s * 1.300, 1.210, .132, .165, 2.345, .132);
    box(g, m.metal, s * 1.300, 1.740, .198, .071, 1.115, .034);
    edge(g, m.bronze, [s * 1.337,2.224], [s * .934,2.386], -.426, .085, .108);
  }
}

const treat = new LatheGeometry([[0,0],[.036,0],[.056,.046],[.081,.104],[.101,.175],
  [.102,.253],[.087,.309],[.065,.346],[.034,.373],[0,.383]].map(p => new Vector2(...p)), 12);
const stick = new CylinderGeometry(.013,.015,.235, 8);

function sweets(g, m) {
  for (const [column, u] of [-.644,-.377,-.11,.157].entries()) {
    for (const row of [0,1]) {
      const slot = group('Jumja sweet on a stick');
      slot.position.set(u + row * .092, 1.092 + row * .068, -.380 + row * .253);
      slot.rotation.x = row ? .071 : -.124;
      slot.rotation.z = -.094 + column * .046;
      g.add(slot);
      put(slot, stick, m.trim, 0, .108, 0);
      const portion = put(slot, treat, [m.bronze,m.rust,m.brass][(column + row) % 3], 0, .188, 0);
      portion.scale.setScalar(.88 + (column + row) % 3 * .048);
    }
  }
  box(g, m.charcoal, -.249, 1.071, -.275, 1.185, .079, .553);
  box(g, m.bronze, -.229, 1.138, -.066, 1.092, .085, .184);
  box(g, m.brass, -.249, 1.113, -.543, 1.181, .024, .026);
  for (let i = 0; i < 5; i++) box(g, m.trim, -.651 + i * .041, 1.094, .113, .028, .027, .149);
}

function vendorSurface(g, m) {
  slab(g, m.charcoal, counter, .074, .148);
  slab(g, m.rust, counter.map(([a,b]) => [a * .971,b * .953]), .494, .743);
  slab(g, m.bronze, counter, .924, .147);
  slab(g, m.metal, counter.map(([a,b]) => [a * .982,b * .975]), 1.012, .044);
  box(g, m.charcoal, 0, .466, -.577, 2.36, .537, .037);
  for (const s of [-1,1]) {
    edge(g, m.bronze, [s * 1.165,.264], [s * .605,.738], -.602, .101, .045);
    box(g, m.bronze, s * .754, .476, .206, .681, .429, .034);
    box(g, m.metal, s * .752, .582, .235, .269, .047, .023);
  }
  box(g, m.amber, 0, .866, -.583, 2.211, .027, .028);
  box(g, m.charcoal, .905, 1.159, -.212, .514, .255, .456);
  box(g, m.bronze, .905, 1.290, -.212, .545, .061, .472);
  box(g, m.glassDark, .905, 1.184, -.451, .425, .121, .031);
  for (const [i,w] of [.081,.102,.039].entries()) box(g,i === 1 ? m.teal : m.amber, .77 + .123 * i, 1.182,-.472,w,.027,.013);
  sweets(g, m);
}

export function jumja(g, m, wall) {
  const cart = group('Jumja kiosk');
  canopy(cart, m);
  columns(cart, m);
  vendorSurface(cart, m);
  const fitted = batch(cart);
  fitted.position.set(x, 0, z);
  fitted.rotation.y = pose.angle;
  g.add(fitted);
  const footprint = counter.map(([u,d]) => locate(pose,u,d < 0 ? d - .043 : d + .030));
  for (const [i,p] of footprint.entries()) wall(...p, ...footprint[(i + 1) % footprint.length], .026);
  return fitted;
}

const point = mallPoint(199.45, 104.12);
const target = locate(pose, -.15, -.42);
export const jumjaView = {
  name:'Jumja kiosk', point, yaw:Math.atan2(point[0] - target[0], point[1] - target[1]),
  pitch:-.105, level:0, section:'Promenade',
};
export const jumjaPath = [
  mallPoint(200), mallPoint(198.83), point, mallPoint(200.78, 104.10), mallPoint(201.25), mallPoint(200),
];

export function atKiosk(point) {
  const [u,d] = relative(pose,point);
  return Math.abs(u) < 1.77 && d > -2.49 && d < -.68;
}
