import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Mesh,MeshStandardMaterial,PlaneGeometry,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {deckGrid} from '../src/deck-grid.js';
import {floorGrid} from '../src/map.js';
import {freightAt,cargoFourSite,oreSites} from '../src/freight-plan.js';
import {rescueAt,rescueY,rescueBanks} from '../src/rescue-plan.js';
import {freightHeight} from '../src/freight.js';
import {landings} from '../src/hangar-layout.js';
import {bayHeight,upperY} from '../src/bay-plan.js';
import {deck,location,ringLevel,stations} from '../src/ring-layout.js';

const unit = 0.10;
const epsilon = 1e-5;
const passages=rescueBanks.filter(b=>b.kind==='docking');
const lowest=Math.min(...passages.map(b=>b.boardY-deck));
const minimumBed = lowest-0.045;
const floorBand = 0.045;
const standing = 2.0;
const highest = Math.max(3.72,upperY);
const onSteps = height=>height>0&&height<highest&&height!==3.54;
const raised=[cargoFourSite,...oreSites];
const tolerance = height=>onSteps(height)?.093:floorBand;
const footClearance = .08, minVertical = .20, reach = .5+epsilon;

function openDoors(geo) {
  const { express,services,housing,midcore,delivery } = geo.network;
  for(const car of [...services,...housing.cars,...midcore.cars,...delivery.cars])car.draw(car.line.stops[0].center,0,1);
  for(const car of [geo.network.arrival,...geo.network.annex.cars])car.draw(car.line.stops[1].center,1,1);
  express.draw(stations[1].center, 1, 1);
  for (const stop of stations.slice(2)) {
    const cab = express.body.clone(true);
    cab.name = stop.name + ' transit cabin';
    cab.position.set(stop.center.x, stop.center.y, stop.center.z);
    cab.rotation.set(0, stop.center.angle, 0);
    geo.network.root.add(cab);
    express.landings[stop.index].doors.forEach((door, i) => {
      door.position.x = express.landings[1].doors[i].position.x;
    });
  }
  for (const door of geo.roomDoors) door.move(1);
  geo.network.root.updateWorldMatrix(true, true);
}

// The flood already returns disjoint X spans in zero-aligned decimetres.
// Keep one dense height record per reachable cell, never one per grid cell.
function samples(grid) {
  const ordered = [...grid.spans()].sort((a,b) => a[0]-b[0] || a[1]-b[1]);
  const rows = new Map();
  let cursor = 0, xMin = Infinity, xMax = -Infinity;
  for (const [z,first,last] of ordered) {
    xMin = Math.min(xMin,first);
    xMax = Math.max(xMax,last);
    if (!rows.has(z)) rows.set(z,[]);
    let levels;
    const near=({pose})=>Math.abs(z*unit-pose.z)<=31&&first*unit<=pose.x+31&&last*unit>=pose.x-31;
    if(raised.some(near)||landings.some(near)||passages.some(near)){
      // Match the walker's continuous foot datum for every tread. The
      // ring flood extends through the complete length of each stair.
      levels=Float64Array.from({length:last-first+1},(_,i)=>{
        const point=[(first+i)*unit,z*unit];
        const visit=rescueAt(ringLevel,point);
        return visit?rescueY(visit,true)-deck:freightHeight(point)+bayHeight(ringLevel,point);
      });
    }
    rows.get(z).push({first,last,offset:cursor,levels});
    cursor += last-first+1;
  }
  assert.equal(cursor,grid.pending.length,'Span counts differ from the flood count');
  return {
    rows, xMin, xMax, zMin:ordered[0][0], zMax:ordered.at(-1)[0],
    bed:new Float32Array(cursor).fill(-Infinity), roof:new Float32Array(cursor).fill(Infinity),
    bedPart:new Uint16Array(cursor), roofPart:new Uint16Array(cursor),
    labels:['no relevant surface'], vertical:new Map(),
  };
}

function name(mesh, root) {
  const parts = [];
  for (let object = mesh; object; object = object.parent) {
    if (object.name && (object !== mesh || !object.name.includes(' / '))) parts.unshift(object.name);
    if (object === root) break;
  }
  return [...parts, mesh.material?.name].filter(Boolean).join(' / ');
}

// Clip the original sliver to the 10 cm square around a reachable center.
// A meaningful obstruction persists inside that square for at least 20 cm
// of height. This filters grazing triangle tips and thin decorative edges.
function trimToCell(triangle, x, z, level) {
  let poly=triangle;
  for(const [axis, plane, sign] of [[0,x-reach,-1],[0,x+reach,1],[2,z-reach,-1],[2,z+reach,1]]){
    const inside=[];
    let a=poly.at(-1), da=(a[axis]-plane)*sign;
    for(const b of poly){
      const db=(b[axis]-plane)*sign;
      if((da>0)!==(db>0)){
        const f=da/(da-db);
        inside.push(a.map((v,i)=>v+f*(b[i]-v)));
      }
      if(db<=0)inside.push(b);
      a=b;da=db;
    }
    if(!inside.length)return false;
    poly=inside;
  }
  const heights=poly.map(p=>p[1]-level);
  return Math.min(standing,Math.max(...heights))-Math.max(footClearance,Math.min(...heights))>=minVertical-epsilon;
}

