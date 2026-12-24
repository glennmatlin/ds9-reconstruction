import * as THREE from 'three';
import {box, group, put, slab} from './parts.js';
import {replimatBank,replimatTables} from './replimat-plan.js';

// Stage 17's CAFe footprint and the Technical Manual's self-service
// Replimat description inform the layout. The finishes and fixture forms
// are provisional interpretations of Cardassian station fittings.
function fixture(parent, name, x, z, angle = 0) {
  const node = group(name);
  node.position.set(x, 0, z);
  node.rotation.y = angle;
  parent.add(node);
  return node;
}

function along(node, x, z) {
  const angle = node.rotation.y;
  return [
    node.position.x + Math.cos(angle) * x + Math.sin(angle) * z,
    node.position.z - Math.sin(angle) * x + Math.cos(angle) * z
  ];
}

function boundary(node, wall, points, radius = 0.02) {
  const outline = points.map(([x, z]) => along(node, x, z));
  for (const [index, point] of outline.entries()) {
    wall(...point, ...outline[(index + 1) % outline.length], radius);
  }
}

function cylinder(g, m, x, y, z, top, bottom, height, segments = 16) {
  return put(g, new THREE.CylinderGeometry(top, bottom, height, segments), m, x, y, z);
}

function blade(g, material, outline, thickness, z, holes = []) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) {
    shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1
  });
  return put(g, geometry, material, 0, 0, z);
}

const pantryOpening = [
  [-0.367, 0.99], [0.367, 0.99], [0.46, 1.355], [0.359, 1.729],
  [0.19, 1.854], [-0.19, 1.854], [-0.359, 1.729], [-0.46, 1.355]
];

const cabinetFace = [
  [-0.56, 0.14], [0.56, 0.14], [0.612, 0.83], [0.624, 1.64],
  [0.55, 2.115], [0.37, 2.37], [-0.37, 2.37], [-0.55, 2.115],
  [-0.624, 1.64], [-0.612, 0.83]
];

function recessInterior(g, m) {
  blade(g, m.charcoal, pantryOpening, 0.037, -0.111);
  const outline = pantryOpening.map(([x, y]) => [x * 0.87, 1.386 + (y - 1.386) * 0.87]);
  blade(g, m.glassDark, outline, 0.026, -0.069);
  for (const sign of [-1, 1]) {
    box(g, m.bronze, sign * 0.335, 1.31, 0.11, 0.047, 0.40, 0.36).rotation.z = sign * 0.18;
    box(g, m.trim, sign * 0.363, 1.48, 0.08, 0.032, 0.39, 0.339).rotation.z = -sign * 0.23;
  }
  box(g, m.charcoal, 0, 1.739, 0.12, 0.566, 0.11, 0.43);
  box(g, m.luminous, 0, 1.68, 0.107, 0.397, 0.018, 0.12);
  box(g, m.bronze, 0, 1.40, -0.031, 0.485, 0.194, 0.043);
  box(g, m.charcoal, 0, 1.403, -0.004, 0.435, 0.152, 0.027);
  for (let i = 0; i < 7; i++) {
    box(g, i === 3 ? m.luminous : m.metal, (i - 3) * 0.053, 1.407, 0.014, 0.023, 0.092, 0.017);
  }
  slab(g, m.rust, [[-0.39,-0.105],[0.39,-0.105],[0.40,0.26],
    [0.30,0.358],[-0.30,0.358],[-0.40,0.26]], 0.98, 0.065, 0.009);
  box(g, m.charcoal, 0, 1.015, 0.123, 0.48, 0.032, 0.303);
  cylinder(g, m.bronze, 0, 1.032, 0.12, 0.138, 0.138, 0.01);
  cylinder(g, m.charcoal, 0, 1.039, 0.12, 0.110, 0.110, 0.01);
  for (const [x, mat] of [[-0.29, m.amber], [0.29, m.teal]]) {
    box(g, mat, x, 0.982, 0.358, 0.067, 0.021, 0.014);
  }
}

function selector(g, m, x) {
  const panel = group('Replicator selector');
  panel.position.set(x, 1.611, 0.385);
  panel.rotation.z = -Math.sign(x) * 0.11;
  g.add(panel);
  box(panel, m.charcoal, 0, 0, 0.012, 0.107, 0.363, 0.041);
  box(panel, m.glassDark, 0, 0.049, 0.035, 0.079, 0.244, 0.014);
  for (let i = 0; i < 5; i++) {
    box(panel, i > 2 ? m.amber : m.teal, 0, 0.135 - i * 0.04, 0.045, 0.043, 0.015, 0.014);
  }
  box(panel, m.bronze, 0, -0.106, 0.036, 0.079, 0.055, 0.024);
  box(panel, m.amber, 0, -0.107, 0.052, 0.029, 0.021, 0.011);
}

