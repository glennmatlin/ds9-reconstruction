import {BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3} from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {group, put, rad} from './parts.js';
import profile from './operations-shoulder-profile.json' with {type:'json'};

export const shoulderName = 'Operations shared shoulder';
export const shoulder = Object.freeze({
  panels: profile.panelCount,
  first: profile.phaseDegrees * rad,
  radius: profile.coverRadius,
  grillePeriod: profile.grillePeriod,
});
const pitch = Math.PI * 2 / shoulder.panels;

function radial(angle, radius, height) {
  return new Vector3(radius * Math.cos(angle), height, radius * Math.sin(angle));
}

function section(points, radius) {
  for (let i = 1; i < points.length; i++) {
    const [a, low] = points[i - 1];
    const [b, high] = points[i];
    if (radius >= a && radius <= b) {
      const gradient = (high - low) / (b - a);
      return [low + (radius - a) * gradient, -gradient];
    }
  }
  throw new RangeError('Operations radius outside fitted course: ' + radius);
}

function frame(angle, radius, height, slope) {
  const center = radial(angle, radius, height);
  const across = radial(angle - Math.PI / 2, 1, 0);
  const normal = radial(angle, slope, 1).normalize();
  const along = normal.clone().cross(across);
  return (x, y, z) => center.clone().addScaledVector(across, x)
    .addScaledVector(along, y).addScaledVector(normal, z);
}

function endTriangles(ring) {
  const normal = new Vector3();
  for (let i = 0; i < ring.length; i++) {
    normal.add(ring[i].clone().cross(ring[(i + 1) % ring.length]));
  }
  const u = ring[1].clone().sub(ring[0]).normalize();
  const v = normal.normalize().cross(u);
  const plane = ring.map(point => new Vector2(point.dot(u), point.dot(v)));
  return ShapeUtils.triangulateShape(plane, []).map(([a, b, c]) => {
    const ab = plane[b].clone().sub(plane[a]);
    const ac = plane[c].clone().sub(plane[a]);
    return ab.cross(ac) >= 0 ? [a, b, c] : [a, c, b];
  });
}

function loft(parent, name, rings, materials, smooth = false) {
  const width = rings[0].length;
  const vertices = rings.flatMap(ring => ring.flatMap(point => point.toArray()));
  const faces = [];
  const groups = [];
  const slots = [...new Set(materials)];
  const mark = (start, slot) => {
    const materialIndex = slots.indexOf(slot);
    const last = groups.at(-1);
    if (last?.materialIndex === materialIndex) last.count += faces.length - start;
    else groups.push({start, count:faces.length - start, materialIndex});
  };
  for (const [a, b, c] of endTriangles(rings[0])) faces.push(a, c, b);
  mark(0, materials[0]);
  for (let row = 1; row < rings.length; row++) {
    const start = faces.length;
    for (let i = 0; i < width; i++) {
      const a = (row - 1) * width + i;
      const b = (row - 1) * width + (i + 1) % width;
      faces.push(a, b, b + width, a, b + width, a + width);
    }
    mark(start, materials[row - 1]);
  }
  const start = faces.length;
  const offset = (rings.length - 1) * width;
  for (const [a, b, c] of endTriangles(rings.at(-1))) faces.push(offset + a, offset + b, offset + c);
  mark(start, materials.at(-1));
  let geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  for (const item of groups) geometry.addGroup(item.start, item.count, item.materialIndex);
  if (!smooth) geometry = geometry.toNonIndexed();
  geometry.computeVertexNormals();
  if (!smooth) geometry = mergeVertices(geometry);
  const mesh = put(parent, geometry, slots.length === 1 ? slots[0] : slots);
  mesh.name = name;
  return mesh;
}

// Cross-section follows the actual cast surface. The last half of each
// profile closes underneath it against the pressure roof or shoulder.
function sector(parent, name, material, angle, contour, half, divisions, smooth = false) {
  const rings = Array.from({length:divisions + 1}, (_, i) => {
    const theta = angle + half * (1 - 2 * i / divisions);
    return contour.map(([r, h]) => radial(theta, r, h));
  });
  return loft(parent, name, rings, rings.map(() => material), smooth);
}

function doubleBack(points, bottom) {
  return [...points, ...points.toReversed().map(([r, h]) => [r, bottom(r, h)])];
}

function lowerSeat(r) {
  const [[innerR, innerH], [outerR, outerH]] = profile.lowerSeat;
  return outerH + (innerH - outerH) * (outerR - r) / (outerR - innerR);
}

