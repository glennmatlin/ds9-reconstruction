import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {buildStages} from '../src/station.js';
import {advanceTrip} from '../src/transport.js';

import {cabin,origin,scan,shown,track} from './shaft-sweep.js';

test('the Ring Express clears both vertical shafts and the diagonal to Core',t=>{
  const geo=interior(),{express:car}=geo.network;
  assert.equal(car.line.name,'Ring lift');
  const body=cabin(car);
  const legs=car.line.route(0,1,true).legs.map((leg,i)=>({...leg,id:i+1}));
  const reverse=car.line.route(1,0,true).legs.toReversed();
  assert.equal(legs.length,3);
  assert.ok(legs[0].length>40&&legs[1].length>40&&legs[2].length>4);
  const paths=[];
  for(const [i,leg] of legs.entries()){
    assert.deepEqual(reverse[i].start,leg.end);
    assert.deepEqual(reverse[i].end,leg.start);
    const trip={t:0,legs:[leg],total:leg.length};
    const midpoint=advanceTrip(trip,leg.duration/2);
    const proof=track(leg,body,0,1);
    assert.ok(origin(midpoint).distanceTo(proof.pose)<1e-7&&Math.abs(midpoint.angle-proof.yaw)<1e-7);
    const count=leg.end.angle===leg.start.angle?1:Math.ceil(leg.length/.75);
    for(let j=0;j<count;j++)paths.push(track(leg,body,j/count,(j+1)/count));
  }
  const stages=buildStages();
  assert.equal(stages.next().value.name,'Core');
  const {value}=stages.next();
  assert.equal(value.name,'Crossovers');
  const outer=scan(value.root,car,paths),inner=scan(geo.root,car,paths);
  t.diagnostic('Actual closed car bounds '+JSON.stringify([shown(body.full.min),shown(body.full.max)]));
  t.diagnostic(outer.checked+' exterior, '+inner.checked+' interior nearby triangles');
  const hits=[...outer.hits,...inner.hits];
  assert.equal(hits.length,0,hits.map(hit=>JSON.stringify(hit)).join('\n'));
});
