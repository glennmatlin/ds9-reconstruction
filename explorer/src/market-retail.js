import {
  CylinderGeometry, DoubleSide, LatheGeometry, MeshStandardMaterial,
  OctahedronGeometry, TorusGeometry, Vector2,
} from 'three';
import { box, group, put, slab } from './parts.js';
import { locate } from './ring-layout.js';

const finish = (name, color, roughness = .66, metalness = .08) =>
  new MeshStandardMaterial({ name, color, roughness, metalness, side: DoubleSide });
const blue = finish('Salon blue upholstery', 0x31595c, .91);
const mirror = finish('Salon pewter mirror', 0x9faeb2, .19, .58);
const rose = finish('Jewelry rose velvet', 0x67444f, .97);
const dark = finish('Jewelry blue velvet', 0x282d47, .94);
const blueStone = finish('Blue cut stone', 0x24619c, .25, .26);
const greenStone = finish('Olive cut stone', 0x3c986f, .23, .22);
const giftGlaze = finish('Gift ceramic glaze', 0x48958e, .33, .08);
const cloth = finish('Gift textile', 0x9d5350, .88, .01);
const glazing = new MeshStandardMaterial({
  name: 'Retail case glass', color: 0x9fced3, roughness: .21, opacity: .24,
  transparent: true, depthWrite: false, side: DoubleSide,
});
const smallStone = new OctahedronGeometry(1);
const gemBand = new TorusGeometry(.108, .017, 6, 15);
const wrappingLoop = new TorusGeometry(.172, .025, 6, 16);
const toiletries = new CylinderGeometry(.055, .070, .209, 9);
const caps = new CylinderGeometry(.032, .032, .058, 8);

function rect(w, d, cut = .10) {
  const x = w / 2, z = d / 2;
  return [[-x + cut,-z], [x - cut,-z], [x,-z + cut], [x,z - cut],
    [x - cut,z], [-x + cut,z], [-x,z - cut], [-x,-z + cut]];
}

function fixture(g, wall, name, x, z, angle, outline) {
  const unit = group(name);
  unit.position.set(x, 0, z);
  unit.rotation.y = angle;
  g.add(unit);
  const pose = { x, z, angle };
  const points = outline.map(p => locate(pose, ...p));
  for (const [i, a] of points.entries()) wall(...a, ...points[(i + 1) % points.length], .022);
  return unit;
}

function prism(g, mat, profile, x, y, z, segments = 18) {
  const geo = new LatheGeometry(profile.map(([radius,h]) => new Vector2(radius,h)), segments);
  return put(g, geo, mat, x, y, z);
}

function rail(g, mat, [x,z], [a,b], y, h, d) {
  const bar = box(g, mat, (x + a) / 2, y, (z + b) / 2, Math.hypot(a - x, b - z), h, d);
  bar.rotation.y = -Math.atan2(b - z, a - x);
}

function readout(g, m, x, z, y) {
  const display = group('Recessed payment terminal');
  display.position.set(x, y, z);
  display.rotation.x = -.36;
  g.add(display);
  box(display, m.metal, 0, 0, 0, .38, .27, .062);
  box(display, m.glassDark, .022, .016, .039, .286, .204, .018);
  for (const [i, w] of [.164, .114, .192].entries()) {
    box(display, i === 1 ? m.amber : m.teal, -.085 + w / 2, .075 - i * .055, .053, w, .013, .011);
  }
}

function counter(g, m, wall, x, z, yaw, w, d, front) {
  const rim = rect(w, d, .14);
  const unit = fixture(g, wall, 'Staff service counter', x, z, yaw, rim);
  slab(unit, m.charcoal, rim, .085, .17);
  slab(unit, front, rect(w - .10, d - .08, .13), .526, .76);
  slab(unit, m.bronze, rim, .931, .106);
  slab(unit, m.metal, rect(w - .06, d - .07, .13), 1.002, .051);
  box(unit, m.glassDark, 0, .584, d / 2 - .038, w * .70, .38, .025);
  box(unit, m.amber, 0, .820, d / 2 - .023, w * .67, .024, .018);
  readout(unit, m, -w * .25, .02, 1.19);
  return unit;
}

