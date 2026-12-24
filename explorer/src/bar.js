import * as THREE from 'three';
import {box, group, put, slab} from './parts.js';

import {barHeight,opening,halfGap} from './arcade-plan.js';
import {backPerimeter,balconyBack,balconyZ,barSide,spiralAngle,spiralHub,steps,treadRadius} from './spiral-plan.js';
import {eastInner,landingB,liftPoint} from './transport.js';
import {barCounter,serviceIsland} from './bar-service.js';

// Follow the physical car recess and the two separate side returns.
const wallRun=[
  eastInner,liftPoint(-1.5,-2.3,0,1),...backPerimeter.toReversed(),
  liftPoint(1.5,-2.3),landingB
];

const ceiling = 7.15;
const galleryLevel = barHeight;
const pi = Math.PI;
const tau = 2 * pi;

function beam(root, material, a, b, thickness, depth = thickness) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const center = from.clone().lerp(to, 0.5);
  const link = box(root, material, ...center, thickness, from.distanceTo(to), depth);
  link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return link;
}

function tube(root, material, radius, points) {
  const vectors = points.map(point => new THREE.Vector3(...point));
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'centripetal');
  return put(root, new THREE.TubeGeometry(curve, points.length * 2, radius, 6, false), material);
}

function ring(root, material, x, y, z, radius, thickness, segments = 16) {
  const object = put(root, new THREE.TorusGeometry(radius, thickness, 6, segments), material, x, y, z);
  object.rotation.x = -pi / 2;
  return object;
}

function cylinder(root, material, x, y, z, upper, lower, h, segments = 14) {
  return put(root, new THREE.CylinderGeometry(upper, lower, h, segments), material, x, y, z);
}

function wallSection(root, m, a, b, wall) {
  const [x1, z1] = a;
  const [x2, z2] = b;
  const length = Math.hypot(x2 - x1, z2 - z1);
  const sector = group('Scenic wall, Quark’s');
  sector.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
  // Local +Z faces the room.
  sector.rotation.y = pi + Math.atan2(z1 - z2, x2 - x1);
  root.add(sector);
  const rear=z1===balconyBack&&z2===z1;
  const doorway=opening-sector.position.x;
  if(rear){
    box(sector,m.wall,0,barHeight/2,0,length+.14,barHeight,.18);
    for(const [l,r] of [[-length/2-.07,doorway-halfGap],[doorway+halfGap,length/2+.07]]){
      box(sector,m.wall,(l+r)/2,(ceiling+barHeight)/2,0,r-l,ceiling-barHeight,.18);
    }
  }else box(sector, m.wall, 0, ceiling / 2, 0, length + 0.14, ceiling, 0.18);
  box(sector, m.charcoal, 0, 0.21, 0.11, length, 0.42, 0.12);
  box(sector, m.bronze, 0, 0.4, 0.177, length, 0.053, 0.032);
  box(sector, m.trim, 0, 2.91, 0.146, length, 0.11, 0.10);
  box(sector, m.trim, 0, 6.7, 0.15, length, 0.14, 0.15);
  const count = Math.max(1, Math.round(length / 1.42));
  const spacing = length / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * spacing - length / 2;
    for (const y of [1.64, 4.9]) {
      if(rear&&y>barHeight&&Math.abs(x-doorway)<halfGap+spacing/2)continue;
      box(sector, m.charcoal, x, y, 0.104, spacing * 0.87, 2.04, 0.04);
      box(sector, m.metal, x, y, 0.14, spacing * 0.77, 1.90, 0.043);
      const brace = spacing * 0.33;
      const offset = i % 2 ? -1 : 1;
      beam(sector, m.bronze, [x - offset * brace, y - 0.91, 0.184], [x + offset * brace, y + 0.91, 0.184], 0.037, 0.026);
      beam(sector, m.trim, [x - brace, y + 0.72, 0.182], [x + brace, y + 0.72, 0.182], 0.047, 0.035);
    }
    if (i % 2 === 0) {
      box(sector, m.charcoal, x, 2.74, 0.17, 0.27, 0.18, 0.095);
      box(sector, m.amber, x, 2.74, 0.223, 0.201, 0.059, 0.038);
    }
  }
  wall(x1, z1, x2, z2, 0.19);
}

function stool(root, m, wall, x, z) {
  const s = group('Counter stool');
  root.add(s);
  cylinder(s, m.charcoal, x, 0.039, z, 0.215, 0.263, 0.078);
  cylinder(s, m.bronze, x, 0.423, z, 0.047, 0.062, 0.767, 10);
  ring(s, m.brass, x, 0.27, z, 0.185, 0.018);
  cylinder(s, m.metal, x, 0.783, z, 0.259, 0.231, 0.074);
  cylinder(s, m.rust, x, 0.843, z, 0.25, 0.257, 0.069);
  wall(x, z, x, z, 0.264);
}

