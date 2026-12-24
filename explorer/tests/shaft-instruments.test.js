import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {deckGrid} from '../src/deck-grid.js';
import {box} from '../src/parts.js';
import {instrumentNames,shaftInstruments} from '../src/shaft-instruments.js';
import {resolve,visitorRadius} from '../src/walk.js';
import {surveyServiceDeck} from './service-survey.js';

const materials = Object.fromEntries(
  ['charcoal','wall','metal','bronze','rust','trim','glassDark','amber','luminous','teal']
    .map(name => [name,new MeshStandardMaterial({name})]),
);
const counts = {23:35,24:35,30:35,35:34,36:34};
const levels = Array.from({length:19},(_,i) => i+18);
const kits = levels.map(n => shaftInstruments(materials,n));
const roomWalls = [
  [-6.1,0,-1.3,0,.055],[1.3,0,6.1,0,.055],[-6.1,4.2,6.1,4.2,.055],
  [-6.1,0,-6.1,4.2,.055],[6.1,0,6.1,4.2,.055],
  [-1.3,-1.22,-1.3,0,.055],[1.3,-1.22,1.3,0,.055],[-1.3,-1.22,1.3,-1.22,.055],
];
const exterior = new Group();

function testRoom(mesh) {
  const room = new Group();
  room.add(mesh);
  for (const [w,z,d] of [[12.2,2.1,4.2],[2.6,-.61,1.22]]) {
    box(room,materials.wall,0,-.075,z,w,.15,d);
    box(room,materials.metal,0,3.63,z,w,.16,d);
  }
  return room;
}

function cameraHit({point,target,pitch},mesh) {
  const [x,z] = point, dx = target[0]-x, dz = target[1]-z;
  const direction = new Vector3(dx,Math.tan(pitch)*Math.hypot(dx,dz),dz).normalize();
  return new Raycaster(new Vector3(x,1.64,z),direction,.02,8).intersectObject(mesh,true)[0];
}

test('all 19 instrument rooms preserve entry, usable aisles and sightlines', () => {
  assert.deepEqual(Object.keys(instrumentNames).map(Number),levels);
  assert.equal(new Set(Object.values(instrumentNames)).size,levels.length);
  let surveyed = 0;
  for (const [i,n] of levels.entries()) {
    const {mesh,walls,path,views} = kits[i];
    const {min,max} = new Box3().setFromObject(mesh,true);
    assert.ok(min.x>=-5.87001 && max.x<=5.87001 && min.z>=1.62 && max.z<=3.97001,n);
    assert.ok(min.y>=-1e-5 && max.y<=3.55,n);
    const colliders = [...walls,...roomWalls].map(([x1,z1,x2,z2,r]) => ({x1,z1,x2,z2,r}));
    const start = [0,-.58];
    const floor = deckGrid(colliders,start,visitorRadius);
    assert.ok(!floor.leak && floor.pending.length>1900,n);
    const {checked,missingBed,missingRoof,low,vertical,examples} =
      surveyServiceDeck(floor,0,3.6,testRoom(mesh),exterior);
    assert.ok(!missingBed && !missingRoof && !low && !vertical.length,
      JSON.stringify({n,missingBed,missingRoof,low,vertical,examples}));
    surveyed += checked;
    assert.deepEqual(path[0],[0,1.12]);
    assert.deepEqual(path.at(-1),path[0]);
    let position = start;
    for (const point of [...path,start]) {
      const motion = point.map((v,j) => v-position[j]);
      position = resolve(position,motion,colliders);
      assert.ok(Math.hypot(point[0]-position[0],point[1]-position[1])<1e-6,
        JSON.stringify({n,point,position}));
    }
    assert.equal(views.length,2,n);
    for (const [j,view] of views.entries()) {
      assert.ok(path.some(point => point[0]===view.point[0] && point[1]===view.point[1]),n);
      const hit = cameraHit(view,mesh);
      assert.ok(hit && Math.sign(hit.point.x)===(j===0?-1:1),view.name);
      if (counts[n] && j===0) assert.equal(hit.object.name,'Nonstandard gas sample vials');
    }
  }
  assert.ok(surveyed>38_000);
});

test('five air rooms contain 173 separate 5.2 mm by 21 mm gas sample vials', () => {
  let total = 0;
  for (const [i,n] of levels.entries()) {
    const vials = kits[i].mesh.getObjectByName('Nonstandard gas sample vials');
    if (!counts[n]) {
      assert.equal(vials,undefined,n);
      continue;
    }
    const {groups,index,attributes:{position}} = vials.geometry;
    assert.equal(groups.length,counts[n],n);
    const origins = [];
    const point = new Vector3();
    for (const {start,count} of groups) {
      assert.ok(count>0 && count%3===0 && start+count<=index.count,n);
      const bounds = new Box3();
      for (let j=start;j<start+count;j++) {
        bounds.expandByPoint(point.fromBufferAttribute(position,index.getX(j)));
      }
      const size = bounds.getSize(new Vector3());
      assert.ok(Math.abs(size.x-.0052)<1e-6 && Math.abs(size.y-.021)<1e-6
        && Math.abs(size.z-.0052)<1e-6,JSON.stringify({n,size}));
      const center = bounds.getCenter(new Vector3());
      assert.ok(origins.every(other => other.distanceTo(center)>.0052),n);
      origins.push(center);
    }
    total += groups.length;
  }
  assert.equal(total,173);
});
