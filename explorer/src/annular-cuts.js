import * as T from 'three';
import {compact,cutTextureAttributes} from './parts.js';
import {deck,radius,half} from './ring-layout.js';
import {landings} from './hangar-layout.js';
import {ventralSites} from './ventral-plan.js';
import {cargoStations,padPassages} from './cargo-transport-plan.js';
import {workingRooms} from './freight-plan.js';
import {trunkHullCuts} from './trunk-cuts.js';
import {oreHullCuts} from './ore-line-cuts.js';
import {bypass,bypassRadius,coreRadius,dockingRadius,habitatSectors,constant} from './ring-plan.js';

const low = 0.35;
const high = 4.08;
const turn = 360;
const fullAngle = 2 * Math.PI;
const radians = Math.PI / 180;

const inner=[[0,turn,constant(coreRadius)]];
const habitat=habitatSectors;
const docking=[[0,turn,constant(dockingRadius)]];
const mod = degrees => (degrees % turn + turn) % turn;
const poses = new WeakMap();

function at(angle) {
  return {x:0, y:-deck, z:0, angle:angle * radians};
}

function bands(sections, envelope) {
  const volumes = [];
  for (const [start, end, radius, step] of sections) {
    const count = Math.ceil((end - start) / (step ?? Math.sqrt(0.7 / radius(start)) / radians));
    for (let i = 0; i < count; i++) {
      const a = start + (end - start) * i / count;
      const b = start + (end - start) * (i + 1) / count;
      const angle = (a + b) / 2;
      const span = (b - a) * radians / 2;
      const rlo = Math.min(radius(a), radius(b)) - half;
      const rhi = Math.max(radius(a), radius(b)) + half;
      const width = rhi * Math.sin(span) + 0.035;
      const cut = envelope([rlo * Math.cos(span) - 0.04, rhi + 0.04, low, high, -width, width], at(angle));
      volumes.push([angle, cut]);
    }
  }
  return volumes;
}

function laneCuts(envelope) {
  if (poses.has(envelope)) return poses.get(envelope);
  const transfers = landings.map(({theta}) => [bypass(theta),
    envelope([radius-half-.12, bypassRadius+half+.12, low, high, -2.52, 2.52], at(bypass(theta)))
  ]);
  const loopA = bands(inner, envelope);
  const loopB = [...bands(habitat, envelope), ...transfers];
  // Remove buried bridge skins along each habitable circuit. Stay inside
  // the middle of the pressure vessel and retain the two outside shells.
  const streets=Array.from({length:6},(_,i)=>{
    const theta=60*i;
    return [theta,envelope([i%2?260.55:248.80,277.42,-12.59,13.12,-47.85,47.85],at(theta))];
  });
  const loopC = bands(docking, envelope);
  const wells = ventralSites.map(({pose,theta}) => [
    theta, envelope([-6.90,6.90,-34,0.10,4.05,25.75],pose)
  ]);
  const freight = [...workingRooms,...cargoStations,...padPassages].map(({pose, halfWidth, depth, height, kind}) => ({
    kind,
    cut: [
      Math.atan2(-pose.z, pose.x) / radians,
      envelope([-halfWidth - 0.08, halfWidth + 0.08, -0.14, height + 0.1, -0.065, depth + 0.065], pose),
    ],
  }));
  const loadingBays = freight.filter(({kind}) => ['freight','four','ventral','inspection','cargoPad'].includes(kind)).map(({cut}) => cut);
  const rootHolds = freight.filter(({kind}) => kind === 'pylon' || kind === 'ore').map(({cut}) => cut);

  const index = volumes => {
    const buckets = Array.from({length:turn}, () => []);
    let bottom = Infinity, top = -Infinity;
    const cuts = volumes.map(([angle, cut], id) => {
      // Chamber boxes are centered at their thresholds rather than the
      // station origin. Include every corner for tilted transfer sleeves.
      const toWorld = cut.toLocal.clone().invert();
      const bearings = [];
      for (const x of [cut.bounds.min.x, cut.bounds.max.x]) {
        for (const z of [cut.bounds.min.z, cut.bounds.max.z]) {
          for (const y of [cut.bounds.min.y, cut.bounds.max.y]) {
            const point = new T.Vector3(x, y, z).applyMatrix4(toWorld);
            const bearing = Math.atan2(-point.z, point.x) / radians;
            bearings.push(angle + mod(bearing - angle + 180) - 180);
          }
        }
      }
      for (let k = Math.floor(Math.min(...bearings)); k <= Math.floor(Math.max(...bearings)); k++) {
        buckets[mod(k)].push(id);
      }
      bottom = Math.min(bottom, cut.region.min.y);
      top = Math.max(top, cut.region.max.y);
      return cut;
    });
    return {cuts, buckets, bottom, top};
  };
  // The bay and hold bounds sit within the structural hull. Keep the Habitat
  // and Core skins outside these cut lists.
  const trunks = trunkHullCuts(envelope), ore = oreHullCuts();
  const byPart = {
    Crossovers:index([...streets, ...loopA, ...loopB, ...loopC, ...wells, ...freight.map(({cut}) => cut), ...trunks.bridges, ...ore.bridge]),
    'Habitat ring':index([...streets.filter(([a])=>a%120!==0), ...trunks.habitat]),
    'Docking ring':index([...loopC, ...rootHolds, ...loadingBays, ...wells, ...trunks.docking, ...ore.ring]),
    Pylons:index([...loopC, ...rootHolds, ...loadingBays, ...wells, ...trunks.pylons, ...ore.pylon]),
  };
  poses.set(envelope, byPart);
  return byPart;
}

