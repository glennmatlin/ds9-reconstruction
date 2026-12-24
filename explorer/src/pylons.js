import * as THREE from 'three';
import {primary} from './primary-plan.js';
import {sensorStrip} from './sensor-pallets.js';
import {rootCastings} from './pylon-foot.js';
import {finishPylonCovers} from './pylon-cover-lines.js';
import {mountSheet} from './pylon-sheet-mounts.js';
import {dockingEndcap, mountingFace} from './pylon-socket.js';
import {fitGondolaPorts} from './gondola-ports.js';
import {fitPressureMesh,trimRackSlot,fitRackShoulders,fairPressureGroove,fairPressureGuides} from './pylon-pressure-fit.js';

// The section controls the profile of all six blades.
const tipHeight = 484.63;
const profile = [
  // Height, inboard edge, outboard edge, tangential half-width.
  [0, 546, 703, 59],
  [17, 550, 703, 51],
  [40, 565, 699, 42],
  [65, 575, 679, 31],
  [102, 572, 663, 23],
  [147, 566, 644, 20],
  [199, 546, 620, 19],
  // The upper and lower elevations both put the middle of the
  // concave edge slightly farther inboard, as does the tip close-up.
  [257, 526.7, 593, 18.8],
  [315, 496.5, 559, 18.6],
  [367, 455.7, 521, 18.3],
  [412, 412.6, 479, 18],
  [444, 365.6, 438, 17.7],
  [452, 330, 426, 17.7],
  [463, 310, 411, 17.5],
  [469, 288, 405, 17.5],
  [476, 292, 391, 17.3],
  [481, 316, 379, 17],
  [tipHeight, 335, 349, 13.6],
];

const section = [
  [0, -0.46], [0.06, -0.74], [0.15, -0.94], [0.24, -1], [0.76, -1],
  [0.87, -0.96], [0.96, -0.77], [1, -0.45], [1, -0.088], [0.983, -0.055], [0.983, 0.055], [1, 0.088], [1, 0.45],
  [0.96, 0.77], [0.87, 0.96], [0.76, 1], [0.24, 1], [0.15, 0.94],
  [0.06, 0.74], [0, 0.46], [0, 0.088], [0.017, 0.055], [0.017, -0.055], [0, -0.088],
];

const frontSection = section.filter(([, z]) => z >= 0.4).reverse();

function slopeAt(index, key) {
  const left = profile[index - 1];
  const point = profile[index];
  const right = profile[index + 1];
  const incoming = left && (point[key] - left[key]) / (point[0] - left[0]);
  const outgoing = right && (right[key] - point[key]) / (right[0] - point[0]);
  if (!left) return outgoing;
  if (!right) return incoming;
  if (incoming * outgoing <= 0) return 0;
  return 2 / (1 / incoming + 1 / outgoing);
}

const slopes = profile.map((_, i) => [1, 2, 3].map((key) => slopeAt(i, key)));

function sample(height) {
  let index = profile.findIndex((point) => point[0] >= height) - 1;
  index = Math.max(0, index);
  const from = profile[index];
  const to = profile[index + 1];
  const step = to[0] - from[0];
  const t = (height - from[0]) / step;
  const t2 = t * t;
  const t3 = t2 * t;
  const dimensions=[1, 2, 3].map((key, i) => (
    (2 * t3 - 3 * t2 + 1) * from[key]
    + (t3 - 2 * t2 + t) * step * slopes[index][i]
    + (-2 * t3 + 3 * t2) * to[key]
    + (t3 - t2) * step * slopes[index + 1][i]
  ));
  // Recess the pressure blade behind the primary oval. The near edge and
  // broad foot retain their original span around the cargo and lift decks.
  const quay=primary.face-3.40;
  dimensions[1]=THREE.MathUtils.lerp(quay,dimensions[1],
    THREE.MathUtils.smoothstep(height,22.75,50));
  return dimensions;
}

function depthAt(fraction) {
  const index = frontSection.findIndex(([u]) => u >= fraction);
  if (index <= 0) return frontSection[0][1];
  const [from, to] = [frontSection[index - 1], frontSection[index]];
  const weight = (fraction - from[0]) / (to[0] - from[0]);
  return from[1] + weight * (to[1] - from[1]);
}

function mesh(vertices, indices, material, name) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const result = new THREE.Mesh(geometry, material);
  result.name = name;
  return result;
}

function noseTaper(x,y){
  return 1-.30*THREE.MathUtils.smoothstep(y,458.2,467)
    *(1-THREE.MathUtils.smoothstep(x,296,316));
}