function bottle(root, colors, m, x, height, z, i) {
  const radius = [0.065, 0.087, 0.054][i % 3];
  const tall = 0.16 + (i % 7) * 0.015;
  const neck = radius * 0.46;
  const points = [
    [0, 0], [radius * 0.85, 0], [radius, 0.017], [radius, tall * 0.62],
    [radius * 0.73, tall * 0.81], [neck, tall * 0.88], [neck, tall], [0, tall]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(points, i % 5 ? 8 : 5);
  put(root, geometry, colors[i % colors.length], x, height, z);
  cylinder(root, m.brass, x, height + tall + 0.006, z, neck, neck, 0.027, 7);
  if (i % 3 !== 1) {
    cylinder(root, m.bronze, x, height + 0.07, z, radius * 1.012, radius * 1.012, 0.043, i % 5 ? 8 : 5);
  }
}

const letters = {
  Q: [[0.12,0,0.85,0],[0,0.13,0,0.87],[0.12,1,0.85,1],[1,0.13,1,0.87],[0.63,0.25,1.10,-0.07]],
  U: [[0,0.14,0,1],[0.14,0,0.87,0],[1,0.14,1,1]],
  A: [[0,0,0,0.72],[0,0.72,0.49,1],[0.49,1,1,0.72],[1,0.72,1,0],[0.07,0.37,0.93,0.37]],
  R: [[0,0,0,1],[0,1,0.84,1],[1,0.86,1,0.62],[0.83,0.53,0,0.53],[0.51,0.53,1,0]],
  K: [[0,0,0,1],[0.13,0.44,0.98,1],[0.35,0.6,1,0]],
  "'": [[0.45,1,0.30,0.72]],
  S: [[0.11,1,1,1],[0,0.87,0,0.65],[0.09,0.52,0.9,0.52],[1,0.4,1,0.13],[0.89,0,0,0]]
};

function sign(root, m) {
  const panel = slab(root, m.bronze,
    [[-2.13,-10.56], [2.13,-10.56], [2.3,-10.49], [2.1,-10.31], [-2.1,-10.31], [-2.3,-10.49]], 4.93, 0.67, 0.024);
  panel.name = 'Bar sign housing';
  box(root, m.charcoal, 0, 4.94, -10.30, 4.17, 0.55, 0.055);
  const pitch = 0.49;
  const label = "QUARK'S";
  for (const [i, glyph] of Array.from(label).entries()) {
    const start = (i - label.length / 2 + 0.10) * pitch;
    for (const [x1, y1, x2, y2] of letters[glyph]) {
      beam(root, m.amber, [start + x1 * 0.32, 4.80 + y1 * 0.27, -10.255],
        [start + x2 * 0.32, 4.80 + y2 * 0.27, -10.255], 0.025, 0.018);
    }
  }
  box(root, m.red, 0, 4.69, -10.254, 3.81, 0.019, 0.017);
}

function backbar(root, m, wall) {
  const cabinet=group('Backbar and bottle display');
  root.add(cabinet);
  const colors=[0x365f69,0x77603a,0x72413c,0xb67e43,0x566242].map(color=>
    new THREE.MeshStandardMaterial({name:'Bottle ceramic',color,roughness:.37,metalness:.16}));
  // The rear end of the island masks the middle of the back wall.
  // Split the storage into reachable wings instead of burying the bottles.
  box(cabinet,m.charcoal,0,1.285,-10.51,5.43,2.54,.12);
  box(cabinet,m.bronze,0,1.092,-10.068,2.21,2.185,.77);
  for(const side of [-1,1]){
    const x=side*1.952;
    box(cabinet,m.charcoal,x,.426,-10.174,1.602,.852,.606);
    box(cabinet,m.bronze,x,.476,-9.873,1.57,.750,.083);
    for(const s of [-1,1]){
      box(cabinet,m.glassDark,x+s*.382,.461,-9.825,.672,.519,.014);
      box(cabinet,m.metal,x+s*.172,.631,-9.798,.158,.036,.04);
      box(cabinet,m.bronze,x+s*.774,1.662,-10.117,.081,1.710,.645);
      box(cabinet,m.brass,x+s*.774,1.661,-9.796,.042,1.67,.038);
    }
    box(cabinet,m.brass,x,.869,-10.062,1.61,.074,.526);
    for(let row=0;row<4;row++){
      const y=.963+.392*row;
      box(cabinet,m.luminous,x,y-.017,-9.826,1.44,.019,.013);
      box(cabinet,m.metal,x,y,-10.059,1.481,.039,.453);
      for(let j=0;j<7;j++){
        bottle(cabinet,colors,m,x+(j-3)*.205,y+.020,-9.984-.068*((row+j)%3),7*row+j);
      }
      box(cabinet,m.brass,x,y+.102,-9.873,1.52,.019,.017);
    }
    box(cabinet,m.metal,x,2.506,-10.064,1.633,.106,.638);
    box(cabinet,m.amber,x,2.443,-9.825,1.405,.018,.028);
    wall(side*1.146,-9.904,side*2.75,-9.904,.178);
  }
}

function gameTable(root, m, wall, x, z, side) {
  const stand = group('Dabo table');
  root.add(stand);
  cylinder(stand, m.charcoal, x, 0.045, z, 0.297, 0.33, 0.09, 8);
  cylinder(stand, m.bronze, x, 0.43, z, 0.198, 0.13, 0.76, 8);
  cylinder(stand, m.brass, x, 0.818, z, 0.577, 0.5, 0.12, 8);
  cylinder(stand, m.glassDark, x, 0.88, z, 0.559, 0.559, 0.018, 8);
  cylinder(stand, m.charcoal, x, 0.897, z, 0.297, 0.328, 0.07, 20);
  ring(stand, m.amber, x, 0.942, z, 0.30, 0.013, 20);
  ring(stand, m.bronze, x, 0.938, z, 0.232, 0.013, 20);
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    cylinder(stand, i % 2 ? m.teal : m.red, x + 0.251 * Math.cos(a), 0.941,
      z + 0.251 * Math.sin(a), 0.017, 0.022, 0.018, 6);
  }
  ring(stand, m.brass, x, 0.901, z, 0.48, 0.010, 8);
  for (const a of [-pi / 2, pi / 2]) {
    const seat = cylinder(stand, m.rust, x + side * 0.16, 0.56, z + Math.sin(a) * 0.9, 0.235, 0.248, 0.074, 10);
    seat.name = 'Dabo seat';
    cylinder(stand, m.bronze, x + side * 0.16, 0.278, z + Math.sin(a) * 0.9, 0.046, 0.15, 0.47, 10);
    wall(x + side * 0.16, z + Math.sin(a) * 0.9, x + side * 0.16, z + Math.sin(a) * 0.9, 0.252);
  }
  wall(x, z, x, z, 0.57);
}