function mirrorBay(g, m, wall, z) {
  const station = fixture(g, wall, 'Faceted salon mirror and dresser', -2.99, z, Math.PI / 2, rect(1.60, .62));
  box(station, m.charcoal, 0, 1.18, -.201, 1.57, 2.36, .182);
  const surround = [[-.66,-.041],[.66,-.041],[.73,.005],[.64,.106],[-.64,.106],[-.73,.005]];
  slab(station, m.bronze, surround, 1.742, 1.33);
  box(station, mirror, 0, 1.737, .109, 1.097, 1.15, .026);
  for (const s of [-1, 1]) {
    box(station, m.metal, s * .586, 1.727, .125, .077, 1.192, .043);
    box(station, m.luminous, s * .585, 1.711, .151, .025, 1.081, .014);
  }
  box(station, m.trim, 0, .848, .119, 1.46, .096, .361);
  box(station, m.bronze, 0, .684, .084, 1.32, .231, .279);
  box(station, m.metal, 0, .710, .232, .614, .034, .031);
  for (const [i, material] of [m.cream, giftGlaze, m.metal, m.rust].entries()) {
    const x = .21 + i * .136, y = 1.01 + (i % 2) * .037;
    put(station, toiletries, material, x, y, .18).scale.y = 1 + (i % 2) * .32;
    put(station, caps, m.charcoal, x, y + .13 + (i % 2) * .038, .18);
  }
  for (const x of [-.55, -.353]) {
    box(station, m.trim, x, .926, .144, .163, .058, .197);
    box(station, m.wall, x, .960, .144, .159, .014, .184);
  }
}

function stylingChair(g, m, wall, z, x = -1.84, wash = false) {
  const unit = fixture(g, wall, wash ? 'Reclined shampoo chair' : 'Hydraulic styling chair',
    x, z, -Math.PI / 2, rect(1.18, wash ? 1.73 : 1.45, .18));
  prism(unit, m.metal, [[0,0],[.425,0],[.434,.038],[.352,.093],[.143,.124],[.109,.305],[.179,.355]], 0, 0, -.031);
  slab(unit, m.charcoal, rect(.794, .637), .406, .122);
  slab(unit, blue, rect(.748, .611), .507, .095);
  const back = box(unit, blue, 0, .813, -.289, .700, .655, .159);
  back.rotation.x = wash ? -.44 : -.125;
  box(unit, m.bronze, 0, .801, -.387, .649, .635, .066).rotation.x = back.rotation.x;
  for (const s of [-1, 1]) {
    box(unit, m.metal, s * .454, .588, -.019, .054, .185, .067);
    box(unit, blue, s * .449, .695, -.028, .144, .075, .489);
  }
  box(unit, m.metal, 0, .255, .413, .352, .055, .170).rotation.x = -.32;
  box(unit, m.charcoal, 0, .233, .579, .572, .055, .179);
  box(unit, m.metal, 0, .273, .593, .525, .039, .135);
  if (wash) {
    prism(unit, m.trim, [[0,0],[.23,0],[.32,.205],[.423,.269],[.441,.342],[.381,.357],[.324,.284],[.185,.233]],
      0, .857, -.395);
  }
}