function plating(parent, materials, angle, hasGrille) {
  const courses = [
    [profile.upper, r => section(profile.roof, r)[0], materials.hull],
    [profile.lower, lowerSeat, materials.light],
  ];
  for (const [points, seat, paint] of courses) {
    const contour = doubleBack(points, r => seat(r) - .18);
    sector(parent, 'Cast shoulder panel', paint, angle, contour, pitch * .481, 14);
    for (const side of [-1, 1]) {
      const seam = doubleBack(points.map(([r, h]) => [r, h + .075]), (_, h) => h - .12);
      sector(parent, 'Recess at the panel edge', materials.seam, angle + side * pitch * .477, seam, .0019, 1);
    }
    if (hasGrille) {
      const trim = doubleBack(points.map(([r, h]) => [r, h + .12]), (_, h) => h - .16);
      sector(parent, 'Grille mounting flange', materials.seam, angle, trim, .070, 5);
    }
  }
}

function cover(parent, materials, angle) {
  const radius = shoulder.radius;
  const [h, slope] = section(profile.upper, radius);
  const seat = frame(angle, radius, h, slope);
  const pad = group('Circular inspection cover');
  pad.userData.center = radial(angle, radius, h).toArray();
  parent.add(pad);
  for (const [part, rows] of profile.coverProfiles.entries()) {
    const rings = rows.map(([r, depth]) => Array.from({length:profile.coverSegments}, (_, i) => {
      const theta = 2 * Math.PI * i / profile.coverSegments;
      return seat(r * Math.cos(theta), r * Math.sin(theta), depth);
    }));
    loft(pad, part === 0 ? 'Seated cover rim' : 'Crowned cover lid',
      rings, profile.coverSlots[part].map(key => materials[key]), true);
  }
}

function castingRings(seat, spec) {
  const {width, length, base, depth, clip} = spec;
  const bevel = Math.min(spec.bevel, depth * .24, width * .19, length * .19);
  const dimensions = [
    [width - bevel, length - bevel, base], [width, length, base + bevel],
    [width, length, base + depth - bevel], [width - bevel, length - bevel, base + depth],
  ];
  return dimensions.map(([w, h, z]) => {
    const x = w / 2, y = h / 2, c = Math.min(clip, x * .6, y * .6);
    return [[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]]
      .map(([u, v]) => seat(u, v, z));
  });
}

function slat(parent, material, angle, spec) {
  const {radius, height, slope} = spec;
  const rings = castingRings(frame(angle, radius, height, slope), spec);
  loft(parent, 'Shoulder cross slat', rings, rings.map(() => material));
}

function grille(parent, materials, angle, course) {
  for (const [name, section] of [['Recessed grille bed',course.bed],
    ...course.rails.map(rail => ['Grille side rail',rail])]) {
    sector(parent, name, materials[section.material], angle + section.angle,
      section.contour, section.half, section.divisions);
  }
  for (const spec of course.slats) slat(parent, materials.bronze, angle, spec);
}

function wallRings(run) {
  return run.rings.map(row => Array.from({length: row.length / 3},
    (_, i) => new Vector3(...row.slice(i*3, i*3+3))));
}

function wallRunName(run, seam) {
  if (seam) return 'Pressure wall seam return';
  return run.material === 'bronze' ? 'Pressure wall louver' : 'Pressure wall louver rail';
}

function wallRuns(parent, materials, runs, seam = false) {
  for (const run of runs) {
    const rings = wallRings(run);
    loft(parent, wallRunName(run, seam), rings, rings.map(() => materials[run.material]));
  }
}

function bevels(parent, material, angle, points, [start, end, rise]) {
  const {sideOffset, foot, crest, embed} = profile.bevel;
  const radii = [start, start + .86, ...points.map(([r]) => r).filter(
    r => start + .86 < r && r < end - .79), end - .79, end];
  for (const side of [-1, 1]) {
    const theta = angle + pitch / 2 + side * sideOffset;
    const rings = radii.map(r => {
      const [h] = section(points, r);
      const top = h + (r === start || r === end ? .06 : rise);
      return [radial(theta+foot,r,h-embed),radial(theta-foot,r,h-embed),
        radial(theta-crest,r,top),radial(theta+crest,r,top)];
    });
    loft(parent, 'Dressed shoulder panel edge', rings, rings.map(() => material));
  }
}

