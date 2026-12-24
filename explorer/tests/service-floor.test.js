import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {deckGrid} from '../src/deck-grid.js';
import {interior} from '../src/interior.js';
import {locate} from '../src/ring-layout.js';
import {entry,plants,staffMap} from '../src/service-plan.js';
import {station} from '../src/station.js';
import {visitorRadius} from '../src/walk.js';
import {surveyServiceDeck} from './service-survey.js';

let geometry, hull;

function openServiceLift(stop) {
  geometry ??= interior();
  const cars = geometry.network.services;
  assert.equal(cars?.length, 2, 'Expected two lower service lift cars');
  const car = cars.find(({ line }) => line.stops.some(({ level }) => level === stop.level));
  assert.ok(car, 'Expected a service lift car for ' + stop.name);
  car.draw(stop.center, stop.index, 1);
  // The grid includes the new through doors and the car interiors.
  // Dock every car serving this deck before surveying the open plan.
  for (const bank of geometry.network.column.cars) {
    const arrival = bank.line.stops.find(s => s.level === stop.level);
    if (arrival) bank.draw(arrival.center, arrival.index, 1);
  }
  for (const door of geometry.roomDoors) door.move(1);
  return geometry;
}

for (const area of plants) {
  test(area.title + ' has a continuous 10 cm floor sample grid and 2 m standing clearance', t => {
    const stop = entry(area);
    const geo = openServiceLift(stop);
    const walls = geo.walls[area.level];
    assert.ok(walls?.length, 'Missing navigation walls for level ' + area.level);
    const floor = deckGrid(walls, staffMap(area).start, visitorRadius);
    assert.equal(floor.leak, false, 'The open landing leaks to the grid boundary');
    assert.ok(floor.pending.length, 'The starting point is blocked');
    for (const [name, d] of [['landing approach', 0.5], ['door threshold', 0], ['cabin center', -1.42]]) {
      const p = locate(stop, 0, d);
      assert.equal(floor.cells[floor.index(p)], 2, name + ' is unreachable at ' + p.join(', '));
    }
    hull ??= station();
    const { checked, missingBed, missingRoof, low, examples, vertical } = surveyServiceDeck(
      floor, area.y, area.top, geo.root, hull,
    );
    assert.equal(checked, floor.pending.length, 'The survey did not visit every reachable sample');
    assert.ok(missingBed === 0 && missingRoof === 0 && low === 0 && vertical.length === 0, JSON.stringify({
      checked, missingBed, missingRoof, low, examples, verticalCount: vertical.length, vertical: vertical.slice(0, 4),
    }, null, 2));
    t.diagnostic(checked.toLocaleString('en-US') + ' reachable samples');
  });
}

test('service survey catches a floor gap, low ceiling, and thin vertical hull between sample centers', () => {
  const room = new Group(), hull = new Group();
  const material = new MeshBasicMaterial();
  function plane(x, y, w, d) {
    const mesh = new Mesh(new PlaneGeometry(w, d), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, 0);
    room.add(mesh);
  }
  const y = -40;
  const floor = { spans: () => [[0, -4, 4]] };
  plane(-0.225, y, 0.45, 0.2);
  plane(0, y + 2.5, 1, 0.2);
  plane(-0.3, y + 1.8, 0.15, 0.2);
  const wall = new Mesh(new PlaneGeometry(0.18, 2.2), material);
  wall.name = 'Vertical hull sliver';
  wall.rotation.y = Math.PI / 2;
  wall.position.set(-0.35, y + 1.1, 0);
  hull.add(wall);
  const result = surveyServiceDeck(floor, y, y + 3.2, room, hull);
  assert.equal(result.checked, 9);
  assert.equal(result.missingBed, 4);
  assert.equal(result.missingRoof, 0);
  assert.equal(result.low, 1);
  assert.match(result.vertical[0]?.surface ?? '', /Vertical hull sliver/);

  const panel = new Mesh(new BoxGeometry(0.12, 0.02, 0.1), material);
  panel.position.set(-0.1, y + 1.9, 0);
  hull.add(panel);
  assert.equal(surveyServiceDeck(floor, y, y + 3.2, room, hull).low, 2);
});