function barber(g, m, wall) {
  for (const z of [2.31, 4.19]) {
    mirrorBay(g, m, wall, z);
    stylingChair(g, m, wall, z);
  }
  stylingChair(g, m, wall, 6.56, -2.04, true);
  const bench = fixture(g, wall, 'Salon waiting bench', 2.735, 3.15, Math.PI / 2, rect(2.27, .892, .14));
  slab(bench, m.charcoal, rect(2.27, .89, .14), .184, .368);
  slab(bench, m.bronze, rect(2.19, .85, .13), .412, .116);
  for (const s of [-1, 1]) box(bench, blue, s * .528, .509, .054, .991, .109, .632);
  box(bench, blue, 0, .746, .287, 2.05, .382, .184).rotation.x = -.162;
  counter(g, m, wall, 2.50, 6.26, Math.PI / 2, 1.72, .91, m.rust);
  const view = [.53, 3.35];
  return {
    path: [[0,.7], [0,1.77], view, [.51,5.35], [-.49,6.25], [-.52,7.37],
      [1.33,7.34], [1.34,5.10], [1.01,3.60], [.35,1.67], [0,.7]],
    view, target: [-2.99,4.19], pitch: -.102,
  };
}

function jewel(g, m, x, z, y, i) {
  const metal = i % 3 ? m.brass : m.metal, stone = i % 2 ? blueStone : greenStone;
  const pad = box(g, i % 3 ? rose : dark, x, y, z, .31, .051, .342);
  pad.rotation.y = i * .20;
  const ring = put(g, gemBand, metal, x, y + .122, z + .025);
  ring.rotation.set(-.33, i * .21, i * .17);
  const gem = put(g, smallStone, stone, x, y + .227, z - .007);
  gem.scale.set(.079, .073, .061);
  gem.rotation.y = i * .53;
}

function displayCase(g, m, wall, x, z, angle, w, d, n) {
  const plan = rect(w, d, .16);
  const unit = fixture(g, wall, 'Low glazed jewelry showcase', x, z, angle, plan);
  slab(unit, m.charcoal, plan, .098, .196);
  slab(unit, m.bronze, rect(w - .09, d - .08, .13), .494, .656);
  slab(unit, dark, plan, .862, .081);
  slab(unit, glazing, rect(w - .075, d - .075, .145), 1.247, .022);
  for (const [i,a] of plan.entries()) {
    const b = plan[(i + 1) % plan.length];
    rail(unit, glazing, a, b, 1.074, .353, .014);
    rail(unit, m.brass, a, b, 1.25, .032, .041);
    rail(unit, m.bronze, a, b, .894, .052, .034);
    box(unit, m.bronze, a[0], 1.068, a[1], .044, .359, .048);
  }
  for (let j = 0; j < n; j++) {
    const u = n > 5 ? (j % 2 ? .39 : -.39) : 0;
    const rows = n > 5 ? n / 2 : n;
    const v = ((Math.floor(n > 5 ? j / 2 : j) + .5) / rows - .5) * (d - .13);
    jewel(unit, m, u, v, .934, j);
  }
}

function gems(g, m, wall) {
  displayCase(g, m, wall, 0, 4.10, 0, 1.93, 2.47, 10);
  displayCase(g, m, wall, -2.83, 4.02, 0, .89, 2.43, 5);
  displayCase(g, m, wall, 2.83, 5.34, 0, .89, 2.47, 5);
  const niche = fixture(g, wall, 'Jewelry wall and select display ledge', 0, 7.76, Math.PI, rect(4.91, .90, .18));
  box(niche, dark, 0, 1.1695, -.18, 4.78, 2.339, .499);
  box(niche, m.metal, 0, .833, .197, 4.62, .114, .458);
  for (const [i,x] of [-1.54,0,1.54].entries()) {
    box(niche, m.bronze, x, 1.586, .097, 1.37, 1.352, .074);
    box(niche, rose, x, 1.591, .147, 1.196, 1.188, .039);
    box(niche, m.luminous, x, 2.143, .171, 1.017, .033, .027);
    for (const s of [-1,1]) {
      box(niche, m.metal, x + s * .357, 1.129, .25, .375, .049, .286);
      jewel(niche, m, x + s * .355, .251, 1.179, i + s * 2);
    }
    put(niche, smallStone, i === 1 ? greenStone : blueStone, x, 1.765, .247).scale.set(.172,.245,.101);
  }
  const view = [-1.65, 4.44];
  return {
    path: [[0,.7], [0,1.75], [-1.64,2.25], view, [-1.64,6.25], [-.89,6.74],
      [1.65,6.73], [1.67,3.64], [1.48,2.11], [0,1.72], [0,.7]],
    view, target: [.74,4.03], pitch: -.225,
  };
}