function loft(group, mat) {
  const positions = [];
  const triangles = [];
  const heights = profile.flatMap(([height], i) => {
    if (i === profile.length - 1) return [height];
    const interval = profile[i + 1][0] - height;
    const pieces = Math.ceil(interval / 6);
    return Array.from({ length: pieces }, (_, j) => height + interval * j / pieces);
  });
  const n = section.length;
  const strip = sensorStrip(heights, section);
  for (const [j, height] of heights.entries()) {
    const [near, far, depth] = sample(height);
    for (const [i, [u, z]] of section.entries()) {
      const x=mountingFace(near+(far-near)*u,height);
      positions.push(x,height,depth*z*noseTaper(x,height));
      if (j === 0 || strip.skip(i, j)) continue;
      const a = (j - 1) * n + i;
      const b = (j - 1) * n + (i + 1) % n;
      triangles.push(a, a + n, b + n, a, b + n, b);
    }
  }
  const outline = section.map(([u, z]) => new THREE.Vector2(u, z));
  const caps = THREE.ShapeUtils.triangulateShape(outline, []);
  for (const [rim, topCap] of [[0, false], [n * (heights.length - 1), true]]) {
    const offset = positions.length / 3;
    positions.push(...positions.slice(rim * 3, (rim + n) * 3));
    for (const [a, b, c] of caps) {
      const [p, q, r] = [outline[a], outline[b], outline[c]];
      const up = (q.y - p.y) * (r.x - p.x) > (q.x - p.x) * (r.y - p.y);
      if (up === topCap) triangles.push(offset + a, offset + b, offset + c);
      else triangles.push(offset + a, offset + c, offset + b);
    }
  }
  strip.fill(group, mat, sample, positions, triangles);
  return mesh(positions, triangles, mat.hull, 'Tapered curved hull');
}

// Both major side faces lie at the tangential extrema of each section.
// Strip vertices follow the interpolated hull so seams stay on the surface.
// Both major side faces use the same transverse tracks for every strip.
const plateTracks = 3;
function plateRow([height, left, right], side, lift) {
  const [near, far, depth] = sample(height);
  const row = [];
  for (let i = 0; i <= plateTracks; i++) {
    const u = left + (right - left) * i / plateTracks;
    const x=mountingFace(near+(far-near)*u,height);
    row.push(x,height,side*(depth*depthAt(u)*noseTaper(x,height)+lift));
  }
  return row;
}

function stripRows(bounds) {
  const rows = [];
  for (let i = 1; i < bounds.length; i++) {
    const from = bounds[i - 1];
    const to = bounds[i];
    const steps = Math.ceil((to[0] - from[0]) / 5);
    for (let j = 0; j < steps; j++) {
      rows.push(from.map((value, k) => value + (to[k] - value) * j / steps));
    }
  }
  rows.push(bounds.at(-1));
  return rows;
}

function plateMesh(group, side, name, rows, material, lift) {
  const positions = rows.flatMap(row => plateRow(row, side, lift));
  const shading = [], indices = [];
  const span = plateTracks + 1;
  const faces = (out, a, b, c, d) => {
    if (side > 0) out.push(a, b, c, b, d, c);
    else out.push(a, c, b, b, c, d);
  };
  const slope = (a, b) => (positions[3 * b + 2] - positions[3 * a + 2]) /
    (positions[3 * b] - positions[3 * a]);
  // Removing a track must leave the shared row exactly straight, even
  // when the neighbouring span still uses it. This keeps the seams closed.
  // The row slopes bound the depth change to 2 mm over the whole span.
  const planar = (a, c, tracks) => {
    const dz = slope(a, a + tracks), other = slope(c, c + tracks);
    if (Math.abs((dz - other) * (positions[3 * (c + tracks)] - positions[3 * c])) > 0.002) return false;
    for (const [origin, gradient] of [[a, dz], [c, other]]) {
      const start = 3 * origin;
      for (let i = 1; i < tracks; i++) {
        const end = start + 3 * i;
        if (Math.abs(positions[end + 2] - positions[start + 2] - gradient * (positions[end] - positions[start])) > 1e-8) {
          return false;
        }
      }
    }
    return true;
  };
  for (let row = 0; row < rows.length - 1; row++) {
    const a = row * span, c = a + span;
    for (let i = 0; i < plateTracks; i++) faces(shading, a + i, a + i + 1, c + i, c + i + 1);
    for (let i = 0; i < plateTracks;) {
      let tracks = plateTracks - i;
      while (tracks > 1 && !planar(a + i, c + i, tracks)) tracks--;
      faces(indices, a + i, a + i + tracks, c + i, c + i + tracks);
      i += tracks;
    }
  }
  // Compute smooth normals on the original tracks before dropping triangles.

  const object = mesh(positions, shading, material, name);
  object.geometry.setIndex(indices);
  group.add(object);
  return object;
}

function plating(group, side, name, bounds, material, lift = 0.8) {
  return plateMesh(group, side, name, stripRows(bounds), material, lift);
}

// Keep the root shoulder samples and bound the deviation on every track.
function railIndices(samples, tolerance) {
  const selected = [0];
  function pick(from, to) {
    const a = samples[from];
    const b = samples[to];
    let longest = tolerance * tolerance;
    let next = -1;
    for (let i = from + 1; i < to; i++) {
      const row = samples[i];
      const t = (row[1] - a[1]) / (b[1] - a[1]);
      for (let k = 0; k < row.length; k += 3) {
        const dx = row[k] - THREE.MathUtils.lerp(a[k], b[k], t);
        const dz = row[k + 2] - THREE.MathUtils.lerp(a[k + 2], b[k + 2], t);
        const error = dx * dx + dz * dz;
        if (error > longest) {
          longest = error;
          next = i;
        }
      }
    }
    if (next < 0) selected.push(to);
    else {
      pick(from, next);
      pick(next, to);
    }
  }
  let from = 0;
  for (let i = 1; i < samples.length - 1; i++) {
    const y = samples[i][1];
    if (y < 147 || y > 199) continue;
    pick(from, i);
    from = i;
  }
  pick(from, samples.length - 1);
  return selected;
}

