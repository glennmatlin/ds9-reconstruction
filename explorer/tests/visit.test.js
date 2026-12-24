import test from 'node:test';
import assert from 'node:assert/strict';
import {station} from '../src/station.js';
import {interior} from '../src/interior.js';
import {walker} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {parked} from '../src/hangar-layout.js';
import {deck} from '../src/ring-layout.js';

const publicRoute=['Arrival airlock','Infirmary','Bajoran temple','Quark’s','Turbolift',
  'Upper gallery','Gallery ramp','Holosuite arcade','Holosuite','Quark’s balcony',
  'Quark’s stairs','Quark’s','Quark’s stairs','Quark’s balcony','Gallery ramp','Upper gallery',
  'Turbolift','Ops pit','Commander’s office','Turbolift','Replimat',
  'Security office','Control desk','Holding area','Control desk','Security office','Second airlock','Ring lift','Ring transit','Docking Ring',
  'Passenger lounge','Ring lift','Ring transit','Habitat Ring','Crew quarters'];
const landing=['Launch bay','Boarding bridge','Runabout cockpit','sit','ready','depart',
  'circuit','dock','ready','stand','Runabout cockpit','Runabout passage','Aft cabin',
  'Runabout passage','Runabout cockpit','Boarding bridge','Launch bay'];

test('J follows one continuous route on first visit and with cars at previous destinations',()=>{
  const hull=station(),rooms=interior(),w=walker(rooms,hull);
  hull.updateMatrixWorld(true);
  const ship=w.runabout;
  for(const [mode,steps] of [['visit',[1/24]],['visit',[.075,.047,.021,.0167]],['flight',[1/30]]]){
    const expected=mode==='flight'?[...landing]:[...publicRoute,...landing];
    const route=guidedWalk(w,mode);
    let elapsed=0,frame=0,changes=0,chase=ship.chase;
    const previous=w.camera.position.clone();
    const speedLimits={'Ring transit':50,Turbolift:34,depart:48,dock:48,circuit:162};
    while(!route.done&&!route.error&&elapsed<650){
      const dt=steps[frame++%steps.length];
      route.tick(dt);elapsed+=dt;
      const place=ship.engaged?ship.phase:w.place;
      if(expected[0]===place)expected.shift();
      const distance=previous.distanceTo(w.camera.position);
      if(chase!==ship.chase){changes++;assert.ok(['depart','dock','circuit'].includes(place));}
      else assert.ok(distance<=(speedLimits[place]||4)*dt+.001,place+' discontinuity at '+route.step+': '+distance);
      assert.equal(ship.blocked,false);
      previous.copy(w.camera.position);
      chase=ship.chase;
    }
    assert.equal(route.error,'');
    assert.equal(route.done,true);
    assert.deepEqual(expected,[]);
    assert.equal(changes,6);
    assert.equal(w.place,'Launch bay');
    assert.equal(ship.engaged,false);
    const {x,y,z}=ship.position;
    assert.ok(Math.hypot(x-parked.x,y-deck,z-parked.z)<1e-6);
  }
});
