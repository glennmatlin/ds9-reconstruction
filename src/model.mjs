import { readFileSync } from 'node:fs';
import { jawParts } from './jaws.mjs';

const sections = JSON.parse(readFileSync(new URL('jaw-sections.json', import.meta.url)));
const origin = [688, 2.4, 0];

// Keep Y up. The three pieces on each side remain independently selectable.
export const parts = sections.flatMap(pair =>
  Object.entries(jawParts(pair)).map(([piece, mesh]) => ({
    name: (pair.sign < 0 ? 'negativeZ' : 'positiveZ') + '_' + piece,
    vertices: mesh.vertices.map(v => v.map((x, i) => x - origin[i])),
    triangles: mesh.triangles
  }))
);

export function wavefront() {
  const rows = ['# Docking jaw study, Y up. See LICENSE.md for attribution and terms.'];
  let base = 1;
  for (const { name, vertices, triangles } of parts) {
    rows.push('o ' + name);
    for (const p of vertices) rows.push('v ' + p.map(x => x.toFixed(7)).join(' '));
    for (const t of triangles) rows.push('f ' + t.map(i => base + i).join(' '));
    base += vertices.length;
  }
  return rows.join('\n') + '\n';
}

function normal([a, b, c]) {
  const u = b.map((n, i) => n - a[i]);
  const v = c.map((n, i) => n - a[i]);
  const n = [0, 1, 2].map(i => {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    return u[j] * v[k] - u[k] * v[j];
  });
  return n.map(x => x / Math.hypot(...n));
}

export const faces = parts.flatMap(({ name, vertices, triangles }) =>
  triangles.map(t => {
    const p = t.map(i => vertices[i]);
    return { p, n: normal(p), mat: name };
  })
);
