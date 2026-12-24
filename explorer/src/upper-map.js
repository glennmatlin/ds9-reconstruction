import { stairRoute } from './ops-stair.js';
import { mallLocal, mallPoint } from './promenade-plan.js';
import { locate } from './ring-layout.js';
import { saucerPlans } from './saucer.js';
import { frame } from './transport.js';
import { bridgeSites } from './upper-bridges.js';
import {fanGalleries} from './gallery-layout.js';
import {
  aisle, arcadeEntry, arcadeGate, arcadeLane, axisPoint, commercialRooms,
  crownFloor, ringPoint, stairWells,
} from './upper-plan.js';

const ink = '#0c141e', gold = '#f3bc72', pale = '#d3e2ea', cyan = '#9ddedc';
const tau = 2 * Math.PI;
const marker = ([x, z], name) => [x, z, name];
const centroid = foot => foot.reduce(([x, z], p) =>
  [x + p[0] / foot.length, z + p[1] / foot.length], [0, 0]);

const transferBays = [
  'Distribution bay', 'Service stores', 'Structural inspection', 'Panel stores',
  'Aft distribution', 'Service recess', 'Transfer staging', 'Tools and fittings',
];

export function crownLabels(level) {
  const up = stairRoute[2][1], down = stairRoute[4][1];
  if (level === 3) return [[-11.20, up, 'Stairs to Level 2']];
  const lift = marker(axisPoint([0, 6.4], level), 'Lift C');
  if (level === 28) {
    // Level 4's fitted service cabinets use the eight 45-degree bays in upper-hub.js.
    return [lift, ...transferBays.map((name, i) => {
      const a = i * Math.PI / 4;
      return [19.55 * Math.sin(a), 19.55 * Math.cos(a), name];
    })];
  }
  const rooms = saucerPlans[crownFloor(level).number].rooms;
  return [
    lift,
    level === 26 ? [-11.15, (up + down) / 2, 'Stairs · Ops / Level 3'] : [-11.00, down, 'Stairs to Level 2'],
    ...rooms.map(room => marker(centroid(room.foot), room.name)),
  ];
}

const labelDepth = { holo: 5.65, office: 4.68, retailStore: 2.21, lounge: 5.61 };
const roomColor = { holo: '#eac28c', office: '#b0b2e7', retailStore: '#768e9a', lounge: cyan };
const compactName = id => id.replace(/^Promenade office /, 'Office ').replace(/^Passenger lounge /, 'Lounge ');
const arcadeName = 'Quark’s Arcade';
const bridgeName = site => site.hall.name + ' bridge';
const liftPoint = level => axisPoint([0, 6.4], level);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function overview(ctx, point, number, access, sites, paths, stairs, lift) {
  const [bearing, radius] = mallLocal(point);
  const [x, y, k] = [51, 196, .290];
  const X = u => x + k * u, Y = z => y + k * (z + frame.radius);
  const mark = ([u, z], r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(X(u), Y(z), r, 0, tau); ctx.fill();
  };
  const trace = (path, color, weight) => {
    ctx.strokeStyle = color; ctx.lineWidth = weight;
    ctx.beginPath();
    for (const [i, [u, z]] of path.entries()) {
      if (i === 0) ctx.moveTo(X(u), Y(z));
      else ctx.lineTo(X(u), Y(z));
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.fillStyle = ink; ctx.fillRect(0, 160, 370, 72);
  ctx.fillStyle = '#536471'; ctx.fillRect(0, 160, 370, .9);
  ctx.lineCap = 'round'; ctx.lineWidth = 1.2; ctx.strokeStyle = '#9db2bf';
  ctx.beginPath(); ctx.arc(x, y, aisle * k, 0, tau); ctx.stroke();

  trace([lift, ringPoint(0)], '#b7c7d0', 1.15);
  for (const site of sites) mark(locate(site.pose, 0, labelDepth[site.kind]), site.kind === 'lounge' ? 1.8 : 1.08, roomColor[site.kind]);
  for (const path of paths) trace(path, cyan, 1.15);
  for (const [mouth, turning] of stairs) {
    trace([mouth, turning], '#d7ad89', 1.45);
    mark(mouth, 1.35, '#d7ad89');
  }
  mark(lift, 1.9, cyan);

  const distance = ([u, z]) => Math.hypot(point[0] - u, point[1] - z);
  const nearest = access.reduce((a, b) => distance(a) <= distance(b) ? a : b);
  mark(nearest, 3.10, ink); mark(nearest, 2.15, pale);
  mark(point, 4.05, ink); mark(point, 2.82, gold);

  const angle = (Math.round(bearing * 10) % 3600 / 10).toFixed(1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '600 12px system-ui'; ctx.fillStyle = pale;
  ctx.fillText('Level ' + number + '   ·   ' + angle + '°   ·   R ' + radius.toFixed(1) + ' m', 101, 174);
  ctx.font = '11px system-ui'; ctx.fillStyle = '#a7bfce';
  ctx.fillText('Nearest access', 101, 192);
  ctx.fillStyle = gold;
  ctx.fillText(nearest[2], 101, 207, 255);
  ctx.fillStyle = '#a7bfce';
  ctx.fillText(distance(nearest).toFixed(1) + ' m on plan', 101, 222);
  ctx.restore();
}

export function commercialMap(level) {
  const number = crownFloor(level).number, sites = commercialRooms.filter(site => site.level === level);
  const lift = liftPoint(level);
  const access = [marker(lift, 'Lift C'), marker(ringPoint(0), 'Structural passage to Lift C')];
  const labels = [marker(lift, 'Lift C'), marker(mallPoint(0, 53), 'Structural passage')];
  const paths = [], stairs = [];

  for (const site of stairWells) {
    const side = number === 5 ? -1 : 1;
    const mouth = locate(site.pose, .93 * side, 0);
    const land = locate(site.pose, .93 * side, 5.52);
    stairs.push([mouth, land]);
    const name = 'Stair ' + site.id.slice(-1) + ' to Level ' + (number === 5 ? 6 : 5);
    access.push(marker(mouth, name));
    labels.push(marker(locate(site.pose, .93 * side, 3.30), name));
  }
  if (number === 6) {
    const arcade = [arcadeLane, [arcadeEntry.x, arcadeEntry.z], arcadeGate];
    paths.push(arcade);
    labels.push(marker(mid(arcade[1], arcade[2]), arcadeName));
    access.push(marker(arcade[1], arcadeName), marker(arcade[2], arcadeName));
    for (const {name,doors,bays} of fanGalleries) {
      paths.push(bays.map(bay=>bay.center));
      labels.push(marker(bays[2].center,name));
      for(const {path} of doors){
        paths.push(path);
        access.push(marker(path[1],name),marker(path.at(-1),name+' exit'));
      }
    }
    for (const site of bridgeSites) {
      const path = site.path.slice(0, -1);
      const name = bridgeName(site);
      paths.push(path);
      labels.push(marker(site.path[4], name));
      access.push(marker(path[1], name), marker(path.at(-1), name));
    }
  }
  for (const site of sites) {
    const label = locate(site.pose, site.kind === 'office' ? -1.27 : 0, labelDepth[site.kind]);
    labels.push(marker(label, compactName(site.id)));
    access.push([site.pose.x, site.pose.z, site.id]);
  }
  return {
    labels,
    drawLocator: (ctx, point) => overview(ctx, point, number, access, sites, paths, stairs, lift),
  };
}
