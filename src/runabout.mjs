import {loft} from './loft.mjs';
import {cowling,engineSection,wing,wingSection} from './runabout-sections.mjs';

const mix = (a,b,t) => a+(b-a)*t;

export const shells = [1,-1].flatMap(sign => {
  const side = sign > 0 ? 'starboard' : 'port';
  const casing = cowling.map(([z,width,low,high]) => engineSection.map(([u,v]) =>
    [sign*(5.83+width*u),mix(low,high,v),z]));
  const support = wing.map(([x,front,back,low,high]) => wingSection.map(([u,v]) =>
    [sign*x,mix(low,high,v),mix(front,back,u)]));
  return [
    loft(side+'_casing',casing,sign < 0),
    loft(side+'_support',support,sign > 0)
  ];
});

export function runaboutOBJ() {
  const lines = ['# Runabout construction study. Metres, Y up. See LICENSE.md.'];
  let base = 1;
  for (const {name,vertices,triangles} of shells) {
    lines.push('o '+name);
    for (const p of vertices) lines.push('v '+p.map(x => x.toFixed(7)).join(' '));
    for (const t of triangles) lines.push('f '+t.map(i => i+base).join(' '));
    base += vertices.length;
  }
  return lines.join('\n')+'\n';
}