export function buildOperationsShoulder(core, materials) {
  const root = group(shoulderName);
  const layers = Object.fromEntries(['plating','covers','grilles','rim','bevels','wall','wallSeams'].map(
    kind => [kind, group(kind)]));
  root.add(...Object.values(layers));
  for (let i = 0; i < shoulder.panels; i++) {
    const angle = shoulder.first + i * pitch;
    const hasGrille = i % shoulder.grillePeriod === 0;
    plating(layers.plating, materials, angle, hasGrille);
    if (hasGrille) {
      for (const course of profile.grilleSections) grille(layers.grilles, materials, angle, course);
    } else {
      cover(layers.covers, materials, angle);
    }
    bevels(layers.bevels, materials.hull, angle, profile.upper, profile.bevel.ranges[0]);
    bevels(layers.bevels, materials.light, angle, profile.lower, profile.bevel.ranges[1]);
    sector(layers.rim, 'Rolled pressure rim', materials.hull, angle, profile.rolledRim, pitch/2 - .00185, 14, true);
  }
  wallRuns(layers.wall, materials, profile.wallLouverRuns);
  wallRuns(layers.wallSeams, materials, profile.wallSeamRuns, true);
  core.add(root);
}

const previewColumnCount = 2;
const previewCoverSegments = 10;

function previewSurface(parent, name, material, rows, options = {}) {
  const { wrap = false, cap = false, smooth = false } = options;
  const width = rows[0].length;
  const faces = [];
  const columns = wrap ? width : width - 1;
  for (let row = 0; row < rows.length - 1; row++) {
    for (let i = 0; i < columns; i++) {
      const a = row * width + i;
      const b = row * width + (i + 1) % width;
      faces.push(a, b, b + width, a, b + width, a + width);
    }
  }
  if (cap) {
    const last = (rows.length - 1) * width;
    for (let i = 1; i < width - 1; i++) faces.push(last, last + i, last + i + 1);
  }
  let geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(
    rows.flatMap(row => row.flatMap(point => point.toArray())), 3));
  geometry.setIndex(faces);
  if (!smooth) geometry = geometry.toNonIndexed();
  geometry.computeVertexNormals();
  put(parent, geometry, material).name = name;
}

function previewSector(parent, name, material, angle, points, half, smooth = false) {
  const rows = Array.from({length: previewColumnCount + 1}, (_, i) => {
    const theta = angle + half * (1 - 2 * i / previewColumnCount);
    return points.map(([r, h]) => radial(theta, r, h));
  });
  previewSurface(parent, name, material, rows, {smooth});
}

function previewCovers(parent, materials, angle) {
  const [height, slope] = section(profile.upper, shoulder.radius);
  const seat = frame(angle, shoulder.radius, height, slope);
  const rows = (part, indices) => indices.map(index => {
    const [r, depth] = profile.coverProfiles[part][index];
    return Array.from({length:previewCoverSegments}, (_, i) => {
      const theta = 2 * Math.PI * i / previewCoverSegments;
      return seat(r * Math.cos(theta), r * Math.sin(theta), depth);
    });
  });
  const rim = rows(0, [0, 1, 3, 6]);
  previewSurface(parent, 'Cover seating wall', materials.seam, rim.slice(0, 2), {
    wrap:true, smooth:true,
  });
  previewSurface(parent, 'Visible cover rim', materials.hull, rim.slice(1, 3), {
    wrap:true, smooth:true,
  });
  previewSurface(parent, 'Dark edge of cover rim', materials.seam, rim.slice(2), {
    wrap:true, smooth:true,
  });
  previewSurface(parent, 'Crowned inspection lid', materials.hull, rows(1, [1, 3, 5]), {
    wrap:true, cap:true, smooth:true,
  });
}

function previewGrille(parent, materials, angle, course) {
  const bed = course.bed;
  previewSector(parent, 'Recessed grille bed', materials[bed.material], angle + bed.angle,
    bed.contour.slice(0,bed.contour.length / 2), bed.half);
  for (const rail of course.rails) {
    const theta = angle + rail.angle;
    const count = rail.contour.length / 2;
    const rows = rail.contour.slice(0,count).map(([r,top],i) => {
      const [,foot] = rail.contour[rail.contour.length - 1 - i];
      return [
        radial(theta - rail.half,r,foot), radial(theta - rail.half,r,top),
        radial(theta + rail.half,r,top), radial(theta + rail.half,r,foot),
      ];
    });
    previewSurface(parent, 'Grille side rail', materials[rail.material], rows);
  }
  for (const spec of course.slats) {
    const {radius,height,slope,width,length,base,depth} = spec;
    const seat = frame(angle, radius, height, slope);
    const bevel = Math.min(spec.bevel, depth * .24, width * .19, length * .19);
    // Keep the measured foot and crest. Both ends meet the side rails.
    const rows = [1,-1].map(sign => [
      seat(sign*width/2,-length/2,base+bevel),
      seat(sign*(width-bevel)/2,-(length-bevel)/2,base+depth),
      seat(sign*(width-bevel)/2,(length-bevel)/2,base+depth),
      seat(sign*width/2,length/2,base+bevel),
    ]);
    previewSurface(parent, 'Shoulder cross slat', materials.bronze, rows);
  }
}

