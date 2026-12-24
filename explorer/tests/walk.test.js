import test from 'node:test';
import assert from 'node:assert/strict';
import {guidedWalk} from '../src/tour.js';
import {landingHigh,stairApproach} from '../src/spiral-plan.js';
import {suites,temple} from '../src/stage.js';
import {templeAxis} from '../src/public-views.js';
import {replimatRoutes} from '../src/replimat-plan.js';
import {Vector3,Raycaster,MeshBasicMaterial,DoubleSide,Group} from 'three';
import {walker,liftPoint,liftLocal,landingA,frame,galleryHeight,barHeight,spawn,midpoint,secondAirlock} from '../src/walk.js';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {navigation} from '../src/navigation.js';
import {jambs,throat} from '../src/windows.js';
import {stops} from '../src/walk.js';
import {floorGrid} from '../src/map.js';

const geo=interior(), model=station();
model.updateMatrixWorld(true);
const up=new Vector3(0,1,0);
const near=(a,b,tolerance=1e-5)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b);
const local=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(geo.root.matrixWorld);
const dir=(x,y,z)=>new Vector3(x,y,z).transformDirection(geo.root.matrixWorld);
function start(stop){
  const w=walker(geo);
  w.resize(1550,980);
  w.jump(stop);
  function frames(sec,...codes){
    const keys=new Set(codes);
    for(let i=0;i<Math.round(sec*60);i++)w.update(keys,1/60);
    geo.root.updateMatrixWorld(true);
  }
  // Drive the real walking controller. Each leg uses a turn and forward
  // movement, without assigning a position or bypassing the collision mesh.
  function go(x,z){
    const [a,b]=w.point,dx=x-a,dz=z-b;
    const d=w.camera.getWorldDirection(new Vector3()).applyAxisAngle(up,-frame.angle);
    w.turn((Math.atan2(-d.x,-d.z)-Math.atan2(-dx,-dz))/2.12,0);
    frames(Math.hypot(dx,dz)/1.68,'KeyW');
    near(w.point[0],x,0.045);near(w.point[1],z,0.045);
  }
  function click(u,v,h){
    const [x,z]=liftPoint(u,v);
    const p=local(x,h+w.floor*galleryHeight,z).project(w.camera);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<1);
    return w.panelHit((p.x+1)/2,(1-p.y)/2);
  }
  return {w,go,frames,click};
}

test('reachable floor plans are enclosed and include every walking start',()=>{
  const {w}=start(0);
  for(const floor of [0,1,2,3]){
    const grid=floorGrid(floor,floor===2?w.balconyWalls:geo.walls[floor]);
    assert.equal(grid.leak,false);
    assert.ok(grid.pending.length>50);
    const targets=stops.filter(o=>(o.level||0)===floor).map(o=>o.point);
    if(floor===2)targets.push(landingHigh(-1),landingHigh(1));
    else targets.push(liftPoint(0,-1,floor));
    if(floor===0||floor===3)targets.push(liftPoint(0,-1,floor,1));
    if(floor===0)targets.push(midpoint(secondAirlock[0],secondAirlock[2]));
    for(const point of targets)assert.equal(grid.cells[grid.index(point)],2,'unreachable '+point);
  }
});

test('return to the airlock via both entrances to the bar',()=>{
  const {go,w}=start(0);
  const street=[[-14,-2.6],[-11,-2.25],[-7,0],[-4,1.8]];
  for(const p of street)go(...p);
  go(-2.6,-1.55);go(0,-3);assert.equal(w.place,'Quark’s');
  go(2.6,-1.55);go(3.6,1.35);go(0,2);
  for(const p of street.reverse())go(...p);
  go(...spawn);assert.equal(w.place,'Arrival airlock');
});