function extract(geometry, ids) {
  const original = geometry.attributes;
  const result = new T.BufferGeometry();
  for (const key of ['position', 'normal', ...cutTextureAttributes(geometry)]) {
    const {array:source,itemSize}=original[key];
    const data=new Float32Array(ids.length*itemSize);
    for(let i=0;i<ids.length;i++){
      const j=itemSize*ids[i];
      for(let k=0;k<itemSize;k++)data[itemSize*i+k]=source[j+k];
    }
    result.setAttribute(key,new T.BufferAttribute(data,itemSize));
  }
  result.setIndex(Array.from({length:ids.length}, (_, i) => i));
  return result;
}

function splice(geometry, untouched, batches) {
  const indices = new Uint32Array(untouched.length + batches.reduce((s, part) => s + part.index.count, 0));
  const attributes = geometry.attributes;
  const subtotal = attributes.position.count;
  const total = subtotal + batches.reduce((s, part) => s + part.attributes.position.count, 0);
  const extra=cutTextureAttributes(geometry);
  for(const key of ['position','normal',...extra]){
    const {array,itemSize}=attributes[key];
    const data=new Float32Array(itemSize*total);
    let offset=array.length;
    data.set(array);
    for(const part of batches){
      data.set(part.attributes[key].array,offset);
      offset+=part.attributes[key].array.length;
    }
    geometry.setAttribute(key,new T.BufferAttribute(data,itemSize));
  }
  indices.set(untouched);
  let next = untouched.length;
  let offset = subtotal;
  for (const part of batches) {
    for (const i of part.index.array) indices[next++] = i + offset;
    offset += part.attributes.position.count;
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  compact(geometry,extra);
  geometry.computeBoundingBox();
}

function cutMesh(mesh, {cuts,buckets,bottom,top}, carve) {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const bounds = geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
  if (bounds.max.y < bottom || bounds.min.y > top) return;
  const active = cuts.map(cut => cut.region.intersectsBox(bounds));
  if (!active.some(Boolean)) return;
  const world = geometry.attributes.position.clone().applyMatrix4(mesh.matrixWorld);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const box = new T.Box3();
  const test = new T.Triangle();
  const ids = geometry.index.array;
  const left = [];
  const clipped = new Map();
  const reference = (value, angle) => value + Math.round((angle - value) / fullAngle) * fullAngle;
  const bearing = point => Math.atan2(-point.z, point.x);
  const seen = new Int32Array(cuts.length);
  for (let i = 0; i < ids.length; i += 3) {
    a.fromBufferAttribute(world, ids[i]);
    b.fromBufferAttribute(world, ids[i+1]);
    c.fromBufferAttribute(world, ids[i+2]);
    if (Math.max(a.y, b.y, c.y) < bottom || Math.min(a.y, b.y, c.y) > top) {
      left.push(ids[i], ids[i+1], ids[i+2]);
      continue;
    }
    const start = bearing(a);
    const p = reference(bearing(b), start);
    const q = reference(bearing(c), start);
    const first = Math.floor(Math.min(start, p, q) / radians);
    const last = Math.floor(Math.max(start, p, q) / radians);
    box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
    const hits = [];
    for (let k = first; k <= last; k++) {
      for (const j of buckets[mod(k)]) {
        if (!active[j] || seen[j] === i + 1) continue;
        seen[j] = i + 1;
        const cut = cuts[j];
        if (!cut.region.intersectsBox(box)) continue;
        test.a.copy(a).applyMatrix4(cut.toLocal);
        test.b.copy(b).applyMatrix4(cut.toLocal);
        test.c.copy(c).applyMatrix4(cut.toLocal);
        if (cut.bounds.intersectsTriangle(test)) hits.push(j);
      }
    }
    if (!hits.length) {
      left.push(ids[i], ids[i+1], ids[i+2]);
      continue;
    }
    hits.sort((a,b) => a - b);
    const key = hits.join(',');
    if (!clipped.has(key)) clipped.set(key, {hits, ids:[]});
    clipped.get(key).ids.push(ids[i], ids[i+1], ids[i+2]);
  }
  if (!clipped.size) return;

  // Localize the expensive cut. Unrelated triangles never go through clipping
  // or face construction, even when they are in the same material batch.
  const pieces = [];
  for (const {hits,ids:subset} of clipped.values()) {
    const part = extract(geometry, subset);
    for (const j of hits) {
      if (!part.index.count) break;
      const cut = cuts[j];
      carve(part, cut.toLocal.clone().multiply(mesh.matrixWorld), cut.bounds);
    }
    if (part.index.count) pieces.push(part);
  }
  splice(geometry, left, pieces);
}

export function openAnnuli(part, envelope, carve) {
  const lanes = laneCuts(envelope)[part.name];
  if (!lanes) return;
  part.updateWorldMatrix(true, true);
  part.traverse(mesh => {
    if (mesh.isMesh) cutMesh(mesh, lanes, carve);
  });
}