// The curved guide follows the mounting surface.
// Fold its edges back through the skin. Share each crease with the
// next facet and turn both end rows inwards to bury the entire rim.
function longitudinalRail(group,side,bounds,mat) {
  const profile=[[0,-.81],[.18,1.11],[.72,1.11],[.90,1.12],[1,-.81]];
  const station=([y,l,r])=>{
    const [near,far,d]=sample(y);
    const fade=1-.48*THREE.MathUtils.smoothstep(y,350,444);
    const end=y===bounds[0][0]||y===bounds.at(-1)[0];
    return profile.flatMap(([fraction,h])=>{
      const u=THREE.MathUtils.lerp(l,r,fraction),x=THREE.MathUtils.lerp(near,far,u);
      // The inboard return crosses the sharp change in chord at the
      // tip. Seat its edges deeper there so both remain buried
      // between the sampled profiles, including both end rows.
      const inset=.81+.56*THREE.MathUtils.smoothstep(y,428,442);
      const lift=end||h<0?-inset:h*fade;
      return [x,y,side*(d*depthAt(u)*noseTaper(x,y)+lift)];
    });
  };
  const samples=stripRows(bounds).map(station);
  const track=railIndices(samples,.24).map(i=>samples[i]);
  const guide=[],trim=[];
  for(let i=1;i<track.length;i++){
    const a=(i-1)*profile.length,b=a+profile.length;
    for(let k=0;k<profile.length-1;k++){
      const indices=k===2?trim:guide;
      indices.push(a+k,a+k+1,b+k,a+k+1,b+k+1,b+k);
    }
  }
  if(side<0){guide.reverse();trim.reverse();}
  const points=track.flat();
  group.add(mesh(points,guide,mat.hull,'Raised longitudinal rail'));
  group.add(mesh(points,trim,mat.dark,'Rail joint'));
}

// Close the perimeter of each raised plate against the curved blade. The
// knot sequence includes intermediate track rows on long inclined edges.
function returnPlate(group,side,name,rows,outer,inner,material){
  const stride=plateTracks+1,top=(rows-1)*stride;
  const edges=[];
  for(let i=0;i<plateTracks;i++)edges.push(i);
  for(let i=0;i<rows-1;i++)edges.push(i*stride+plateTracks);
  for(let i=plateTracks;i>0;i--)edges.push(top+i);
  for(let i=rows-1;i>0;i--)edges.push(i*stride);
  if(side<0)edges.reverse();
  const v=[],ix=[];
  for(const [j,i] of edges.entries()){
    const a=2*j,b=2*((j+1)%edges.length);
    v.push(...outer.slice(3*i,3*i+3),...inner.slice(3*i,3*i+3));
    ix.push(a,a+1,b,b,a+1,b+1);
  }
  group.add(mesh(v,ix,material,name));
}

function tipPlate(group,side,name,bounds,material,lift){
  const rows=stripRows(bounds);
  plateMesh(group,side,name,rows,material,lift);
  const skin=rows.flatMap(row=>plateRow(row,side,-.38));
  const face=rows.flatMap(row=>plateRow(row,side,lift));
  returnPlate(group,side,name+' return',rows.length,face,skin,material);
  return face;
}