test('infirmary and security open from either side and their rooflines stay inside the shell',()=>{
  const {go,w,frames}=start(0);
  const door=suites.map(s=>midpoint(...s.outline));
  const towardHull=dir(0,0,1);
  const recess=new Group();
  for(const x of jambs)throat(recess,{metal:new MeshBasicMaterial({side:DoubleSide})},x);
  for(const {outline} of [...suites,{outline:temple}]){
    for(const [i,a] of outline.entries()){
      const b=outline[(i+1)%outline.length];
      for(let j=0;j<6;j++){
        const x=a[0]+(b[0]-a[0])*j/6,z=a[1]+(b[1]-a[1])*j/6;
        const ray=new Raycaster(local(x,3.22,0),towardHull);
        const skin=ray.intersectObject(model.getObjectByName('Core'),true)[0];
        assert.ok(skin&&skin.distance-z>0.4,'roof meets hull at '+[x,z]);
        const windows=new Raycaster(new Vector3(x,3.22,0),new Vector3(0,0,1));
        const rim=windows.intersectObject(recess,true)[0];
        assert.ok(!rim||rim.distance>z+0.4,'roof meets gallery sill at '+[x,z]);
      }
    }
  }
  function doorRay(i){
    const [a,b]=suites[i].outline,[x,z]=door[i];
    const normal=new Vector3(a[1]-b[1],0,b[0]-a[0]).normalize();
    const start=local(x,1.64,z),toward=dir(...normal);
    const ray=new Raycaster(start.addScaledVector(toward,-1.22),toward);
    return ray.intersectObject(geo.root,true)[0].distance;
  }
  frames(0.6);
  for(const i of [0,1])near(doorRay(i),1.315,0.005);
  const entry=[[-14,-2.6],[-11,-2.25],[-9.1,0.35]];
  const across=[[-7,0],[-4,1.8],[0,2],[4,1.8],[7,0],[11,-2.25],[11.03,-1.02]];
  const around=[[13.50,2.70],[12.36,3.41],[12.38,4.39],[12.82,5.60],[13.72,5.83],[14.59,5.25]];
  for(const p of entry)go(...p);
  go(...door[0]);assert.ok(doorRay(0)>4);
  go(-10.78,4.30);go(-14.90,4.30);assert.equal(w.place,'Infirmary');
  go(-7.96,4.30);assert.equal(w.place,'Infirmary');
  near(doorRay(0),1.315,0.005);
  go(-10.78,4.30);go(...door[0]);assert.ok(doorRay(0)>4);
  go(...entry.at(-1));
  for(const p of across)go(...p);
  go(...door[1]);assert.ok(doorRay(1)>4);
  for(const p of around)go(...p);
  assert.equal(w.place,'Security office');near(doorRay(1),1.315,0.005);
  for(const p of around.reverse())go(...p);
  go(...door[1]);assert.ok(doorRay(1)>4);
  for(const p of across.reverse())go(...p);
  for(const p of entry.reverse())go(...p);
  go(...spawn);assert.equal(w.place,'Arrival airlock');
  for(const i of [0,1])near(doorRay(i),1.315,0.005);
});

test('walk from the temple across the street to the replicators and round tables',()=>{
  const {w,go}=start(1);
  const approach=[[-4,1.8],templeAxis(-2.55),templeAxis(-.70),templeAxis(.62)];
  for(const p of approach)go(...p);
  assert.equal(w.place,'Bajoran temple');
  go(...templeAxis(-.70));go(...templeAxis(-2.55));
  const path=[[0,2],[4,1.8],[7,0],[9,-2.9]];
  for(const p of path)go(...p);
  for(const route of [replimatRoutes.replicators,replimatRoutes.dining]){
    for(const point of route)go(...point);
    assert.equal(w.place,'Replimat');
    for(const point of route.slice(0,-1).reverse())go(...point);
  }
  for(const p of path.reverse())go(...p);
  assert.equal(w.place,'Promenade');
});

test('each spiral fits a standing visitor and the balcony connects them',()=>{
  const {go,w,frames}=start(2);
  for(const p of stairApproach(1))go(...p);
  const climb=(action,finalHeight)=>{
    assert.equal(w.context(),action);w.use();
    let clearance=Infinity;
    for(let n=0;n<125;n++){
      frames(0.05);
      const ray=new Raycaster(w.camera.position,up,0,4);
      const hit=ray.intersectObject(geo.root,true)[0];
      if(hit)clearance=Math.min(clearance,1.64+hit.distance);
    }
    assert.ok(clearance>=2&&clearance<3,'headroom '+clearance);
    near(w.camera.position.y,frame.deck+1.64+finalHeight);
    assert.equal(w.moving,false);
  };
  climb('Climb stairs',barHeight);
  assert.equal(w.place,'Quark’s balcony');
  go(...landingHigh(-1));climb('Descend stairs',0);
  assert.equal(w.place,'Quark’s');
});