function packet(g, m, x, y, z, width, height, depth, mat) {
  box(g, mat, x, y + height / 2, z, width, height, depth);
  box(g, m.bronze, x, y + height + .012, z, width + .008, .023, depth + .008);
  box(g, m.cream, x + width * .19, y + height / 2, z + depth / 2 + .009, width * .27, .047, .012);
  box(g, m.charcoal, x - width * .245, y + height / 2, z + depth / 2 + .009, .042, height, .018);
}

function vessel(g, m, x, z, y, scale) {
  const profiles = [[0,0],[.095,0],[.104,.049],[.154,.095],[.162,.197],
    [.13,.284],[.069,.342],[.076,.388],[.062,.39],[.054,.345]];
  const pot = prism(g, giftGlaze, profiles, x, y, z, 15);
  pot.scale.setScalar(scale);
  prism(g, m.brass, [[.147,.089],[.158,.097],[.163,.109],[.163,.117]],
    x, y, z, 15).scale.setScalar(scale);
}

function giftShelf(g, m, wall, x, z, angle, width) {
  const depth = .76;
  const unit = fixture(g, wall, 'Gift gallery display cabinet', x, z, angle, rect(width, depth));
  box(unit, m.rust, 0, 1.159, -.293, width, 2.317, .118);
  for (const s of [-1,1]) box(unit, m.bronze, s * (width / 2 - .05), 1.145, 0, .1, 2.29, depth);
  for (const [row,y] of [.39,1.035,1.684,2.277].entries()) {
    box(unit, m.metal, 0, y, 0, width, .091, depth);
    box(unit, m.amber, 0, y - .051, .331, width - .175, .026, .038);
    if (row === 3) continue;
    for (let j = 0; j < Math.floor(width / .52); j++) {
      const px = .275 - width / 2 + j * .52;
      if ((row + j) % 3 === 1) vessel(unit, m, px, .021, y + .045, .97 + .135 * (j % 3));
      else packet(unit, m, px, y + .045, .053, .37, .198 + (row + j) % 3 * .065, .41, j % 2 ? cloth : m.wall);
    }
  }
}

function gifts(g, m, wall) {
  giftShelf(g,m,wall,-2.896,5.67,Math.PI / 2,2.74);
  giftShelf(g,m,wall,2.896,2.02,-Math.PI / 2,2.09);
  giftShelf(g,m,wall,-.40,7.831,Math.PI,4.80);
  const stand = fixture(g,wall,'Offset souvenir table',-.72,3.18,.10,rect(1.85,1.38,.23));
  slab(stand,m.bronze,rect(1.43,1.00,.25),.278,.556);
  slab(stand,m.metal,rect(1.85,1.38,.23),.621,.129);
  slab(stand,cloth,rect(1.67,1.20,.21),.699,.027);
  for (const [i,[x,z]] of [[-.51,-.25],[0,-.28],[.49,-.158],[-.36,.32],[.33,.35]].entries()) {
    if (i === 2) vessel(stand,m,x,z,.714,1.26);
    else packet(stand,m,x,.715,z,.33,.199 + i * .012,.36,i % 2 ? giftGlaze : m.trim);
  }
  const plinth = fixture(g,wall,'Souvenir orrery plinth',1.56,5.72,0,rect(1.19,1.34,.24));
  slab(plinth,m.charcoal,rect(1.19,1.34,.24),.09,.18);
  slab(plinth,m.bronze,rect(1.02,1.15,.20),.583,.869);
  slab(plinth,m.trim,rect(1.185,1.325,.24),1.064,.119);
  prism(plinth,m.bronze,[[0,0],[.196,0],[.191,.028],[.080,.140],[.062,.161]],0,1.127,0,14);
  const sphere = put(plinth,smallStone,giftGlaze,0,1.55,0);
  sphere.rotation.y = .402;
  sphere.scale.set(.24,.24,.24);
  const a = put(plinth,wrappingLoop,m.brass,0,1.55,0);
  a.rotation.set(.88,.37,.12);
  a.scale.setScalar(2.22);
  const b = put(plinth,wrappingLoop,m.metal,0,1.55,0);
  b.rotation.set(.26,.22,.84);
  b.scale.setScalar(2.51);
  const view = [.30,6.99];
  return {
    path: [[0,.7],[.49,1.65],[.84,3.28],[.48,4.58],[.37,5.74],view,[2.57,7.03],
      [2.49,4.64],[1.54,4.28],[.94,3.36],[.64,1.47],[0,.7]],
    view,target:[1.56,5.72],pitch:-.093,
  };
}

