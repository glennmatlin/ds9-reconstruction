import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Raycaster,Vector3} from 'three';
import {galleryBays,galleryDoors,fanGalleries,bridgeDeck,innerSill} from '../src/gallery-layout.js';
import {interior} from '../src/interior.js';
import {buildStages} from '../src/station.js';
import {walker,stops} from '../src/walk.js';
import {floorGrid} from '../src/map.js';
import {mallPoint,mainRadius} from '../src/promenade-plan.js';
import {paneRadius,promenadePanes} from '../src/window-frames.js';
import {frame} from '../src/transport.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const model=interior();
const hull=buildStages().next().value.root;
const assembly=model.root.getObjectByName('Level 6 ring galleries');
const scan=indexStructure(model.root,hull);
const core=hull.getObjectByName('Core');
const transform=({pose:p})=>model.root.matrixWorld.clone().multiply(new Matrix4().makeRotationY(p.angle).setPosition(p.x,0,p.z));
const world=(bay,x,y,z)=>new Vector3(x,y,z).applyMatrix4(transform(bay));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const down=new Vector3(0,-1,0);

test('a two-way walk from the public street reaches every viewing position without a new level or a camera cut',()=>{
  const w=walker(model),brisk=new Set(['ShiftLeft']),grid=floorGrid(30,model.walls[30]);
  assert.equal(grid.leak,false);assert.equal(galleryDoors.length,12);
  function to(point){
    const budget=Math.ceil(distance(w.point,point)/.11)+18;
    for(let k=0;k<budget&&distance(w.point,point)>.012;k++){
      const eye=w.camera.position.clone(),dt=[.05,.044,.035,.061][k%4];
      w.update(brisk,dt,point);
      assert.ok(eye.distanceTo(w.camera.position)<3.46*dt+.01);
      assert.equal(w.floor,30);
    }
    assert.ok(distance(w.point,point)<.014,w.place+' at '+w.point+' blocked on way to '+point);
    assert.equal(grid.cells[grid.index(point)],2,'unreachable on floor plan '+point);
  }
  for(const {name,bays,doors} of fanGalleries){
    const start=stops.findIndex(s=>s.name===name);
    assert.ok(start>=0);
    w.jump(start);
    assert.equal(w.place,name);
    to(bays[2].center);
    for(const dir of [0,1]){
      const a=doors[dir],b=doors[1-dir];
      to(a.center);
      a.path.toReversed().forEach(to);
      const steps=Math.ceil(Math.abs(b.bearing-a.bearing));
      for(let i=1;i<=steps;i++)to(mallPoint(a.bearing+(b.bearing-a.bearing)*i/steps,83));
      b.path.forEach(to);
      for(const bay of dir?bays:bays.toReversed()){
        to(bay.center);to(bay.end);assert.equal(w.place,name);
        to(bay.center);
      }
      to(bays[2].center);
    }
  }
});

test('the twelve spans clear both decks, with solid flooring from the circular hall to each view',()=>{
  const hits=[];
  for(const bay of galleryDoors){
    const pose=transform(bay);
    for(const box of [
      clearanceBox(-.76,.76,bridgeDeck+.028,bridgeDeck+2.20,innerSill-.70,1.30),
      clearanceBox(-1.52,1.52,.08,2.12,mainRadius-1.2-frame.radius,mainRadius+1.2-frame.radius)
    ]){
      const conflict=scan(pose,box);
      if(conflict.length)hits.push([bay.bearing,conflict]);
    }
    const surfaces=[assembly,model.root.getObjectByName('Upper Core Level 6')];
    const ray=new Raycaster();
    for(let i=0;i<=155;i++){
      const z=-27+31*i/155;
      ray.set(world(bay,0,bridgeDeck+.18,z),down);ray.far=.20;
      const hit=ray.intersectObjects(surfaces)[0];
      assert.ok(hit&&Math.abs(.18-hit.distance)<.015,'floor at '+[bay.bearing,z]);
    }
  }
  assert.deepEqual(hits,[]);
});

test('all thirty added pressure panes have a continuous walking aisle and three clear sightlines in both directions',()=>{
  assert.equal(galleryBays.length,30);
  assert.equal(promenadePanes.filter(p=>p.live).length,38);
  const hits=[];
  for(const bay of galleryBays){
    // Include both seams, ending inside the two solid end walls.
    const left=bay.index===2?-4.58:-5.01,right=bay.index===-2?4.58:5.01;
    const conflict=scan(transform(bay),clearanceBox(left,right,bridgeDeck+.030,bridgeDeck+2.05,1.94,2.93));
    if(conflict.length)hits.push([bay.bearing,conflict]);
    const pane=promenadePanes.find(p=>p.sector===bay.sector&&p.slot===bay.slot);
    assert.equal(pane.live,true);
    const room=assembly.getObjectByName(bay.name);
    for(const side of [0,-1,1]){
      const x=side*.72,eye=world(bay,side*2.16,bridgeDeck+1.64,3.86);
      const target=world(bay,x,5.1,Math.sqrt(paneRadius(5.1)**2-x*x)-frame.radius);
      const direction=target.clone().sub(eye).normalize();
      const ray=new Raycaster(eye,direction,0,9);
      const [hit]=ray.intersectObject(core);
      assert.equal(hit?.object.name,'Gallery windows','pane '+bay.bearing);
      assert.ok(hit.point.distanceTo(target)<.026);
      ray.far=hit.distance-.001;
      assert.equal(ray.intersectObject(room).length,0,'outward '+[bay.bearing,side]);
      const back=new Raycaster(hit.point.clone().addScaledVector(direction,.32),direction.negate(),0,hit.distance+.32);
      assert.equal(back.intersectObject(room).length,0,'inward '+[bay.bearing,side]);
    }
  }
  assert.deepEqual(hits,[]);
});