test('the closed door blocks entry, both panels work, and the occupied car reaches the windows and returns',()=>{
  const {go,w,frames,click}=start(3);
  assert.equal(w.panelHit(0.5,0.5),false);
  for(const side of [-1,1])assert.ok(click(side*1.31,0.29,1.43));
  frames(2,'KeyW','ShiftLeft');
  near(liftLocal(w.point)[1],0.32);
  w.use();frames(1);
  const ray=new Raycaster(w.camera.position,w.camera.getWorldDirection(new Vector3()));
  assert.ok(ray.intersectObject(geo.root,true)[0].distance>2.2);
  frames(0.8,'KeyW');
  function ride(to,name){
    assert.equal(w.context(),'Ride to '+name);
    assert.ok(click(0,-1.98,1.82));
    const point=w.point;
    w.use();
    for(let i=0;i<80;i++){
      frames(0.05,'KeyA');
      const y=geo.cab.position.y;
      if(y>0&&y<galleryHeight){
        for(const door of geo.doors.flat())near(Math.abs(door.position.x),0.5);
        near(w.camera.position.y,frame.deck+1.64+y);
        assert.deepEqual(w.point,point);
      }
      if(!w.moving)break;
    }
    assert.equal(w.floor,to);assert.equal(w.moving,false);
    near(w.camera.position.y,frame.deck+1.64+to*galleryHeight);
  }
  ride(1,'gallery');
  go(...liftPoint(0,2.8));
  const bridge=[[-7,-1.3],[-7.24,1.5],[-7.24,3.86],[0,3.86]];
  for(const p of bridge)go(...p);
  go(10.49,3.86);
  assert.equal(w.place,'Upper gallery');
  for(const p of bridge.reverse())go(...p);
  go(...liftPoint(0,2.8));go(...liftPoint(0,-1.04));ride(0,'Promenade');
  go(...liftPoint(0,1.25));go(-7,0);
  assert.equal(w.place,'Promenade');
});

test('all three glazed apertures give a two-way sightline to the same world',()=>{
  for(const x of jambs){
    const out=new Raycaster(local(x,5.04,3.86),dir(0,-0.23,1));
    const interiors=out.intersectObject(geo.root,true);
    const hits=out.intersectObject(model,true);
    assert.equal(hits[0].object.name,'Gallery windows');
    const rim=hits.find(h=>!h.object.material.transparent);
    assert.equal(rim.object.parent.name,'Habitat ring');
    assert.ok(rim.distance>120&&rim.distance<150);
    assert.ok(!interiors.some(h=>h.distance<rim.distance),'Obstructed gallery sightline');
    if(x===jambs[0]){
      assert.equal(interiors.length,0);
      const original=station({rebuildHabitatCaps:false});
      original.updateMatrixWorld(true);
      const legacy=out.intersectObject(original,true).find(hit=>!hit.object.material.transparent);
      near(legacy.distance,134.465,.02);
      // The broader cap layout exposes the original titanium shell here.
      assert.equal(rim.object.name,'Habitat ring / Titanium');
      assert.equal(rim.object.geometry.attributes.capKind.getX(rim.face.a),1);
      near(rim.distance,135.803,.002);
    }else{
      // With the hatch pair at 32.5°, F is behind both the central
      // and right-hand panes. They meet different faces of the hangar.
      assert.match(rim.object.name,/Bay covers/);
      assert.equal(interiors[0].object.parent.parent.name,'Launch bay F');
      near(interiors[0].distance,x===0?145.440:164.626,.02);
    }
    const inside=new Raycaster(local(x,5.04,16),dir(0,0,-1));
    const room=inside.intersectObject(geo.root,true)[0];
    if(x===jambs[0]){
      // The left window now faces the upper doorway around Lift A.
      assert.equal(room.object.parent.name,'Quark’s upper entrance and holosuite arcade');
      // The repositioned A jamb turns the arcade wall from its fixed
      // west corner. Measure to the front face of its 184 mm panel.
      const pitch=(landingA[1]+6.19)/(landingA[0]+10.65);
      near(room.distance,16+6.19-(x+10.65)*pitch-.092*Math.hypot(1,pitch),.015);
    }else assert.equal(room.object.parent.name,'Promenade architecture');
    const hull=inside.intersectObject(model,true);
    assert.equal(hull[0].object.name,'Gallery windows');
    // The opposite hall has three matching apertures. The interior must
    // intercept the beam before it can leave through the far glass.
    const farPane=hull.find(hit=>hit.distance>200);
    assert.equal(farPane.object.name,'Gallery windows');
    assert.ok(farPane.distance>248&&farPane.distance<250);
    assert.ok(room.distance>hull[0].distance&&room.distance<farPane.distance);
    assert.ok(!hull.some(hit=>!hit.object.material.transparent&&hit.distance<room.distance));
  }
});