function supplyRack(g, m, wall, x, z, yaw, w, d, low) {
  const rim = rect(w,d,.092);
  const rack = fixture(g,wall,low?'Double-sided supply island':'Fitted ship supply rack',x,z,yaw,rim);
  const top = low ? 1.51 : 2.51;
  box(rack,m.charcoal,0,top / 2,low ? 0 : -d / 2 + .049,w-.065,top,.088);
  box(rack,m.charcoal,0,.096,0,w,.192,d);
  for (const s of [-1,1]) box(rack,m.bronze,s*(w-.080)/2,top/2,0,.080,top,d);
  const rows = low ? [.231,.851,1.486] : [.231,.931,1.631,2.486];
  const sides = low ? [-1,1] : [1];
  for (const [row,y] of rows.entries()) {
    box(rack,m.metal,0,y,0,w,.069,d-.01);
    for (const s of sides) {
      const shelfFace = group('Stock containers');
      shelfFace.rotation.y = s<0 ? Math.PI : 0;
      rack.add(shelfFace);
      box(shelfFace,m.bronze,0,y+.037,d*.487,w-.094,.069,.041);
      if (row === rows.length - 1) continue;
      const columns = Math.floor(w / .50);
      for (let c = 0; c < columns; c++) {
        if ((row*2+c)%7 === 4) continue;
        const px = (c - (columns - 1) / 2) * .50;
        const ht = .23 + (c * 3 + row) % 5 * .057;
        const material = [m.wall,m.cream,m.rust,m.metal][(c+row)%4];
        packet(shelfFace,m,px,y+.035,d*(low?.245:.106),.408,ht,d*(low?.424:.669),material);
        if (row===0 && c%3===1) box(shelfFace,m.metal,px,y+ht*.57,d*.466,.126,.047,.026);
      }
    }
  }
}

function shipStore(g, m, wall) {
  counter(g,m,wall,-2.52,1.64,Math.PI / 2,1.89,1.11,m.metal);
  supplyRack(g,m,wall,-2.84,5.14,Math.PI/2,4.24,.95,false);
  supplyRack(g,m,wall,2.84,5.05,-Math.PI/2,4.15,.91,false);
  supplyRack(g,m,wall,.693,5.22,-Math.PI/2,3.10,1.33,true);
  const pack = counter(g,m,wall,-.62,7.85,Math.PI,3.07,.735,m.rust);
  packet(pack,m,.43,1.031,.024,.557,.218,.444,m.cream);
  packet(pack,m,1.037,1.031,.008,.422,.282,.386,m.wall);
  const view = [-.99,5.42];
  return {
    path:[[0,.7],[.12,2.27],[-.91,3.45],view,[-1.00,7.11],[2.02,7.13],
      [2.02,4.21],[1.85,3.35],[.83,2.87],[0,1.74],[0,.7]],
    view,target:[.68,5.31],pitch:-.205,
  };
}

const retail = { barber, gems, gift: gifts, store: shipStore };

export function furnishRetail(g,m,id,wall) {
  return retail[id](g,m,wall);
}