function sideDetails(group, side, mat, pocketDetail, serviceGrille=false) {
  const sides = [
    [[9, 0.08, 0.17], [65, 0.065, 0.14], [133, 0.055, 0.12], [392, 0.078, 0.18], [456, 0.146, 0.21]],
    [[9, 0.82, 0.91], [66, 0.84, 0.94], [139, 0.86, 0.96], [395, 0.84, 0.92], [461, 0.78, 0.91]],
  ];
  for (const bounds of sides) longitudinalRail(group, side, bounds, mat);

  const shoulder = [
    [204, 0.31, 0.65], [215, 0.28, 0.70], [241, 0.32, 0.65],
    [262, 0.45, 0.59], [269, 0.54, 0.57],
  ];
  const base=plating(group, side, 'Pallet base cover', shoulder, mat.dark, .90);
  const step=plating(group, side, 'Pallet base step', [
    [206, .34, .62], [215, .31, .67], [239, .35, .62], [259, .48, .57],
  ], mat.hull, 1.22);
  const direction=new THREE.Vector3(0,0,-side);
  const pressure=group.getObjectByName('Tapered curved hull');
  if(pocketDetail==='preview'){
    mountSheet(base,pressure,direction);
    mountSheet(step,base,direction);
  }
  for (let i=0;i<(serviceGrille?0:4);i++) {
    const y=216+3.7*i;
    const vent=plating(group, side, 'Vent return under pallet',
      [[y,.38,.59],[y+1.45,.38,.59]],mat.seam,1.42);
    if(pocketDetail==='preview')mountSheet(vent,step,direction,'side');
  }

  if(!pocketDetail){
    const rootPanels = [
      [[12, 0.18, 0.78], [38, 0.27, 0.74], [74, 0.29, 0.71], [95, 0.36, 0.67]],
      [[101, 0.31, 0.67], [125, 0.29, 0.71], [153, 0.33, 0.75], [168, 0.40, 0.70]],
      [[174, 0.37, 0.73], [191, 0.42, 0.73], [200, 0.52, 0.68]],
    ];
    for (const bounds of rootPanels) {
      plating(group, side, 'Access plate bed', bounds, mat.dark, 0.9);
      plating(group, side, 'Raised access plate',
        bounds.map(([y, left, right], i) => [
          y + (i === 0 ? 2.5 : i === bounds.length - 1 ? -2.5 : 0),
          left + 0.035,
          right - 0.035,
        ]), mat.hull, 1.4);
    }

    for (const height of [48, 84, 113, 146, 182]) {
      plating(group, side, 'Hull plating seam', [
        [height, 0.20, 0.82],
        [height + 1.25, 0.20, 0.82],
      ], mat.seam, 1.66);
    }
  }

  // Follow the long diagonal scoring on the cheek all the way to its
  // pointed return. The bed is visible only along the narrow rim.
  tipPlate(group,side,'Docking head cheek',[
    [450.5,.632,.675],[455,.546,.740],[460,.417,.774],[464,.364,.794],
    [467.99,.341,.788],[468.68,.338,.352],
  ],mat.dark,.28);
  tipPlate(group,side,'Docking head shoulder',[
    [451.1,.635,.658],[455,.568,.733],[460,.432,.766],[464,.378,.786],
    [467.66,.352,.779],[468.29,.348,.364],
  ],mat.hull,.41);
  const height=463.04,u=.601;
  const [near,far,depth]=sample(height);
  const x=THREE.MathUtils.lerp(near,far,u);
  for(const [radius,material,z] of [[1.94,mat.light,.49],[.71,mat.dark,.65]]){
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.30,10),material);
    cap.rotation.x=Math.PI/2;
    cap.position.set(x,height,side*(depth+z));
    cap.name='Recessed shoulder boss';
    group.add(cap);
  }
}

const radialEdges = [-1, 1].map((side) => {
  const halfEdge = section
    .filter(([u, z]) => z > 0 && (side < 0 ? u <= 0.24 : u >= 0.76))
    .map(([u, z]) => [z, u])
    .sort(([a], [b]) => a - b);
  return halfEdge.map(([v, u]) => [-v, u]).reverse().concat(halfEdge);
});

// Conform each overlay to the longitudinal groove and every bevel break.
// Clip to the planar bands of a section before triangulating, so broad plates
// never cut through an adjacent bevel when their borders taper.
function radialPlate(group, side, name, bounds, material, relief) {
  const edge = radialEdges[side < 0 ? 0 : 1];
  const vertices = [];
  const indices = [];
  const rows = [];
  for (let i = 1; i < bounds.length; i++) {
    const from = bounds[i - 1];
    const to = bounds[i];
    const cuts = Math.ceil((to[0] - from[0]) / 6);
    for (let j = 0; j < cuts; j++) {
      rows.push(from.map((value, k) => value + (to[k] - value) * j / cuts));
    }
  }
  rows.push(bounds.at(-1));
  const stations = rows.map(([height, left, right]) => [height, left, right, ...sample(height)]);
  for (let i = 1; i < edge.length; i++) {
    const [a, aFace] = edge[i - 1];
    const [b, bFace] = edge[i];
    if (stations.every(([, left, right]) => right <= a || left >= b)) continue;
    const start = vertices.length / 3;
    const widths = [];
    for (const [height, left, right, near, far, depth] of stations) {
      const low = THREE.MathUtils.clamp(left, a, b);
      const high = THREE.MathUtils.clamp(right, a, b);
      widths.push(high - low);
      for (const u of [low, high]) {
        const face = THREE.MathUtils.lerp(aFace, bFace, (u - a) / (b - a));
        vertices.push(near + (far - near) * face + side * relief, height, depth * u);
      }
    }
    // Keep the bevel crossings and the tip at full resolution. On a long
    // unbroken band, discard a row only when both edge tracks stay within
    // 25 mm of their earlier positions at that height.
    let last = stations.findIndex(([y]) => y >= 392);
    if (last < 0) last = stations.length-1;
    const keep = last > 2 && widths.slice(0,last+1).every(w => w > 1e-7)
      ? railIndices(stations.slice(0,last+1).map((_,i) => {
        const k = (start + i*2)*3;
        return vertices.slice(k,k+6);
      }), 0.025)
      : Array.from({length:last+1}, (_,i)=>i);
    for (let i=last+1; i<stations.length; i++) keep.push(i);
    for (let i=1; i<keep.length; i++) {
      const row=keep[i-1], next=keep[i];
      const p = start + 2 * row, q = start + 2 * next;
      if (widths[row] > 1e-7) {
        if (side < 0) indices.push(p, p + 1, q);
        else indices.push(p, q, p + 1);
      }
      if (widths[next] > 1e-7) {
        if (side < 0) indices.push(p + 1, q + 1, q);
        else indices.push(p + 1, q, q + 1);
      }
    }
  }
  const object=mesh(vertices, indices, material, name);
  group.add(object);
  return object;
}

