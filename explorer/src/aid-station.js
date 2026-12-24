import { ExtrudeGeometry, MeshStandardMaterial, Shape } from 'three';
import { letters } from './fronts.js';
import { batch, box, group, put } from './parts.js';

const enamel = new MeshStandardMaterial({
  name: 'Aid station enamel', color: 0xc9cdc1, roughness: .46, metalness: .17,
});
const pad = new MeshStandardMaterial({
  name: 'Aid station upholstery', color: 0x44595e, roughness: .89,
});

function panel(g, material, x, y, z, width, height, cut, depth) {
  const a = width / 2, b = height / 2;
  const shape = new Shape();
  shape.moveTo(-a + cut, -b);
  shape.lineTo(a - cut, -b);
  shape.lineTo(a, -b + cut);
  shape.lineTo(a, b - cut);
  shape.lineTo(a - cut, b);
  shape.lineTo(-a + cut, b);
  shape.lineTo(-a, b - cut);
  shape.lineTo(-a, -b + cut);
  shape.closePath();
  return put(g, new ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material, x, y, z);
}

function header(g, m) {
  panel(g, m.rust, 0, 2.183, .079, 2.82, .288, .086, .047);
  panel(g, m.charcoal, .06, 2.183, .125, 2.60, .204, .063, .021);
  const sign = group('Emergency aid sign');
  sign.position.x = .11;
  g.add(sign);
  letters(sign, 'EMERGENCY AID', m.luminous, 1.91, 2.182, .124, .148);
  for (const x of [-1.25, 1.27]) box(g, m.amber, x, 2.183, .151, .042, .095, .018);
}

function cabinet(g, m) {
  panel(g, m.charcoal, -.666, 1.041, .065, 1.45, 2.08, .09, .269);
  panel(g, enamel, -.666, 1.128, .329, 1.32, 1.79, .085, .044);
  panel(g, m.glassDark, -.666, 1.482, .372, 1.175, .813, .063, .032);
  panel(g, m.rust, -.666, .637, .373, 1.174, .608, .064, .033);
  for (const x of [-1.066, -.665, -.266]) {
    panel(g, m.metal, x, 1.480, .401, .31, .669, .045, .026);
    panel(g, enamel, x, 1.480, .425, .254, .555, .037, .023);
    box(g, m.glassDark, x, 1.597, .45, .164, .102, .016);
    box(g, m.teal, x, 1.597, .46, .104, .022, .011);
    box(g, m.charcoal, x, 1.31, .452, .139, .043, .024);
  }
  for (const x of [-.96, -.37]) {
    box(g, m.bronze, x, .641, .431, .434, .421, .058);
    box(g, m.charcoal, x, .641, .464, .306, .072, .028);
  }
}

function consoleAndBench(g, m) {
  const screen = group('Aid status console');
  screen.position.set(.758, 1.414, .208);
  screen.rotation.x = -.20;
  g.add(screen);
  panel(screen, m.bronze, 0, 0, -.046, 1.12, .613, .112, .095);
  panel(screen, m.glassDark, 0, .015, .046, .958, .464, .064, .029);
  panel(screen, enamel, -.228, .016, .074, .321, .323, .066, .021);
  for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
    box(screen, m.teal, -.228, .018, .102, .200, .043, .014).rotation.z = angle;
  }
  for (const [i, width] of [.285, .216, .257, .187].entries()) {
    box(screen, i === 1 ? m.amber : m.teal, .224, .133 - i * .078, .086, width, .025, .013);
  }
  box(g, m.charcoal, .759, .189, .273, 1.19, .378, .44);
  box(g, m.bronze, .759, .391, .354, 1.23, .103, .572);
  box(g, pad, .759, .466, .369, 1.19, .053, .544);
  box(g, pad, .759, .699, .153, 1.19, .385, .168);
  box(g, m.amber, .759, .382, .644, .844, .022, .017);
}

export function aidStation(m) {
  const g = group('Unattended aid station');
  panel(g, m.charcoal, 0, 1.163, 0, 2.88, 2.326, .112, .082);
  header(g, m);
  cabinet(g, m);
  consoleAndBench(g, m);
  const outline = [
    [-1.44, 0], [1.44, 0], [1.44, .09], [1.394, .09],
    [1.394, .665], [.12, .665], [.12, .49], [-1.395, .49], [-1.395, .09], [-1.44, .09],
  ];
  const walls = outline.map(([x, z], i) => [x, z, ...outline[(i + 1) % outline.length], .012]);
  return { mesh: batch(g), walls };
}
