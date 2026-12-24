import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {deckGrid} from '../src/deck-grid.js';
import {aidPosts,lane,midFloors} from '../src/midcore-plan.js';
import {secondaryPorts} from '../src/port-layout.js';
import {terminals} from '../src/pylon-layout.js';
import {pylonAidSites} from '../src/pylon-terminal.js';
import {arc,deck,locate,radius,ringLevel} from '../src/ring-layout.js';
import {secondaryAidSites} from '../src/secondary-ports.js';
import {resolve,visitorRadius,wallIndex} from '../src/walk.js';

function compose(parent, child) {
  const [x, z] = locate(parent, child.x, child.z);
  return { x, z, angle: parent.angle + child.angle };
}

const point = (site, pose, u, d) => locate(pose, u * (site.scaleX ?? 1), d);
const enamel = mesh => mesh.isMesh && mesh.material.name === 'Aid station enamel';

function expectedSites() {
  const mid = aidPosts.map(site => ({
    ...site, room: site.id, nav: site.pose, corridor: u => locate(site.pose, u, 2.275),
  }));
  const pylons = pylonAidSites.map(site => {
    const stop = terminals.find(stop => stop.level === site.level);
    return {
      ...site, pose: compose(stop.world, site), nav: compose(stop, site), y: deck + stop.world.y,
      corridor: u => locate(stop, 0, site.z + u),
    };
  });
  const ports = secondaryAidSites.map(site => {
    const port = secondaryPorts.find(port => port.label === site.room);
    const pose = compose(port, site);
    return {
      ...site, pose, nav: pose, y: deck + port.y,
      corridor: u => locate(port, site.x + u, 0),
    };
  });
  return [...mid, ...pylons, ...ports];
}

function start(level) {
  const terminal = terminals.find(stop => stop.level === level);
  if (terminal) return locate(terminal, 0, 2);
  if (level === ringLevel) return [104, 0];
  return midFloors.some(area => area.level === level) ? arc(30, lane) : arc(12.28, radius);
}

function cabinetFacesAisle(room, site) {
  const sight = d => {
    const [x, z] = point(site, site.pose, -.666, d);
    return new Vector3(x, site.y + .99, z);
  };
  const eye = sight(1.28);
  const ray = new Raycaster(eye, sight(.22).sub(eye).normalize(), 0, 1.06);
  const hit = ray.intersectObject(room, true)[0];
  assert.ok(hit && enamel(hit.object), site.room + ' cabinet does not face the aisle');
  assert.ok(hit.point.distanceTo(sight(.373)) < .015, site.room + ' cabinet is out of position');
}

test('all 45 emergency aid stations face a reachable aisle on their planned decks', async () => {
  const { interior } = await import('../src/interior.js');
  const { root, walls } = interior();
  root.updateWorldMatrix(true, true);
  const sites = expectedSites();
  assert.equal(sites.length, 45);
  assert.equal(new Set(sites.map(site => site.room)).size, 45);
  let installed = 0;
  root.traverse(mesh => { if (enamel(mesh)) installed++; });
  assert.equal(installed, 45);

  const decks = new Map();
  for (const site of sites) {
    const room = root.getObjectByName(site.room);
    assert.ok(room, site.room + ' is missing');
    cabinetFacesAisle(room, site);

    const { level, nav } = site;
    if (!decks.has(level)) {
      assert.ok(walls[level]?.length, site.room + ' has no walls on level ' + level);
      const grid = deckGrid(walls[level], start(level), visitorRadius);
      assert.equal(grid.leak, false, 'Open navigation boundary on level ' + level);
      decks.set(level, { grid, nearby: wallIndex(walls[level]) });
    }
    const { grid, nearby } = decks.get(level);
    const reachable = position => grid.cells[grid.index(position)] === 2;
    for (const [u, d] of [[-.65, 1.04], [0, 1.28], [.72, 1.06], [0, 1.7]]) {
      assert.ok(reachable(point(site, nav, u, d)), site.room + ' approach at ' + [u, d] + ' is blocked');
    }
    for (let i = -9; i <= 9; i++) {
      assert.ok(reachable(site.corridor(i * .2)), site.room + ' interrupts the corridor');
    }

    const from = point(site, nav, .72, 1.14), seat = point(site, nav, .72, .37);
    const motion = seat.map((value, i) => value - from[i]);
    const stopped = resolve(from, motion, nearby(from, motion));
    assert.ok(Math.hypot(stopped[0] - seat[0], stopped[1] - seat[1]) > .45, site.room + ' bench has no collision');
  }
});
