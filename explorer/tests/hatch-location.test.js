import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beltClinic} from '../src/health-plan.js';
import {floors} from '../src/housing-plan.js';
import {radiusOnFloor} from '../src/courts.js';
import {beltRadius} from '../src/ring-plan.js';
import {half,radius,ringLevel} from '../src/ring-layout.js';
import {rad} from '../src/parts.js';


test('each 9.50 m Habitat lab meets a straight corridor across its full width and depth',()=>{
  const sites=floors.flatMap(beltClinic);
  assert.equal(sites.length,3);
  for(const s of sites){
    const reach=Math.atan2(4.75+.055,radius-half-9.25-.055)/rad;
    const lane=s.level===ringLevel?beltRadius:radiusOnFloor;
    for(let i=-20;i<=20;i++)assert.equal(lane(s.theta+i*reach/20),radius,s.id);
    const court=floors.find(f=>f.level===s.level).inner;
    for(const c of court)assert.ok(Math.abs(c.theta-s.theta)>reach+.53,s.id);
  }
});
