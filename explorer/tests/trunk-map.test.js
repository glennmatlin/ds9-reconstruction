import assert from 'node:assert/strict';
import test from 'node:test';
import {rad} from '../src/parts.js';
import {arc} from '../src/ring-layout.js';
import {ringMap} from '../src/ring-map.js';
import {trunkReturn} from '../src/trunk-map.js';
import {branches,edgeOffset,throat,trunkAxes,trunkEnd,trunkPoint,trunks} from '../src/trunk-plan.js';
import {sideAt,trunkSections} from '../src/trunk-sections.js';

const [lower,upper]=trunks;
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected);
const climb=Math.hypot(30,upper.loopY-upper.y)-30;
function expectRoute(area,point,theta,meters){
  const route=trunkReturn(area.level,point);
  assert.ok(route,'no route from '+point);
  assert.equal(route.hatch.theta,theta);
  assert.equal(route.hatch.level,area.level);
  close(route.meters,meters);
  let prior=point,walked=0;
  for(const leg of route.legs){
    close(distance(leg.from,prior),0);
    assert.ok(leg.meters>=distance(leg.from,leg.to)-1e-7);
    if(leg.arc)close(leg.meters,Math.abs(leg.arc.from-leg.arc.to)*rad*leg.arc.radius);
    walked+=leg.meters;prior=leg.to;
  }
  close(walked,route.meters);
  close(distance(prior,route.hatch.point),0);
  return route;
}

test('both annuli choose the shortest arc to one of the three hatches on the same level',()=>{
  for(const area of trunks)for(const [angle,theta,turn] of [[359,0,1],[1,0,1],[118,120,2],[180,120,60],[317,0,43]]){
    const base=area.r-throat+(area===upper?climb:0);
    const route=expectRoute(area,arc(angle,area.r),theta,base+turn*rad*area.r);
    assert.equal(route.legs[0].kind,'ring');
    assert.equal(route.legs.at(-1).kind,'arm');
  }
  const approach=expectRoute(upper,trunkPoint(240,330,.3),240,.3+(318-throat)+Math.hypot(12,.24));
  assert.equal(approach.legs[0].kind,'approach');
  expectRoute(upper,trunkPoint(240,346),240,(318-throat)+Math.hypot(28,.56));
  expectRoute(upper,trunkPoint(0,throat),0,0);
});

test('feeds, cross-passages and bypasses return along the built network rather than across sealed space',()=>{
  for(const theta of trunkAxes){
    const x=branches[9];
    expectRoute(lower,trunkPoint(theta,x,11.25),theta,x-throat+11.25);
    const point=trunkPoint(theta,x+2.15,-edgeOffset);
    const route=expectRoute(lower,point,theta,x+2.15-throat+edgeOffset);
    assert.ok(route.legs.some(leg=>leg.kind==='cross'));
    assert.ok(route.legs.some(leg=>leg.kind==='edge'));
  }
  for(const t of [30,93.3,120,243.3,356.7]){
    const [theta,turn]=trunkAxes.map(a=>[a,Math.min(Math.abs(a-t),360-Math.abs(a-t))])
      .sort((a,b)=>a[1]-b[1])[0];
    const route=expectRoute(lower,arc(t,trunkEnd-.27),theta,trunkEnd-.27-throat+turn*rad*lower.r);
    assert.equal(route.legs[0].kind,'feed');
    assert.equal(trunkReturn(lower.level,arc(t,trunkEnd+.02)),undefined);
  }
  for(const point of [arc(60,throat),arc(60,422),trunkPoint(0,287,.95),[Infinity,0],[],{},null]){
    assert.equal(trunkReturn(lower.level,point),undefined);
  }
  assert.equal(trunkReturn(upper.level,arc(93.3,650)),undefined);
  assert.equal(trunkReturn(88,[throat,0]),undefined);
});

test('every fitted structural run maps to a hatch from the center and both sides',()=>{
  for(const area of trunks){
    const runs=trunkSections(area);
    assert.ok(runs.length>400);
    for(const {a,b,kind} of runs)for(const side of [-.32,0,.32]){
      const [x,z]=sideAt(a,side),[u,v]=sideAt(b,side);
      for(const t of [.15,.50,.85]){
        const point=[x+(u-x)*t,z+(v-z)*t];
        const route=trunkReturn(area.level,point);
        assert.equal(route?.hatch.level,area.level,kind+' at '+point);
      }
    }
  }
});

test('the M-map locator switches only in the tunnels and labels route distance on both levels',()=>{
  const words=[];
  const ctx={
    save(){},restore(){},scale(){},translate(){},rotate(){},fillRect(){},
    beginPath(){},moveTo(){},lineTo(){},closePath(){},rect(){},clip(){},arc(){},stroke(){},fill(){},
    measureText(s){return {width:s.length*6};},fillText(s){words.push(s);},
  };
  const canvas={dataset:{},getContext:()=>ctx},grid={spans:()=>[]};
  for(const area of trunks){
    const draw=ringMap([],grid,undefined,undefined,area.level);
    const point=arc(116,area.r);
    const route=trunkReturn(area.level,point);
    draw(canvas,{point,heading:.24});
    assert.ok(words.includes('Service circuit · Habitat Level '+area.number));
    assert.ok(words.some(s=>s.includes('hatch 120°')&&s.includes(Math.round(route.meters)+' m')));
    assert.ok(words.includes('5 m'));
    assert.equal(canvas.dataset.pixelsPerMeter,'19.2');
    words.length=0;
    draw(canvas,{point:arc(12.28),heading:.24});
    assert.ok(words.some(s=>s.startsWith('Habitat '+area.number)));
    assert.ok(!words.some(s=>s.includes('Return via hatch')));
    words.length=0;
  }
});
