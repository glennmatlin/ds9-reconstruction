import { faces } from './model.mjs';
import { cut } from '../measurement/profiles.mjs';
import { raster } from '../measurement/surface-lines.mjs';

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const number = x => Number(x.toFixed(2));
const xy = p => p.slice(0, 2).map(number).join(',');
const points = faces.flatMap(face => face.p);

function frame(project, width, height) {
  const projected = points.map(project);
  const limits = [0, 1].map(i => {
    const a = projected.map(p => p[i]);
    return [Math.min(...a), Math.max(...a)];
  });
  const scale = Math.min(...limits.map(([lo, hi], i) => [width, height][i] / (hi - lo)));
  return p => project(p).map((x, i) => i === 2 ? x :
    (x - (limits[i][0] + limits[i][1]) / 2) * scale + [width, height][i] / 2);
}

export function assembly() {
  const a = 0.68, b = 0.46;
  const across = [Math.sin(a), 0, -Math.cos(a)];
  const out = [Math.cos(a), 0, Math.sin(a)];
  const fit = frame(p => [
    dot(across, p), Math.sin(b) * dot(out, p) - Math.cos(b) * p[1],
    80 + Math.cos(b) * dot(out, p) + Math.sin(b) * p[1]
  ], 656, 410);
  const view = p => fit(p).map((x, i) => i < 2 ? x + 12 : x);
  const traced = raster(faces, 680, 434, view, z => z);
  const skin = faces.map(({ p, n, mat }) => {
    const tri = p.map(view);
    const l = Math.abs(dot(n, [0.39, 0.87, -0.3]));
    const palette = mat.endsWith('_tip') ? [242, 175, 98] : [154, 196, 207];
    const ink = 'rgb(' + palette.map(v => Math.round(v * (.23 + .58 * l))).join(',') + ')';
    return { depth: tri.reduce((s, q) => s + q[2], 0), shape:
      '<path fill="' + ink + '" stroke="' + ink + '" stroke-width=".55" d="M' + tri.map(xy).join(' ') + 'Z"/>' };
  }).sort((a, b) => a.depth - b.depth).map(t => t.shape).join('\n');
  const outlines = traced.paths.map((d, i) =>
    '<path fill="none" stroke="' + ['#94bbc5', '#b1d6df', '#edfcff'][i] +
    '" stroke-width="' + [.7, 1.05, 1.5][i] + '" d="' + d + '"/>').join('\n');
  return { area: traced.area, svg: skin + '\n' + outlines };
}

export function slice() {
  const view = frame(([x,,z]) => [-z, x], 400, 300);
  return faces.flatMap(({ p, mat }) => {
    const segment = cut(p, 1, 0);
    if (!segment) return [];
    return ['<path stroke="' + (mat.endsWith('_tip') ? '#ffbd73' : '#b2e2ec') +
      '" d="M' + segment.map(q => xy(view(q))).join(' ') + '"/>'];
  });
}

export function plate() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 590" width="1200" height="590" role="img" aria-labelledby="title desc">',
    '<title id="title">Docking jaw study</title>',
    '<desc id="desc">An oblique view of two tapered docking jaws and a horizontal section through the same geometry. The inner ribs appear in amber.</desc>',
    '<rect width="1200" height="590" fill="#101b24"/>',
    '<path stroke="#344856" d="M728 36V554M36 87H1164M36 517H1164"/>',
    '<g font-family="system-ui,sans-serif" fill="#e7f4f8" font-size="24" font-weight="600">',
    '<text x="38" y="60">Docking jaws</text><text x="765" y="60">Horizontal section</text></g>',
    '<g transform="translate(28 85)" stroke-linejoin="round">' + assembly().svg + '</g>',
    '<g transform="translate(761 152)" fill="none" stroke-width="2.5" stroke-linecap="round">',
    '<path stroke="#425d69" stroke-width="1" stroke-dasharray="6 7" d="M200 -25V325M0 150H400"/>',
    ...slice(), '</g>',
    '<g font-family="monospace" font-size="16" fill="#afc9d1">',
    '<text x="38" y="554">01   /   OBLIQUE VIEW</text>',
    '<text x="765" y="554">02   /   Y = 0</text>',
    '<text x="1164" y="554" text-anchor="end" fill="#ffbd73">INNER RIBS</text>',
    '</g></svg>',''
  ].join('\n');
}