function radialDetails(group, side, mat,pocketDetail) {
  const plate = (name, bounds, surface, lift) => (
    radialPlate(group, side, name, bounds, surface, lift)
  );
  const flank = (name, sign, bounds, surface, lift) => {
    const mirrored = bounds.map(([height, left, right]) => (
      sign > 0 ? [height, left, right] : [height, -right, -left]
    ));
    return plate(name, mirrored, surface, lift);
  };
  plate('Central recessed conduit', [[6, -0.046, 0.046], [side < 0 ? 460 : 475, -0.046, 0.046]], mat.seam, 0.33);
  for (const sign of [-1, 1]) {
    const rail = [[5, 0.10, 0.28], [56, 0.105, 0.24], [124, 0.10, 0.22],
      [220, 0.095, 0.20], [359, 0.092, 0.18], [445, 0.09, 0.15], [side < 0 ? 460 : 475, 0.08, 0.12]];
    flank('Conduit shoulder channel', sign, rail, mat.dark, 0.70);
    flank('Raised conduit guide', sign, rail.map(([y, left, right]) => (
      [y, left + 0.015, (left + right) / 2]
    )), mat.light, 1.25);
    if(side<0){
      flank('Flared pylon access panel border', sign, [
        [15, 0.29, 0.63], [41, 0.28, 0.65], [94, 0.247, 0.69],
        [140, 0.239, 0.64], [173, 0.244, 0.51], [188, 0.28, 0.39],
      ], mat.dark, 0.91);
      flank('Raised pylon access panel', sign, [
        [20, 0.31, 0.60], [44, 0.30, 0.62], [94, 0.27, 0.66],
        [139, 0.263, 0.61], [169, 0.267, 0.49], [183, 0.29, 0.375],
      ], mat.hull, 1.43);
      for (const [height, width] of [[43, 0.29], [88, 0.36], [132, 0.33], [164, 0.20]]) {
        flank('Root access panel seam', sign, [
          [height, 0.287, 0.287 + width], [height + 0.87, 0.287, 0.287 + width],
        ], mat.dark, 1.72);
      }
    }

    for (const [from, to, outside] of [[194, 247, 0.68], [253, 309, 0.57],
      [317, 372, 0.55], [381, 426, 0.483], [431, 456, 0.40]]) {
      const bed=flank('Covered pylon rib edge', sign, [
        [from, 0.26, outside - 0.095], [from + 4.5, 0.23, outside],
        [to - 6, 0.235, outside - 0.015], [to, 0.28, outside - 0.09],
      ], mat.dark, 0.81);
      const armor=flank('Pylon rib armor', sign, [
        [from + 2.1, 0.28, outside - 0.10], [from + 5.5, 0.254, outside - 0.032],
        [to - 6.7, 0.257, outside - 0.042], [to - 2.3, 0.30, outside - 0.10],
      ], mat.hull, 1.34);
      if(pocketDetail==='preview'&&(from<430||side>0)){
        const direction=new THREE.Vector3(-side,0,0);
        const mode=from<430?'ends':'start';
        mountSheet(bed,group.getObjectByName('Tapered curved hull'),direction,mode);
        mountSheet(armor,bed,direction,mode);
      }
    }
  }

  for (const [from, to, spacing] of [[22, 117, 4.6], [137, 211, 4.9],
    [239, 312, 5.7], [329, 398, 4.9], [407, 449, 4.1]]) {
    for (let height = from; height <= to; height += spacing) {
      if(side>0&&height<300)continue;
      plate('Conduit rib', [
        [height, -0.05, 0.05], [height + 0.9, -0.05, 0.05],
      ], mat.light, 0.67);
    }
  }

  // Each transverse blade spans the slot from shoulder to shoulder.
  // The open groove still runs behind it.
  const bridge=(name,bounds,material,relief)=>{
    const points=[],triangles=[];
    for(const [y,lo,hi] of bounds){
      const [near,far,depth]=sample(y);
      const v=points.length/3,x=(side<0?near:far)+side*relief;
      points.push(x,y,depth*lo,x,y,depth*hi);
      if(v>0)triangles.push(v-2,v,v-1,v-1,v,v+1);
    }
    if(side<0)triangles.reverse();
    group.add(mesh(points,triangles,material,name));
  };
  if(side>0){
    // The rack opens out of a much narrower slot above the gate.
    for(const sign of [-1,1]){
      for(const section of [
        [[17,.54],[24,.54],[31,.54],[38,.54],[42,.54],[45,1.35],[46.5,2.67]],
        [[146.1,1.95],[148,.67],[159,.54],[175,.54],[192,.54],[202,.54]]
      ]){
        bridge('Rack shoulder',section.map(([y,width])=>{
          const z=width/sample(y)[2];
          return sign<0?[y,-.117,-z]:[y,z,.117];
        }),mat.hull,.43);
      }
    }
  }
  for (const [from, width] of [[113, 0.218], [215, 0.184], [316, 0.165], [395, 0.151]]) {
    if(side>0&&from<300)continue;
    bridge('Recessed vent rim', [
      [from - 1, -width * 0.7, width * 0.7], [from + 1.7, -width, width],
      [from + 15.5, -width, width], [from + 19, -width * 0.7, width * 0.7],
    ], mat.dark, 1.48);
    bridge('Vent interior', [
      [from + 2.2, -width * 0.8, width * 0.8], [from + 16, -width * 0.8, width * 0.8],
    ], mat.seam, 1.72);
    for (let height = from + 4; height < from + 15; height += 2.6) {
      bridge('Vent louvre', [
        [height, -width * 0.7, width * 0.7], [height + 0.93, -width * 0.7, width * 0.7],
      ], mat.hull, 2.03);
    }
  }
}