function rail(root, m, a, b) {
  for (const y of [galleryLevel + 0.37, galleryLevel + 0.95]) {
    beam(root, y > galleryLevel + 0.8 ? m.brass : m.metal, [a[0], y, a[1]], [b[0], y, b[1]], 0.034);
  }
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.65);
  for (let j = 0; j <= count; j++) {
    const x = a[0] + (b[0] - a[0]) * j / count;
    const z = a[1] + (b[1] - a[1]) * j / count;
    beam(root, m.bronze, [x, galleryLevel, z], [x, galleryLevel + 0.98, z], 0.044);
  }
}

function gallery(root, m) {
  const front=balconyZ,back=balconyBack+.084;
  const left=barSide(-1)+.089,right=barSide(1)-.089;
  const mid=(left+right)*.5;
  box(root,m.charcoal,mid,galleryLevel-.109,(front+back)/2,right-left,.218,front-back);
  box(root,m.bronze,mid,galleryLevel-.18,front,right-left,.10,.06);
  box(root,m.amber,mid,galleryLevel-.21,front+.035,right-left-.07,.027,.021);
  const half=.536;
  rail(root,m,[spiralHub(-1)[0]+half,front],[spiralHub(1)[0]-half,front]);
  for(const side of [-1,1]){
    const [x0,z0]=spiralHub(side),outer=side<0?left:right;
    const post=x0+side*half,inner=x0+side*(treadRadius+.089);
    const end=z0+.62;
    const edge=x0+side*(treadRadius+.213);
    const x=(inner+outer)*.5;
    const landing=[[inner,front-.011],[inner,end],[edge,end+.123],[outer,end+.123],[outer,front-.011]];
    slab(root,m.metal,landing,galleryLevel-.113,.226,.007);
    rail(root,m,[post,front],[inner,front]);
    rail(root,m,[inner,front],[inner,end]);
    rail(root,m,[inner,end],[outer,end+.123]);
    box(root,m.amber,inner,galleryLevel-.15,(end+front)/2,.04,.043,end-front);
    for(const z of [front+.23,(end+front)/2,end-.08]){
      beam(root,m.bronze,[outer,galleryLevel-.61,z],[inner,galleryLevel-.22,z],.12,.14);
    }
    const portal = group('Holosuite approach');
    portal.position.set(x, galleryLevel-3.13, -10.5);
    root.add(portal);
    box(portal, m.charcoal, 0, 4.33, 0, 0.85, 2.25, 0.21);
    for (const s of [-1, 1]) {
      beam(portal, m.brass, [s * 0.44, galleryLevel, 0.13],
        [s * 0.39, 4.95, 0.13], 0.07, 0.085);
      beam(portal, m.brass, [s * 0.39, 4.95, 0.13],
        [s * 0.27, 5.39, 0.13], 0.07, 0.085);
      box(portal, m.teal, s * 0.51, 4.36, 0.111, 0.082, 0.18, 0.032);
    }
    box(portal, m.brass, 0, 5.39, 0.13, 0.6, 0.08, 0.08);
  }
}