function probeVertical(grid, triangle, label) {
  const axes=axis=>triangle.map(p=>p[axis]);
  const heights=axes(1), minY=Math.min(...heights), maxY=Math.max(...heights);
  if(Math.min(standing+highest,maxY)-Math.max(lowest+footClearance,minY)<minVertical-epsilon)return;
  const xs=axes(0), zs=axes(2);
  const left=Math.max(grid.xMin,Math.ceil(Math.min(...xs)-reach));
  const right=Math.min(grid.xMax,Math.floor(Math.max(...xs)+reach));
  const near=Math.max(grid.zMin,Math.ceil(Math.min(...zs)-reach));
  const far=Math.min(grid.zMax,Math.floor(Math.max(...zs)+reach));
  if(left>right||near>far)return;
  // Keep the first actionable instance per mesh. The floor and roof survey
  // still runs at every reachable center independently.
  if(grid.vertical.has(label))return;
  const metres=n=>Number(n.toFixed(3));
  for(let z=near;z<=far;z++)for(const {first,last,levels} of grid.rows.get(z)??[]){
    if(first>right)break;
    for(let x=Math.max(left,first);x<=Math.min(right,last);x++){
      const level=levels?.[x-first]??0;
      if(!trimToCell(triangle,x,z,level))continue;
      grid.vertical.set(label,{
        mesh:grid.labels[label],
        point:[metres(x*unit),metres(deck+level),metres(z*unit)],
        triangle:triangle.map(([x,y,z])=>[metres(x*unit),metres(y+deck),metres(z*unit)]),
      });
      return;
    }
  }
}

function paintMesh(mesh, grid, limit, label, exterior, roofLimit) {
  const { geometry } = mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!limit.intersectsBox(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))) return;
  const { index, attributes: { position } } = geometry;
  const coordinates = new Float64Array(position.count * 3);
  const world = new Vector3();
  for (let i = 0; i < position.count; i++) {
    world.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const j = i * 3;
    coordinates[j] = world.x / unit;
    coordinates[j + 1] = world.y - deck;
    coordinates[j + 2] = world.z / unit;
  }
  const { rows, xMin, xMax, zMin, zMax, bed, roof, bedPart, roofPart } = grid;
  const count = index?.count ?? position.count;
  const ids = index?.array;
  for (let i = 0; i < count; i += 3) {
    const a = 3 * (ids ? ids[i] : i);
    const b = 3 * (ids ? ids[i + 1] : i + 1);
    const c = 3 * (ids ? ids[i + 2] : i + 2);
    const ay = coordinates[a + 1];
    const by = coordinates[b + 1];
    const cy = coordinates[c + 1];
    const low = Math.min(ay,by,cy), high = Math.max(ay,by,cy);
    if (high < minimumBed - epsilon || low > roofLimit && low > standing+highest) continue;
    const ax = coordinates[a], az = coordinates[a + 2];
    const bx = coordinates[b], bz = coordinates[b + 2];
    const cx = coordinates[c], cz = coordinates[c + 2];
    const dx = bx - ax, dz = bz - az;
    const ex = cx - ax, ez = cz - az;
    const area = dx * ez - dz * ex;
    // Account for float rounding on mathematically vertical hull strips.
    // The ratio is their altitude in projected decimetres.
    if(exterior && high>=lowest+footClearance+minVertical-epsilon && low<=standing+highest-minVertical+epsilon
       && Math.abs(area)<=.05*Math.max(Math.hypot(dx,dz),Math.hypot(ex,ez))){
      probeVertical(grid,[[ax,ay,az],[bx,by,bz],[cx,cy,cz]],label);
    }
    if (Math.abs(area) < 1e-8 || low > roofLimit) continue;
    const left = Math.max(xMin, Math.ceil(Math.min(ax, bx, cx) - epsilon));
    const right = Math.min(xMax, Math.floor(Math.max(ax, bx, cx) + epsilon));
    const near = Math.max(zMin, Math.ceil(Math.min(az, bz, cz) - epsilon));
    const far = Math.min(zMax, Math.floor(Math.max(az, bz, cz) + epsilon));
    if (left > right || near > far) continue;
    for (let z = near; z <= far; z++) {
      const spans = rows.get(z);
      if (!spans) continue;
      const vz = z - az;
      for (const { first, last, offset, levels } of spans) {
        if(first>right)break;
        if(last<left)continue;
        const start = Math.max(left, first), end = Math.min(right, last);
        for (let x = start, p = offset + start - first; x <= end; x++, p++) {
          const level=levels?.[x-first]??0;
          const band=tolerance(level);
          if (low>level+band&&low>=level+roof[p])continue;
          const vx = x - ax;
          const u = (vx * ez - vz * ex) / area;
          const v = (dx * vz - dz * vx) / area;
          if (u < -epsilon || v < -epsilon || u + v > 1 + epsilon) continue;
          const height = ay + (by - ay) * u + (cy - ay) * v - level;
          if (height <= band) {
            if (height > bed[p]) {
              bed[p] = height;
              bedPart[p] = label;
            }
          } else if (height < roof[p]) {
            roof[p] = height;
            roofPart[p] = label;
          }
        }
      }
    }
  }
}