function replicator(root, m, offset, number) {
  const bay = fixture(root, 'Replicator bay ' + number, offset, 0);
  bay.scale.set(.505,1,.475);
  box(bay, m.charcoal, 0, 1.15, -0.294, 1.243, 2.3, 0.28);
  blade(bay, m.metal, cabinetFace, 0.46, -0.16, [pantryOpening]);
  const bezel = pantryOpening.map(([x, y]) => [x * 1.069, 1.387 + (y - 1.387) * 1.075]);
  blade(bay, m.brass, bezel, 0.026, 0.293, [pantryOpening]);
  box(bay, m.rust, 0, 0.587, 0.331, 0.938, 0.458, 0.066);
  box(bay, m.bronze, 0, 0.587, 0.367, 0.808, 0.373, 0.021);
  box(bay, m.charcoal, 0, 0.126, 0.276, 1.132, 0.24, 0.14);
  box(bay, m.glassDark, 0, 2.021, 0.33, 0.633, 0.21, 0.061);
  for (const [i, x] of [-0.189, -0.067, 0.069, 0.196].entries()) {
    box(bay, i === 1 ? m.amber : m.teal, x, 2.021, 0.364, 0.068 + i * 0.005, 0.046, 0.016);
  }
  for (let i = -4; i <= 4; i++) {
    box(bay, m.charcoal, i * 0.082, 0.513, 0.384, 0.043, 0.061, 0.015);
  }
  selector(bay, m, 0.515);
  recessInterior(bay, m);
}

function replicators(g, m, wall) {
  const {point,angle,width}=replimatBank;
  const counter = fixture(g, 'Replimat self-service bank', ...point, angle);
  box(counter, m.charcoal, 0, 0.113, -0.020, width, 0.225, 0.354);
  box(counter, m.bronze, 0, 2.379, -0.006, width-.01, 0.131, 0.352);
  box(counter, m.charcoal, 0, 2.459, -0.021, width-.02, 0.1, 0.313);
  box(counter, m.amber, 0, 2.411, 0.173, width-.03, 0.022, 0.023);
  for (const side of [-1, 1]) {
    box(counter, m.rust, side * (width/2-.031), 1.22, -0.018, 0.058, 2.267, 0.339);
    box(counter, m.brass, side * (width/2-.034), 1.232, 0.153, 0.028, 1.975, 0.025);
  }
  for (const [i, x] of [-.323,.323].entries()) replicator(counter, m, x, i + 1);
  boundary(counter, wall, [[-width/2,-.208],[width/2,-.208],
    [width/2,.224],[-width/2,.224]], .035);
}

function chair(root, m, wall, x, z, angle) {
  const seat = fixture(root, 'Replimat dining chair', x, z, angle);
  cylinder(seat, m.charcoal, 0, 0.044, 0, 0.17, 0.24, 0.088, 9);
  cylinder(seat, m.bronze, 0, 0.237, 0, 0.046, 0.062, 0.35, 10);
  const plan = [[-0.166,-0.213],[0.166,-0.213],[0.222,-0.104],[0.187,0.191],
    [-0.187,0.191],[-0.222,-0.104]];
  slab(seat, m.metal, plan, 0.443, 0.07, 0.014);
  slab(seat, m.rust, plan.map(([u,v])=>[u*0.936,v*0.932]), 0.489, 0.045, 0.018);
  for (const side of [-1,1]) {
    box(seat, m.bronze, side * 0.153, 0.661, 0.161, 0.046, 0.411, 0.043).rotation.x = 0.168;
  }
  const back = [[-0.168,0.615],[0.168,0.615],[0.216,0.791],[0.19,0.943],
    [0.119,0.998],[-0.119,0.998],[-0.19,0.943],[-0.216,0.791]];
  blade(seat, m.metal, back, 0.063, 0.177);
  blade(seat, m.rust, back.map(([u,v])=>[u*0.766,0.800+(v-0.8)*0.737]), 0.023, 0.160);
  box(seat, m.bronze, 0, 0.91, 0.157, 0.135, 0.025, 0.012);
  wall(x,z,x,z,0.323);
}

function saucer(g, m, x, z) {
  cylinder(g, m.trim, x, 0.794, z, 0.094, 0.058, 0.021, 12);
  cylinder(g, m.wall, x, 0.808, z, 0.071, 0.071, 0.009, 12);
}

function table(g, m, wall, x, z, radius, seats, title) {
  const dinette = fixture(g, title, x, z);
  cylinder(dinette, m.charcoal, 0, 0.051, 0, radius * 0.58, radius * 0.63, 0.102, 12);
  cylinder(dinette, m.metal, 0, 0.387, 0, 0.126, 0.106, 0.613, 12);
  cylinder(dinette, m.bronze, 0, 0.343, 0, 0.131, 0.135, 0.058, 12);
  cylinder(dinette, m.charcoal, 0, 0.716, 0, radius, radius * 0.93, 0.082, 36);
  cylinder(dinette, m.brass, 0, 0.749, 0, radius, radius, 0.036, 36);
  cylinder(dinette, m.metal, 0, 0.771, 0, radius * 0.975, radius, 0.032, 36);
  cylinder(dinette, m.charcoal, 0, 0.786, 0, radius * 0.62, radius * 0.62, 0.007, 28);
  for (const [index, angle] of seats.entries()) {
    const c = Math.cos(angle), s = Math.sin(angle);
    chair(dinette, m, (...args)=>{
      const [cx,cz,ex,ez,r]=args;
      wall(...along(dinette,cx,cz),...along(dinette,ex,ez),r);
    }, c * (radius + 0.42), s * (radius + 0.42), Math.PI / 2 - angle);
    if (index === 0) saucer(dinette, m, c * radius * 0.51, s * radius * 0.51);
  }
  wall(x,z,x,z,radius + 0.023);
}

export function furnishReplimat(g,m,wall) {
  const room = group('Replimat seating and replicators');
  g.add(room);
  replicators(room,m,wall);
  for(const {point,radius,seats,name} of replimatTables)table(room,m,wall,...point,radius,seats,name);
}