function spiral(root, m, wall, x, z, side) {
  const stair = group('Spiral to holosuite gallery');
  stair.position.set(x, 0, z);
  root.add(stair);
  const count = steps;
  const pitch = Math.abs(spiralAngle(side,1)-spiralAngle(side,0))/(count-1);
  const outer = treadRadius;
  const inner = 0.192;
  const at = (r, theta) => [r * Math.cos(theta), r * Math.sin(theta)];
  const spindles = [], handrail = [];
  for (let i = 0; i < count; i++) {
    const a = spiralAngle(side,i/(count-1));
    const elevation = galleryLevel * (i + 1) / count;
    const edge1 = a - pitch * 0.524;
    const edge2 = a + pitch * 0.524;
    // Flare the last tread into the balcony so both feet have continuous
    // support along the entire exit. One cap avoids a coplanar overlap.
    const tread = i===count-1?
      [at(inner,edge1),[-.122,-.548],[-.274,-.571],[-.287,-.796],
        [-.481,balconyZ-z],[.481,balconyZ-z],[.287,-.796],[.274,-.571],[.122,-.548],at(inner,edge2)]:
      [at(inner,edge1),at(outer,edge1),at(outer,a),at(outer,edge2),at(inner,edge2)];
    slab(stair, m.metal, tread, elevation - 0.027, 0.054, 0.012);
    slab(stair, m.charcoal, tread.map(([px, pz]) => [px * 0.97, pz * 0.97]), elevation - 0.081, 0.055);
    const [px, pz] = at(outer * 0.96, a);
    const [rx, rz] = at(outer * 0.986, a);
    if (i===1 || (i%2===0 && i>0 && i<count-1)) {
      beam(stair, m.bronze, [px, elevation, pz], [rx, elevation + 0.91, rz], 0.038);
    }
    if(i>0&&i<count-1){
      spindles.push([rx, elevation + 0.37, rz]);
      handrail.push([rx, elevation + 0.91, rz]);
    }
  }
  tube(stair, m.brass, 0.029, handrail);
  tube(stair, m.bronze, 0.014, spindles);
  cylinder(stair, m.charcoal, 0, galleryLevel / 2 + 0.09, 0, 0.128, 0.15, galleryLevel + 0.18);
  cylinder(stair, m.brass, 0, galleryLevel + 0.17, 0, 0.15, 0.17, 0.11);
  // Stay clear of the underside while walking. The stair path follows each tread separately.
  wall(x, z, x, z, outer + 0.036);
}

function overhead(root, m) {
  for (const z of [-4.4, -6.2, -8.0]) {
    box(root, m.charcoal, 0, 6.93, z, 5.76, 0.17, 0.5);
    for (const x of [-2.15, -0.72, 0.72, 2.15]) {
      box(root, m.metal, x, 6.811, z, 0.92, 0.075, 0.46);
      box(root, m.luminous, x, 6.77, z, 0.69, 0.025, 0.306);
      for (const shift of [-0.22, 0, 0.22]) box(root, m.charcoal, x + shift, 6.754, z, 0.013, 0.012, 0.34);
    }
  }
}

export function buildBar(mat, wall) {
  const room = group('Quark’s bar');
  // The plan fixes the stair centers, counter bends and service footprint.
  // Stool positions, joinery, deck heights and gate depths are fitted.
  for (let i = 1; i < wallRun.length; i++) wallSection(room, mat, wallRun[i - 1], wallRun[i], wall);
  barCounter(room,mat,wall);
  serviceIsland(room,mat,wall);
  for (const x of [-0.80, 0.80]) stool(room, mat, wall, x, -4.34);
  for (const side of [-1, 1]) {
    stool(room, mat, wall, side * 2.18, -5.21);
    gameTable(room, mat, wall, side * 3.73, -3.95, side);
    spiral(room,mat,wall,...spiralHub(side),side);
  }
  backbar(room, mat, wall);
  gallery(room, mat);
  const lettering=group('Balcony sign');
  lettering.position.y=galleryLevel-3.13;
  room.add(lettering);
  sign(lettering, mat);
  overhead(room, mat);
  return room;
}