function survey(root, grid, coverage, exterior=false, roofLimit=Infinity) {
  root.updateWorldMatrix(true, true);
  root.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const label = grid.labels.length;
    assert.ok(label<65536,'Too many mesh labels for the survey');
    grid.labels.push(name(mesh, root));
    paintMesh(mesh, grid, coverage, label, exterior, roofLimit);
  });
}

function inspect(grid) {
  const report = { checked: 0, failed: 0, locations: {}, examples: {} };
  const describe = (x, z, p, place,level) => ({
    place,
    metres: [Number((x * unit).toFixed(2)), Number((deck+level).toFixed(2)), Number((z * unit).toFixed(2))],
    bed: Number.isFinite(grid.bed[p]) ? Number(grid.bed[p].toFixed(3)) : 'missing within 4.5 cm',
    bedSurface: grid.labels[grid.bedPart[p]],
    overhead: Number.isFinite(grid.roof[p]) ? Number(grid.roof[p].toFixed(3)) : 'missing',
    nearestOverheadSurface: grid.labels[grid.roofPart[p]],
  });
  for (const [z, spans] of grid.rows) {
    for (const { first, last, offset, levels } of spans) {
      for (let x = first, p = offset; x <= last; x++, p++) {
        report.checked++;
        const level=levels?.[x-first]??0;
        const point=[x*unit,z*unit],room=freightAt(point);
        const place=room?.kind??location(point);
        report.locations[place] = (report.locations[place] ?? 0) + 1;
        if (grid.bed[p] >= -tolerance(level) - epsilon && grid.roof[p] >= standing + Math.max(0,grid.bed[p]) - epsilon
            && Number.isFinite(grid.roof[p])) continue;
        const example = describe(x, z, p, room?.id??place,level);
        report.first ??= example;
        report.failed++;
        report.examples[place] ??= example;
      }
    }
  }
  return report;
}

test('outer passenger routes have continuous floors and two metres of standing clearance', () => {
  const geo = interior();
  openDoors(geo);
  const floor = floorGrid(ringLevel, geo.walls[ringLevel]);
  assert.equal(typeof floor.spans,'function','The ring should use the sparse flood grid');
  assert.equal(floor.leak, false, 'Ring navigation reaches the boundary of its flood grid');
  assert.ok(floor.pending.length > 9000000, 'Survey reached only ' + floor.pending.length + ' cells');
  const grid = samples(floor);
  const coverage = new Box3(
    new Vector3(grid.xMin * unit - epsilon, deck + minimumBed - epsilon, grid.zMin * unit - epsilon),
    new Vector3(grid.xMax * unit + epsilon, Infinity, grid.zMax * unit + epsilon),
  );
  survey(geo.network.root, grid, coverage);
  let roofLimit=-Infinity;
  for(const roof of grid.roof)roofLimit=Math.max(roofLimit,roof);
  const exterior=station();
  survey(exterior, grid, coverage, true, roofLimit+highest+epsilon);
  const report = inspect(grid);
  console.log('Ring floor samples checked', report.checked, report.locations);
  assert.equal(report.checked, floor.pending.length);
  assert.equal(report.failed, 0, [
    'Ring clearance failed at ' + report.failed + ' points.',
    'First failure ' + JSON.stringify(report.first),
    ...Object.values(report.examples).filter(example => example !== report.first).map(example => JSON.stringify(example)),
  ].join('\n'));
  assert.equal(grid.vertical.size,0,
    'Vertical hull obstructs reachable space: '+JSON.stringify([...grid.vertical.values()].slice(0,8)));
});

test('vertical hull between grid cells is detected without flagging a shallow lip',()=>{
  const walls=[[-2,-2,2,-2],[2,-2,2,2],[2,2,-2,2],[-2,2,-2,-2]]
    .map(([x1,z1,x2,z2])=>({x1,z1,x2,z2,r:.1}));
  const grid=samples(deckGrid(walls,[0,0]));
  const coverage=new Box3(new Vector3(-2,deck, -2),new Vector3(2,deck+standing,2));
  function panel(z,height){
    const mesh=new Mesh(new PlaneGeometry(2,height), new MeshStandardMaterial());
    mesh.position.set(0,deck+.45,z);
    return mesh;
  }
  survey(panel(.15,.11), grid, coverage, true);
  assert.equal(grid.vertical.size,0,'Shallow exterior lip');
  survey(panel(.05,.60), grid, coverage, true);
  assert.equal(grid.vertical.size,1,'Grid-aligned gap concealed a vertical obstruction');
});