// A short rounded chamber steps into the inward face below the docking tunnel.
// Only its exposed shell is modeled. The turned returns bury into the
// existing blade without adding closure faces across the cabin route.
const gondolaRows = [
  // Height, front radius, radial sweep and half-width. The lower skirt
  // turns back into the blade. The upper courses run into the cabin wall.
  [447.43, 361, 9, 11],
  [447.61, 346, 10, 11.6],
  [448.10, 337.45, 12.95, 12.34],
  [449.07, 330.1, 14.8, 13.18],
  [449.26, 330.25, 14.78, 13.54],
  [449.93, 327.82, 15.77, 13.89],
  [450.19, 327.1, 15.29, 13.92],
  [450.95, 321.95, 16.64, 14.43],
  [452.65, 320.7, 17.43, 15.21],
  [453.76, 320.4, 17.62, 15.39],
  [454.1, 320.25, 17.89, 15.41],
  [454.42, 320.1, 17.95, 15.49],
  [455.76, 319.8, 18.24, 15.54],
  [456.1, 319.7, 18.30, 15.57],
  [457.4, 318.6, 18.67, 15.57],
  [458.2, 318.65, 19.4, 15.6],
  [460.8, 315.6, 18.6, 15.3],
  [462.8, 311.8, 17, 14.5],
  [465.0, 305.6, 15.5, 13.3],
  [467.15, 301.9, 13, 11.6],
];

const gondolaArc = 2.34;
// Run the skirt back into the inboard wall of the blade. The far side
// of an untrimmed ellipse cuts across crew spaces as the blade curves.
function inboardFace(near,far,t) {
  const v=THREE.MathUtils.clamp(t,-1,1);
  const edge=radialEdges[0];
  for(let i=1;i<edge.length;i++){
    const [a,r]=edge[i-1], [b,s]=edge[i];
    if(v<=b)return THREE.MathUtils.lerp(near,far,THREE.MathUtils.lerp(r,s,(v-a)/(b-a)));
  }
  throw Error('Outside blade section');
}

function gondolaPoint([height,front,width,span],theta,relief=0) {
  const [near,far,depth]=sample(height);
  const outer=THREE.MathUtils.smoothstep(Math.abs(theta),1.50,gondolaArc);
  const z=THREE.MathUtils.lerp(span,Math.min(span,depth*.87),outer);
  const t=(z+relief*(1-outer))*Math.sin(theta);
  const x=front+width*(1-Math.cos(theta))-relief*Math.cos(theta);
  const wall=inboardFace(near,far,t/depth)+.16;
  return [Math.min(THREE.MathUtils.lerp(x,wall,outer),wall),height,t];
}

// The lips share their corners with the adjacent courses. Away from
// them only alternate meridians remain. Stitch each change of density
// with a triangle fan so there are no hanging vertices.
const collarPitch=.252;
const collarTracks=[-gondolaArc,-2.02,-1.68];
const socketCenters=new Set();
for(let i=-5;i<=5;i++){
  socketCenters.add(collarTracks.length+2);
  const t=i*collarPitch,gap=i%2===0?.036:.081;
  collarTracks.push(t-collarPitch/2,t-gap,t,t+gap);
}
collarTracks.push(collarPitch*5.5,1.68,2.02,gondolaArc);
const skirt=collarTracks.map((_,i)=>i).filter(i=>i<4||i>46||i%2);
const all=collarTracks.map((_,i)=>i);
const tracks=row=>row<3||row>13?skirt:all;

function fastener(volume, mat, angle, a, b, positions, triangles) {
  // The six existing wall vertices surround an octagonal opening.
  const perimeter = [a,a+1,a+2,a+2,b+2,b+1,b,b];
  const ring = positions.length/3;
  const points=[], faces=[];
  for (let j=0;j<8;j++) {
    const theta=(j-1)*Math.PI/4;
    const t=angle+.019*Math.sin(theta);
    const u=.5-.208*Math.cos(theta);
    const low=gondolaPoint(gondolaRows[7],t);
    const high=gondolaPoint(gondolaRows[8],t);
    const pt=low.map((v,k)=>THREE.MathUtils.lerp(v,high[k],u));
    positions.push(...pt);
    points.push(...pt);
  }
  for (let j=0;j<8;j++) {
    const k=(j+1)%8, start=perimeter[j], end=perimeter[k];
    if (start!==end) triangles.push(start,end,ring+k);
    triangles.push(start,ring+k,ring+j);
    points.push(points[3*j]+.29*Math.cos(angle),points[3*j+1],
      points[3*j+2]-.29*Math.sin(angle));
    faces.push(j,k,k+8,j,k+8,j+8);
    if (j>0 && j<7) faces.push(8,j+8,j+9);
  }
  volume.add(mesh(points,faces,mat.seam,'Recessed collar fastener'));
}

