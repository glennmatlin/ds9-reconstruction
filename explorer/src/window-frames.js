import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lookoutGlass} from './lookout-band.js';
import { windowsAt } from './promenade-plan.js';
import { frame } from './transport.js';
import {fanGalleries,panePitch} from './gallery-layout.js';

export const sectorCount = 10, sectorPitch = 2 * Math.PI / sectorCount;
export {panePitch};
export const rx = 1.84, ry = 2.5, cy = 5.1, count = 36;
export const facadeProfile = [[124.20,44.50],[123.955,46.85],[119.423,55.45]];

export function paneRadius(y) {
  return 121.54 - .53 * (y - 4.9);
}

const azimuth = ({ angle, cx }) => Math.PI / 2 - angle - Math.asin(cx / paneRadius(cy));
const openedSectors=new Set(fanGalleries.map(g=>g.sector));
const livePanes = windowsAt.flatMap(({angle, panes}) => panes.map(cx => ({ angle:frame.angle+angle, cx, live:true })));
export const promenadePanes = Array.from({ length: sectorCount * 5 }, (_, index) => {
  const sector = Math.floor(index / 5), slot = index % 5;
  const phase = sector * sectorPitch + (slot - 2) * panePitch;
  const live = livePanes.find(pane => Math.abs(Math.sin((azimuth(pane) - phase) / 2)) < .005);
  return { ...live ?? { angle: Math.PI / 2 - phase, cx:0, live:openedSectors.has(sector) }, sector, slot };
});

function geometry(positions, indices) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function at({ angle }, x, y, offset = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const r = Math.sqrt((paneRadius(y) + offset) ** 2 - x ** 2);
  return [c*x+s*r, frame.deck+y, c*r-s*x];
}

function ring(pane, width, height, offset) {
  return Array.from({length:count}, (_, i) => {
    const a = i * 2 * Math.PI / count;
    return at(pane, pane.cx + width*Math.cos(a), cy + height*Math.sin(a), offset);
  });
}

const material = (name, color, roughness, metalness) =>
  new MeshStandardMaterial({name, color, roughness, metalness, side:DoubleSide});
const bezel = material('Promenade alloy window surrounds',0x93877c,.61,.35);
const seal = material('Promenade recessed window seals',0x413b3d,.66,.22);
const closed = material('Promenade shaded glazing',0x2b3640,.56,.19);
const clear = new MeshStandardMaterial({
  name:'Clear gallery glazing', color:0xacc6dd, roughness:.18,
  transparent:true, opacity:.065, depthWrite:false, side:DoubleSide,
});

function frameBands(name, finish, profile) {
  const positions = [], indices = [];
  for (const pane of promenadePanes) {
    const start = positions.length / 3;
    for (const row of profile) for(const p of ring(pane,...row)) positions.push(...p);
    for (let j = 1; j < profile.length; j++) for (let i = 0; i < count; i++) {
      const a = start + (j - 1) * count + i, b = start + (j - 1) * count + (i + 1) % count;
      indices.push(a,b,a+count,b,b+count,a+count);
    }
  }
  const result = new Mesh(geometry(positions,indices), finish);
  result.name = name;
  return result;
}

function lenses(name, finish, live) {
  const positions = [], indices = [];
  for (const pane of promenadePanes.filter(pane => pane.live === live)) {
    const start = positions.length / 3;
    positions.push(...at(pane,pane.cx,cy));
    for (const p of ring(pane,rx,ry,0)) positions.push(...p);
    for (let i = 0; i < count; i++) indices.push(start,start+1+i,start+1+(i+1)%count);
  }
  const result = new Mesh(geometry(positions,indices), finish);
  result.name = name;
  return result;
}

export function windowAssembly() {
  const result = new Group();
  result.name = 'Promenade pressure windows';
  const gallery=lenses('Gallery windows',clear,true);
  gallery.geometry=mergeGeometries([gallery.geometry,lookoutGlass()]);
  result.add(
    frameBands('Beveled Promenade window shoulders',bezel,[
      [rx+.38,ry+.37,.35],[rx+.084,ry+.079,.42],
    ]),
    frameBands('Recessed Promenade window jambs',seal,[
      [rx+.084,ry+.079,.42],[rx,ry,0],
    ]),
    gallery,
    lenses('Shaded Promenade windows',closed,false),
  );
  return result;
}