// Preserve every clipped endpoint and retain intermediate rings whenever the
// chord would move a vertex more than 90 mm from the fitted film mesh.
function previewWallRings(rings) {
  const keep = new Set([0,rings.length - 1]);
  function split(first,last) {
    let farthest = .09 ** 2, index = -1;
    for (let i = first + 1; i < last; i++) {
      const t = (i - first) / (last - first);
      for (const [column,point] of rings[i].entries()) {
        const chord = rings[first][column].clone().lerp(rings[last][column], t);
        const error = point.distanceToSquared(chord);
        if (error > farthest) {
          farthest = error;
          index = i;
        }
      }
    }
    if (index !== -1) {
      keep.add(index);
      split(first,index);
      split(index,last);
    }
  }
  split(0,rings.length - 1);
  return [...keep].sort((a,b)=>a-b).map(index=>rings[index]);
}

function previewWallRuns(parent, materials, runs, seam = false) {
  for (const run of runs) {
    // The concealed back lies in the pressure wall. Retain every fitted
    // cross-section corner and both clipped ends of the visible strip.
    const columns = [1,2,3,4,5,0];
    const rows = previewWallRings(wallRings(run)).map(ring=>columns.map(i=>ring[i]));
    previewSurface(parent, wallRunName(run, seam), materials[run.material], rows);
  }
}

function previewSeam(parent, materials, edgePaint, angle, points, [start, end, rise]) {
  const {sideOffset, foot, embed} = profile.bevel;
  const radii = [start, (start + end) / 2, end];
  const edgeRadii = points === profile.upper
    ? [start, start + .86, ...radii.slice(1, 2), end - .79, end] : radii;
  const rows = edgeRadii.map(r => {
    const [h] = section(points, r);
    const top = h + (r === start || r === end ? .06 : rise);
    return [
      radial(angle - sideOffset - foot, r, h - embed),
      radial(angle - sideOffset, r, top),
      radial(angle + sideOffset, r, top),
      radial(angle + sideOffset + foot, r, h - embed),
    ];
  });
  previewSurface(parent, 'Dressed shoulder panel edge', edgePaint, rows.map(r => r.slice(0, 2)));
  const gap = radii.map(r => {
    const [h] = section(points, r);
    return [radial(angle - sideOffset, r, h - .06), radial(angle + sideOffset, r, h - .06)];
  });
  previewSurface(parent, 'Recess at the panel edge', materials.seam, gap);
  previewSurface(parent, 'Dressed shoulder panel edge', edgePaint, rows.map(r => r.slice(2)));
}

export function buildOperationsShoulderPreview(promenade, materials) {
  const upper = [0, 2, 4, 6, 8, 10].map(i => profile.upper[i]);
  const lower = [0, 2, 4, 6].map(i => profile.lower[i]);
  const rim = [0, 2, 4, 6, 7, 9].map(i => profile.rolledRim[i]);
  for (let i = 0; i < shoulder.panels; i++) {
    const angle = shoulder.first + i * pitch;
    const [upperR] = upper.at(-1);
    const [[lowerR]] = lower;
    previewSector(promenade, 'Outer shoulder course', materials.hull, angle,
      [...upper, [upperR, section(profile.roof, upperR)[0] - .18]], pitch * .481);
    previewSector(promenade, 'Lower shoulder course', materials.light, angle,
      [[lowerR, lowerSeat(lowerR) - .18], ...lower], pitch * .481);
    previewSeam(promenade, materials, materials.hull, angle + pitch / 2, profile.upper, profile.bevel.ranges[0]);
    previewSeam(promenade, materials, materials.light, angle + pitch / 2, profile.lower, profile.bevel.ranges[1]);
    previewSector(promenade, 'Rolled pressure rim', materials.hull, angle, rim, pitch/2 - .00185, true);
    if (i % shoulder.grillePeriod === 0) {
      for (const course of profile.grilleSections) previewGrille(promenade, materials, angle, course);
    } else {
      previewCovers(promenade, materials, angle);
    }
  }
  previewWallRuns(promenade, materials, profile.wallLouverRuns);
  previewWallRuns(promenade, materials, profile.wallSeamRuns, true);
}