function controlGondola(group,mat){
  const volume=new THREE.Group();
  volume.name='Pylon control gondola';
  function skin(first,last,name,material){
    const positions=[],faces=[];
    let start=0;
    for(let row=first;row<=last;row++){
      const id=tracks(row),next=positions.length/3;
      for(const i of id){
        const angle=collarTracks[i];
        // Neighbouring pairs of recesses sit between the returns of
        // the raised bands. The joints cut through both rolled edges.
        const pad=Math.abs(angle)<1.6&&(i-25)%8!==0;
        const relief=pad&&[4,5,11,12].includes(row)?1.43:0;
        positions.push(...gondolaPoint(gondolaRows[row],angle,relief));
      }
      if(row===first)continue;
      const prev=tracks(row-1);
      for(let i=0,j=0;i<prev.length-1||j<id.length-1;){
        const a=start+i,b=next+j;
        if(row===8&&socketCenters.has(i+1)){
          fastener(volume,mat,collarTracks[i+1],a,b,positions,faces);
          i+=2;j+=2;
        }else if((prev[i+1]??Infinity)<(id[j+1]??Infinity)){
          faces.push(a,a+1,b);i++;
        }else if((prev[i+1]??Infinity)>(id[j+1]??Infinity)){
          faces.push(a,b+1,b);j++;
        }else{
          faces.push(a,a+1,b+1,a,b+1,b);i++;j++;
        }
      }
      start=next;
    }
    volume.add(mesh(positions,faces,material,name));
  }
  skin(0,3,'Rolled lower control deck',mat.hull);
  skin(3,6,'Lower raised collar',mat.hull);
  skin(6,9,'Control deck belt',mat.hull);
  skin(9,10,'Recessed collar seam',mat.dark);
  skin(10,13,'Upper raised collar',mat.hull);
  skin(13,gondolaRows.length-1,'Rounded control chamber',mat.hull);
  group.add(volume);
}

// Bend the two sides of a thin brow around the end blocks. Leave the
// complete braced pocket on either side of the latch open.
function tipShoulders(group,mat){
  const rows=[
    [281.4,474.96,9.5,.68],
    [286.2,475.69,11.65,.78],
    [295.9,476.58,13.55,1.04],
    [304.7,477.55,15.32,1.29],
    [316.7,479.37,16.57,1.02],
    [327.4,480.32,16.30,.70],
  ];
  const ring=([x,y,w,h])=>[
    [x,y-h-.68,-w],[x,y-h,-w],[x,y,-w+.87],[x,y+.28,-w*.32],
    [x,y+.28,w*.32],[x,y,w-.87],[x,y-h,w],[x,y-h-.68,w],
    [x,y-h-.68,w-1.26],[x,y-h-.27,w-1.8],[x,y-h-.27,-w+1.8],[x,y-h-.68,-w+1.26],
  ];
  const vertices=[],faces=[];
  for(let k=0;k<rows.length;k++){
    const loop=ring(rows[k]);
    vertices.push(...loop.flat());
    if(!k)continue;
    for(let i=0;i<loop.length;i++){
      const j=(i+1)%loop.length,a=(k-1)*loop.length,b=k*loop.length;
      faces.push(a+i,b+i,b+j,a+i,b+j,a+j);
    }
  }
  for(const k of [0,rows.length-1]){
    const loop=ring(rows[k]),base=k*loop.length;
    const outline=loop.map(([,y,z])=>new THREE.Vector2(y,z));
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(outline,[])){
      if(k)faces.push(base+a,base+b,base+c);
      else faces.push(base+c,base+b,base+a);
    }
  }
  group.add(mesh(vertices,faces,mat.hull,'Rolled docking brow'));
  // The side rails seat on solid metal aft of the recessed latch.
  for(const sign of [-1,1]){
    const face=[
      [296.2,467.1,12.96],[296.2,475.42,13.28],[305.3,476.30,15.16],
      [314.4,478.14,16.42],[320.6,469.7,16.34],[307.5,465.62,14.46],
    ];
    const v=face.concat(face.map(([x,y,z])=>[x,y,z-3.46]));
    const tris=[];
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      tris.push(i,j,j+6,i,j+6,i+6);
      if(i>0&&i<5)tris.push(0,i+1,i,6,i+6,i+7);
    }
    if(sign===-1)tris.reverse();
    group.add(mesh(v.flatMap(([x,y,z])=>[x,y,z*sign]),tris,mat.hull,'Cheek behind docking brow'));
    const pin=new THREE.Mesh(new THREE.SphereGeometry(.48,6,4),mat.beacon);
    pin.position.set(316.15,479.38,sign*11.27);
    pin.name='Recessed docking marker';
    group.add(pin);
  }
}