test('free flight stops at the glazed hull and walking resumes at the original position',()=>{
  const {w}=start(5);
  const before=w.camera.position.clone();
  const flight=navigation(model);
  flight.resize(1280,800);
  w.leave();flight.outside(w.point[0]);
  assert.ok(flight.flying);
  const hit=flight.pick(0,0);
  assert.equal(hit.object.name,'Gallery windows');
  flight.update(new Set(['ShiftLeft','KeyW']),0.075);
  near(flight.camera.position.distanceTo(hit.point),1.5,0.001);
  w.resume();assert.ok(w.enabled);near(before.distanceTo(w.camera.position),0);
});

test('a passenger moves continuously through the core, walks to the office and rides back',()=>{
  const {w,frames,go,click}=start(3);
  w.use();frames(1);frames(2.05,'KeyW');
  assert.equal(w.alternate,'Ops');
  assert.equal(click(0,-1.96,1.96),'alternate');
  const depart=w.camera.position.clone();
  function travel(other,end){
    w.use(other);
    let prior=w.camera.position.clone(),transfer=false,neck=false;
    let progress=0;
    for(let i=0;i<790&&w.moving;i++){
      frames(1/60);
      const at=w.camera.position;
      assert.ok(at.distanceTo(prior)<0.6,'unexpected camera discontinuity');
      if(w.progress!==null){
        assert.ok(w.progress>=progress&&w.progress<=100);
        progress=w.progress;
      }
      const r=Math.hypot(at.x,at.z);
      if(r>15&&r<98){
        near(at.y,41.8+1.64);transfer=true;
      }
      if(at.y>70&&at.y<95){
        assert.ok(r<8);neck=true;
      }
      if(r>15&&r<98||at.y>70&&at.y<95){
        for(const shutter of geo.shutters)near(Math.abs(shutter.position.x),0.5);
      }
      prior.copy(at);
    }
    assert.ok(neck&&transfer);assert.equal(progress,100);
    assert.equal(w.floor,end);assert.equal(w.moving,false);
  }
  travel(true,3);
  near(w.camera.position.y,106.2+1.64);
  const path=[[-4.36,-0.87],[-2.08,-0.87],[-1.48,0.62],[-1.17,1.7],[0,2.14],[0,4.74],[0,6.92]];
  for(const p of path){
    go(...p);
    const floor=new Raycaster(w.camera.position,new Vector3(0,-1,0)).intersectObject(geo.ops,true)[0];
    assert.ok(floor,'missing floor at '+p);
    near(floor.distance,1.64,0.035);
  }
  assert.equal(w.place,'Commander’s office');near(w.camera.position.y,105.6+1.32+1.64);
  go(.45,7.31);
  for(const p of path.reverse())go(...p);
  go(...liftPoint(0,-1,3));travel(false,0);
  assert.ok(w.camera.position.distanceTo(depart)<0.04);
  go(...liftPoint(0,1.7));assert.equal(w.place,'Promenade');
});

test('closed cabins hide the moving shaft at the corners, ceiling and floor',()=>{
  start(0);
  geo.root.updateMatrixWorld(true);
  const ray=new Raycaster();
  ray.far=4;
  for(const {cab} of geo.lifts){
    for(const x of [-0.77,0,0.77])for(const z of [-0.56,-1.08,-1.72]){
      const eye=new Vector3(x,1.64,z).applyMatrix4(cab.matrixWorld);
      for(let az=0;az<360;az+=4)for(let el=-82;el<=82;el+=8){
        const a=az*Math.PI/180,b=el*Math.PI/180;
        const d=new Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
        ray.set(eye,d.transformDirection(cab.matrixWorld));
        assert.ok(ray.intersectObject(cab,true).length,'open seam '+[cab.name,x,z,az,el]);
      }
    }
  }
});

test('lift passes through the modeled decks and crown without crossing a solid plate',()=>{
  const fixed=[geo.root.children[0],geo.root.children[1],geo.ops,model.getObjectByName('Core')];
  for(const bank of [0,1])for(const floor of [0,3]){
    const top=(floor===0?(bank?0:galleryHeight):106.2-frame.deck)+2.90;
    for(const u of [-1.265,0,1.265])for(const d of [-2.169,-1.10,-0.188]){
      const [x,z]=liftPoint(u,d,floor,bank);
      const base=local(x,41.8-frame.deck,z-(floor===3?frame.radius:0));
      const pass=new Raycaster(base,up,0,top+frame.deck-41.8);
      const hits=pass.intersectObjects(fixed,true);
      assert.equal(hits.length,0,'obstruction in shaft '+floor+': '+hits[0]?.object.name);
    }
  }
  for(const x of [-8.6,-6.2,-3.7,3.7,6.2,8.6]){
    const under=local(x,41.8-frame.deck+2.9,-5);
    const path=new Raycaster(under,dir(0,0,-1),0,108);
    assert.equal(path.intersectObjects(fixed,true).length,0);
  }
});

