import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {navigation} from '../src/navigation.js';
import {lines,endWall} from '../src/pylon-layout.js';
import {locate,deck} from '../src/ring-layout.js';
import {guidedWalk} from '../src/tour.js';
import {walker} from '../src/walk.js';
import {floorGrid} from '../src/map.js';

const structure=interior(),hull=station();
hull.updateMatrixWorld(true);
const w=walker(structure,hull),nav=navigation(hull),keys=new Set();
nav.resize(1400,920);w.resize(1400,920);
function walk(p){
  for(let k=0;k<650;k++){
    if(Math.hypot(p[0]-w.point[0],p[1]-w.point[1])<.01)return;
    w.update(keys,.058,p);
  }
  assert.fail('stopped at '+w.point+' toward '+p);
}
function choose(s,u,d,h){
  const [x,z]=locate(s.world,u,d);
  const dir=new Vector3(x,deck+s.world.y+h,z).sub(w.camera.position).normalize();
  const old=w.camera.getWorldDirection(new Vector3());
  w.turn((Math.atan2(-old.x,-old.z)-Math.atan2(-dir.x,-dir.z))/2.12,
    (Math.asin(old.y)-Math.asin(dir.y))/2.12);
  return w.panelHit(.5,.5);
}
function operate(slot=0){
  w.use(slot);assert.ok(w.moving);
  let percent=0;
  for(let i=0;i<2400&&w.moving;i++){
    const at=w.camera.position.clone();
    w.update(keys,.025);
    assert.ok(w.camera.position.distanceTo(at)<1.51,'camera discontinuity');
    if(w.progress!==null){assert.ok(w.progress>=percent);percent=w.progress;}
  }
  assert.equal(w.moving,false);
}

test('the three call panels, six berths and their interior and exterior return paths agree',()=>{
  const street=floorGrid(0,structure.walls[0]);
  for(const [i,line] of lines.entries()){
    const first=line.door;
    w.jump(36+i*3);
    const start=w.camera.position.clone();
    assert.equal(street.cells[street.index(locate(first,0,-1.11))],2);
    assert.equal(w.context(),'Call pylon lift');
    assert.equal(choose(first,1.128,.221,1.452),true);
    operate();
    walk(locate(first,0,-1.11));
    let last=0;
    for(const index of [1,2,0,2,1,0]){
      const from=line.stops[last],to=line.stops[index];
      const slot=line.choices[last].indexOf(index);
      assert.equal(slot?w.alternate:w.context().slice(8),to.name);
      assert.equal(choose(from,0,-2.49,1.81-index*.265),slot?'alternate':true);
      operate(slot);
      assert.equal(w.floor,to.level);
      assert.ok(Math.abs(w.camera.position.y-1.64-deck-to.world.y)<.002);
      if(index){
        walk([15.22,0]);walk([endWall-1.13,0]);
        assert.equal(w.place,to.name+' · Outer lock');
        for(let j=0;j<30;j++)w.update(keys,.07,[endWall+3,0]);
        assert.ok(w.point[0]<endWall-.52&&w.point[0]>endWall-.61);
        const spot=w.camera.position.clone();
        w.leave();nav.besideTip(to);
        const hit=nav.pick(0,0);
        assert.equal(hit.object.parent.name,'Docking pylon axis '+to.number);
        assert.ok(Math.abs(hit.point.y-to.sign*469.5)<2.4);
        w.resume();assert.ok(spot.distanceTo(w.camera.position)<.001);
        walk([18,0]);walk([3.08,0]);walk([-1.11,0]);
      }
      last=index;
    }
    walk(locate(first,0,1.83));
    assert.ok(w.camera.position.distanceTo(start)<.012);
  }
});

test('the passenger tour returns to its starting point with no camera cuts',()=>{
  for(const dt of [1/24,.075]){
    const guide=guidedWalk(w,'pylons'),eye=w.camera.position.clone();
    let distance=0;
    const stops=['Upper Pylon 3','Upper Pylon 3 · Pressure gate','Upper Pylon 3 · Transfer tube',
      'Upper Pylon 3 · Outer lock','Upper Pylon 3 · Transfer tube','Lower Pylon 3','Promenade · Arc 2'];
    for(let i=0;i<260/dt&&!guide.done&&!guide.error;i++){
      const prior=w.camera.position.clone();
      guide.tick(dt);
      const d=w.camera.position.distanceTo(prior);
      distance+=d;
      assert.ok(d<60*dt);
      if(w.place===stops[0])stops.shift();
    }
    assert.equal(guide.error,'');assert.ok(guide.done);
    assert.deepEqual(stops,[]);assert.ok(distance>3650&&distance<3660);
    assert.ok(eye.distanceTo(w.camera.position)<.012);
  }
});