// The cheek's diagonal joint continues to the outer corner of the
// docking block. Seat it on the compound bevel instead of crossing air.
function browSeams(blade,mat){
  const casing=['Tapered curved hull','Cheek behind docking brow','Docking head shoulder'];
  const skins=[];
  blade.updateMatrixWorld(true);
  blade.traverse(o=>{if(casing.includes(o.name))skins.push(o);});
  const xValues=[328.62,317,316,315.36,314.5,309.4,307.5,301,298,296.44];
  const cast=new THREE.Raycaster();
  const points=[],faces=[];
  for(const sign of [-1,1]){
    const first=points.length/3;
    for(const x of xValues){
      const y=468.43+.059*(328.62-x);
      const base=points.length/3;
      for(const h of [-.14,.14]){
        cast.set(new THREE.Vector3(x,y+h,27*sign),new THREE.Vector3(0,0,-sign));
        const hit=cast.intersectObjects(skins)[0];
        if(!hit)throw Error('Missed the docking cheek at '+x);
        points.push(x,y+h,hit.point.z+sign*.15,x,y+h,hit.point.z-sign*.43);
      }
      if(base===first)continue;
      for(const [i,j] of [[0,2],[2,3],[1,0]]){
        const a=base+i-4,b=base+j-4;
        if(sign>0)faces.push(a,b,a+4,a+4,b,b+4);
        else faces.push(a,a+4,b,a+4,b+4,b);
      }
    }
    const last=points.length/3-4;
    for(const k of [first,last]){
      if((k===first)===(sign>0))faces.push(k,k+1,k+2,k+2,k+1,k+3);
      else faces.push(k,k+2,k+1,k+2,k+3,k+1);
    }
  }
  blade.add(mesh(points,faces,mat.dark,'Docking brow seams'));
}

// The miniature has one curved hood above the belt. Carry that shape
// through the three live apertures and turn its edges into the blade.
// Fit the two ends to the actual shell before cutting out the glazing.
function windowHood(blade,mat){
  const cast=new THREE.Raycaster(undefined,new THREE.Vector3(1,0,0),0,65);
  blade.updateMatrixWorld(true);
  const cols=[-12.2,-9.3,-6.15,-2.4,0,2.4,6.15,9.3,12.2];
  const rows=[456.24,457.32,458.12,460.09,461.11,462.73];
  const vertices=[],faces=[];
  const point=(z,y)=>{
    cast.set(new THREE.Vector3(300,y,z),new THREE.Vector3(1,0,0));
    const contact=cast.intersectObject(blade,true)[0];
    if(!contact)throw Error('No support for the control hood');
    const wall=contact.point.x;
    const u=Math.abs(z);
    const curve=.0091*z*z+.117*Math.max(0,u-6.15)**2;
    const x=315.06-1.68*(y-459.1)+curve;
    const returnAt=Math.min(THREE.MathUtils.smoothstep(y,456.24,457.88),
      1-THREE.MathUtils.smoothstep(y,460.18,462.73),1-THREE.MathUtils.smoothstep(u,8.54,12.2));
    return [THREE.MathUtils.lerp(wall+.15,Math.min(x,wall),returnAt),y,z];
  };
  for(const y of rows)for(const z of cols)vertices.push(...point(z,y));
  for(let j=1;j<rows.length;j++)for(let i=1;i<cols.length;i++){
    const a=(j-1)*cols.length+i-1,b=a+cols.length;
    faces.push(a,a+1,b,a+1,b+1,b);
  }
  blade.add(mesh(vertices,faces,mat.hull,'Control gondola window surround'));
}

export function buildPylons(mat,{pocketDetail=null,fitRootCladding=false}={}) {
  const pylons = new THREE.Group();
  pylons.name = 'Docking pylons';
  const half = new THREE.Group();
  const compactPressure=fitRootCladding&&pocketDetail==='preview';
  const pressure=loft(half,mat);
  if(compactPressure){fitPressureMesh(pressure);fairPressureGroove(pressure);}
  half.add(pressure);
  rootCastings(half,mat,sample,pocketDetail,fitRootCladding,compactPressure);
  const stockStart=half.children.length;
  for (const side of [-1, 1]) {
    sideDetails(half,side,mat,pocketDetail,compactPressure);
    radialDetails(half, side, mat,pocketDetail);
  }
  if(compactPressure){
    const stock=half.children.slice(stockStart);
    stock.forEach(fitPressureMesh);
    fairPressureGuides(stock,pressure);
    fitRackShoulders(stock,pressure);
    const slot=half.children.filter(o=>o.name==='Central recessed conduit').find(o=>o.geometry.attributes.position.getX(0)>600);
    if(!slot)throw Error('Missing outboard rack slot');
    trimRackSlot(slot,pressure);
  }
  dockingEndcap(half, mat);
  controlGondola(half, mat);
  tipShoulders(half, mat);
  browSeams(half,mat);
  windowHood(half,mat);
  fitGondolaPorts(half, mat);
  const underside = pocketDetail ? half.clone() : half;
  if (pocketDetail) finishPylonCovers(half, underside, mat,pocketDetail==='preview');
  // Use the labels on the dorsal plate rather than array order.
  for (const [number, degrees] of [[1,0],[3,120],[2,240]]) {
    const root = new THREE.Group();
    root.rotation.y = -THREE.MathUtils.degToRad(degrees);
    root.name = `Docking pylon axis ${number}`;
    const upper = half.clone();
    upper.name = `Upper docking pylon ${number}`;
    const lower = underside.clone();
    lower.name = `Lower docking pylon ${number}`;
    lower.rotation.x = Math.PI;
    root.add(upper, lower);
    pylons.add(root);
  }
  return pylons;
}
