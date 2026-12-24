import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {buildStages} from '../src/station.js';
import {frame} from '../src/transport.js';
import {stops,walker} from '../src/walk.js';
import {floorGrid} from '../src/map.js';
import {lookoutStarts} from '../src/upper-stops.js';
import {lookoutPanes,stairAxis,onDeck,guardRadius,bridgeRadius} from '../src/lookout-plan.js';
import {lookout,sightAngles} from '../src/lookout-band.js';

const model=interior(),hull=buildStages().next().value.root;
const core=hull.getObjectByName('Core'),floor=model.root.getObjectByName('Upper Core Level 5');
const gallery=floor.getObjectByName('Observation gallery');
const distance=([x,z],[a,b])=>Math.hypot(x-a,z-b);
const stairPoint=x=>[x,stairAxis-frame.radius];
const fromLobby=stops.findIndex(s=>s.name==='Level 5 lobby');
const close=(a,b,tol=.008)=>assert.ok(Math.abs(a-b)<tol,a+' expected '+b);
hull.updateMatrixWorld(true);model.root.updateMatrixWorld(true);

test('a visitor can walk from Lift C, climb either stair, visit every gallery pane and descend the other stair',()=>{
  const w=walker(model),grid=floorGrid(29,model.walls[29]);
  assert.equal(grid.leak,false);assert.ok(fromLobby>=0);
  assert.equal(lookoutPanes.length,50);
  const brisk=new Set(['ShiftLeft']);
  function to(p){
    const budget=Math.ceil(distance(w.point,p)/.09)+14;
    for(let k=0;k<budget&&distance(w.point,p)>.008;k++){
      const previous=w.camera.position.clone(),dt=[.043,.037,.052,.064][k%4];
      w.update(brisk,dt,p);
      const now=w.camera.position,step=Math.hypot(now.x-previous.x,now.z-previous.z);
      assert.ok(step<3.46*dt+.001);
      assert.ok(Math.abs(now.y-previous.y)<step*.700+.0001,'discontinuous rise '+w.point);
      assert.equal(w.floor,29);
    }
    assert.ok(distance(w.point,p)<.009,w.place+' blocked at '+w.point+' toward '+p);
    assert.equal(grid.cells[grid.index(p)],2,'unreachable on floor plan '+p);
  }
  const approach=Math.atan2(32.3,stairAxis);
  for(const sign of [1,-1]){
    w.jump(fromLobby);
    const lobby=w.point.slice();
    to(stairPoint(0));close(w.camera.position.y,55.74);
    to(stairPoint(sign*12));
    assert.equal(w.place,sign>0?'East observation stair':'West observation stair');
    to(stairPoint(sign*32.3));close(w.camera.position.y,67.62);
    for(const a of lookoutPanes.filter(a=>a<approach).toReversed())to(onDeck(sign*a));
    for(const a of lookoutPanes){
      to(onDeck(sign*a));
      to(onDeck(sign*a,guardRadius-.68));
      assert.equal(w.place,'Observation gallery');
      close(w.camera.position.y,67.62);
      to(onDeck(sign*a));
    }
    for(const a of lookoutPanes.filter(a=>a<approach))to(onDeck(-sign*a));
    to(stairPoint(-sign*32.3));to(stairPoint(-sign*12));to(stairPoint(0));
    close(w.camera.position.y,55.74);to(lobby);
    assert.equal(w.place,'Lift C lobby');
  }
  for(const stop of lookoutStarts){
    const i=stops.indexOf(stop);
    assert.ok(i>=0);w.jump(i);
    assert.equal(w.floor,29);
    assert.equal(w.place,stop.name==='Gallery curve'?'Observation gallery':stop.name);
  }
});

test('all fifty glazed openings align with the gallery in both directions at three eye positions',()=>{
  const ray=new Raycaster(),point=(a,r,y,u=0)=>new Vector3(
    r*Math.cos(a)-u*Math.sin(a),y,r*Math.sin(a)+u*Math.cos(a));
  const glass=core.getObjectByName('Gallery windows');
  const down=new Vector3(0,-1,0);
  let attempts=0;
  for(const a of sightAngles.flat()){
    for(const side of [-1,0,1]){
      const eye=point(a,bridgeRadius,67.62,side*.93);
      const pane=point(a,lookout.radius-.52,67.62,side*.52);
      const outward=pane.clone().sub(eye).normalize();
      ray.set(eye,down);ray.far=1.8;
      close(ray.intersectObject(gallery)[0]?.point.y,65.98);
      ray.set(eye,outward);ray.far=12;
      const hit=ray.intersectObject(core)[0];
      assert.equal(hit?.object.id,glass.id,'missed the glass at '+[a,side]);
      assert.ok(hit.point.distanceTo(pane)<.028);
      ray.far=hit.distance-.003;
      assert.equal(ray.intersectObject(floor).length,0,'blocked view at '+[a,side]);
      const outside=hit.point.clone().addScaledVector(outward,3.1);
      ray.set(outside,outward.clone().negate());ray.far=3.15;
      assert.equal(ray.intersectObject(core)[0]?.object.id,glass.id,'sealed exterior at '+[a,side]);
      attempts++;
    }
  }
  assert.equal(attempts,150);
});

test('the terminal bulkheads and rails keep the walker on the deck and the lower route stays at its old elevation',()=>{
  const w=walker(model),brisk=new Set(['ShiftLeft']);
  w.jump(stops.indexOf(lookoutStarts[1]));
  const a=lookoutPanes[2];
  for(let k=0;k<75;k++)w.update(brisk,.05,onDeck(a,74));
  const r=Math.hypot(w.point[0],w.point[1]+frame.radius);
  assert.ok(r>guardRadius-.48&&r<guardRadius-.28);
  for(const sign of [-1,1]){
    w.jump(stops.indexOf(lookoutStarts[sign>0?0:3]));
    for(let k=0;k<240;k++)w.update(brisk,.05,stairPoint(sign*32.3));
    // A direct chord from the landing runs into an inner rib.
    for(let k=0;k<150;k++)w.update(brisk,.05,onDeck(sign*.28));
    assert.ok(distance(w.point,onDeck(sign*.28))<.01);
    for(let k=0;k<280;k++)w.update(brisk,.05,onDeck(0));
    assert.ok(w.point[0]*sign>3.6&&w.point[0]*sign<4.05);
    close(w.camera.position.y,67.62);
    w.jump(fromLobby);
    for(let k=0;k<410;k++){
      w.update(brisk,.047,[0,73-frame.radius]);
      close(w.camera.position.y,55.74);
    }
    assert.ok(distance(w.point,[0,73-frame.radius])<.01);
    for(let k=0;k<26;k++)w.update(brisk,.05,[sign*5,73-frame.radius]);
    assert.ok(Math.abs(w.point[0])<1.85);
  }
});