test('walk through Ops from lift A to lift B, ride down, then visit both airlocks',()=>{
  const {w,go,frames}=start(3);
  w.use();frames(1);frames(2.05,'KeyW');w.use(true);frames(13);
  assert.equal(w.floor,3);
  const approach=[[-4.36,-0.87],[-2.08,-0.87],[-1.48,0.62],[-1.17,1.7]];
  for(const p of approach)go(...p);
  go(0,2.14);
  for(const [x,z] of approach.reverse())go(-x,z);
  assert.equal(w.context(),'Call turbolift');
  w.use();frames(1);go(...liftPoint(0,-1,3,1));
  assert.equal(w.context(),'Ride to Promenade');assert.equal(w.alternate,'Upper Core Level 13 · Wardroom');
  w.use();frames(13);
  near(geo.lifts[0].cab.position.y,106.2-frame.deck);
  near(geo.lifts[1].cab.position.y,0);
  assert.equal(w.context(),'Ride to Ops');assert.equal(w.alternate,'Upper Core Level 13 · Wardroom');
  go(...liftPoint(0,1,0,1));
  for(const p of [[8,-0.4],[11,-2.25],[14.1,-2.65]])go(...p);
  go(...midpoint(secondAirlock[0],secondAirlock[1]));
  go(...midpoint(secondAirlock[0],secondAirlock[2]));
  assert.equal(w.place,'Second airlock');
  for(const p of [[14.1,-2.65],[11,-2.25],[7,0],[4,1.8],[0,2],[-4,1.8],[-7,0],[-11,-2.25],[-14,-2.6],spawn])go(...p);
  assert.equal(w.place,'Arrival airlock');
});

test('one guided walk connects the public rooms, with a safe handoff inside a moving cabin',()=>{
  const {w,frames}=start(0);
  for(const dt of [1/60,0.075]){
    const tour=guidedWalk(w),visits=new Set();
    const prior=w.camera.position.clone();
    for(let t=0;t<210&&!tour.done&&!tour.error;t+=dt){
      tour.tick(dt);visits.add(w.place);
      // A lift peaks at 33 m/s during the cross-core transfer.
      assert.ok(prior.distanceTo(w.camera.position)<34*dt+0.0001,'unexpected cut at step '+tour.step);
      prior.copy(w.camera.position);
    }
    assert.equal(tour.error,'');assert.ok(tour.done);
    for(const name of ['Arrival airlock','Promenade','Infirmary','Bajoran temple','Replimat','Quark’s','Turbolift','Upper gallery','Ops pit','Commander’s office','Security office','Control desk','Holding area','Second airlock']){
      assert.ok(visits.has(name),'missed '+name);
    }
    assert.equal(w.place,'Second airlock');
  }
  const tour=guidedWalk(w);
  for(let i=0;i<4000&&!w.coordinates;i++)tour.tick(1/60);
  assert.ok(w.coordinates);
  const before=w.camera.position.clone();
  frames(1/60,'KeyW');assert.ok(w.camera.position.distanceTo(before)<0.1);
  frames(13);assert.equal(w.floor,1);
  assert.equal(w.context(),'Ride to Promenade');
});

test('Ops calls the empty lift and returns via the gallery',()=>{
  const {w,go,frames}=start(6);
  for(const p of [[0,2.14],[-1.17,1.7],[-1.48,0.62],[-2.08,-0.87],[-4.2,-0.87]])go(...p);
  const still=w.camera.position.clone();
  assert.equal(w.context(),'Call turbolift');
  w.use();frames(13);assert.equal(w.context(),'Enter turbolift');
  near(still.distanceTo(w.camera.position),0);
  go(...liftPoint(0,-1,3));
  assert.equal(w.alternate,'gallery');
  w.use(true);frames(13);
  assert.equal(w.floor,1);go(...liftPoint(0,2.8));
  assert.equal(w.place,'Upper gallery');
});
