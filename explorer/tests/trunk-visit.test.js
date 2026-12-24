import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {floorGrid} from '../src/map.js';
import {trunkStarts} from '../src/trunk-visit.js';
import {trunks,trunkAxes,trunkDepth,trunkDatum,throat,edgeOffset,branches,trunkEnd} from '../src/trunk-plan.js';
import {trunkReturn} from '../src/trunk-map.js';
import {runLength,sideAt,trunkSections} from '../src/trunk-sections.js';
import {crawlHeight,walkRate} from '../src/crawl.js';
import {opsAccessLength} from '../src/ops-access-plan.js';
import {bypassLength} from '../src/column-bypass-plan.js';
import {arc,radius} from '../src/ring-layout.js';

const [lower,upper]=trunks;
const geo=interior(),w=walker(geo);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);

test('the measured tunnel centerlines round to the manual total, counting each junction once per crossing',t=>{
  assert.equal(trunkAxes.length,3);
  assert.equal(branches.length,22);
  assert.equal(lower.feeds.length,132);
  assert.equal(new Set(lower.feeds.map(s=>s.theta)).size,132);
  assert.equal(upper.feeds.length,0);
  const widths=trunkAxes.length*(2*(branches.at(-1)-branches[0])+branches.length*2*edgeOffset);
  const feeding=lower.feeds.length*(trunkEnd-lower.r);
  const design=trunks.reduce((sum,a)=>sum+2*Math.PI*a.r+
    trunkAxes.length*(a.r-throat+Math.hypot(30,a.loopY-a.y)-30),widths+feeding);
  let fitted=0;
  for(const area of trunks)for(const run of trunkSections(area)){
    const d=Math.hypot(runLength(run),run.b.y-run.a.y);
    fitted+=d;
    // A T or four-way junction in the mesh is one square. Measure
    // through the perpendicular bays up to its axis on each open side.
    if(run.kind==='junction')fitted+=(2-run.sides.length-Number(run.start)-Number(run.end))*d/2;
  }
  near(fitted,design,.12);
  const total=fitted+opsAccessLength+bypassLength;
  assert.equal((total/1000).toFixed(1),'18.1');
  t.diagnostic(total.toFixed(2)+' m over four modeled systems');
});

test('every tunnel connects to the residential grid, with closed ends at service panels',t=>{
  for(const area of trunks){
    const plan=floorGrid(area.level,geo.walls[area.level]);
    assert.equal(plan.leak,false);
    let count=0;
    for(const run of trunkSections(area)){
      const length=runLength(run),n=Math.ceil(length/.20);
      if(run.end)assert.equal(plan.cells[plan.index(run.b.center)],1);
      if(run.start)assert.equal(plan.cells[plan.index(run.a.center)],1);
      for(let i=0;i<=n;i++){
        if(run.start&&i/n*length<.38||run.end&&(1-i/n)*length<.38)continue;
        for(const side of [0,-.23,.23]){
          const a=sideAt(run.a,side),b=sideAt(run.b,side);
          const point=a.map((v,k)=>v+(b[k]-v)*i/n);
          const d=trunkDepth(area,point);
          assert.ok(plan.cells[plan.index(point)]===2,run.kind+' blocked at '+point);
          assert.ok(d>=-.001,run.kind+' missed at '+point);
          near(crawlHeight(area.level,point),1.22);
          near(trunkDatum(area,Math.hypot(...point)),run.a.y+(run.b.y-run.a.y)*i/n);
          count++;
        }
      }
    }
    assert.ok(count>75000);
    t.diagnostic('Level '+area.number+' · '+count+' positions');
  }
  for(const area of trunks)for(const p of [[300,13],[314,16],[319,32],[621,10],[0,661]]){
    assert.equal(trunkDepth(area,p),-Infinity);
    near(crawlHeight(area.level,p),2.05);
  }
});

function follow(route,dt){
  const before=w.camera.position.clone();
  const tour=guidedWalk(w,route),level=w.floor;
  if(route==='egress')near(before.distanceTo(w.camera.position),0);
  let last=w.point,eye=w.camera.position.y,meters=0,seconds=0;
  const places=new Set();
  for(;seconds<830&&!tour.done&&!tour.error;seconds+=dt){
    tour.tick(dt);
    assert.equal(w.floor,level);
    const d=dist(last,w.point);
    assert.ok(d<=dt*walkRate(w.floor,last,true)+.001);
    assert.ok(Math.abs(w.camera.position.y-eye)<dt*2.68);
    const dIn=trunkDepth(level===lower.level?lower:upper,w.point);
    if(dIn>=-.32){near(w.eyeHeight,.94);near(w.bodyHeight,1.22);}
    else near(w.bodyHeight,1.22+.83*(w.eyeHeight-.94)/.70);
    meters+=d;last=w.point;eye=w.camera.position.y;places.add(w.place);
  }
  assert.equal(tour.error,'');
  assert.ok(tour.done);
  near(w.eyeHeight,1.64);
  assert.match(w.place,/Habitat Level/);
  return {meters,places};
}

test('the lower walking circuit passes the real crossways and returns through the original hatch',()=>{
  for(const dt of [1/60,.075]){
    w.jump(0);
    const {meters,places}=follow('trunk',dt);
    near(meters,143.6,.10);
    assert.ok(places.has('Stores 000° A01 · Underfloor')&&places.has('Stores 000° A02 · Underfloor'));
    assert.ok(places.has('Stores bypass'));
    near(dist(w.point,arc(0,radius)),0,.015);
  }
});

test('all low starting views can guide the visitor back in place, including ramps and long outer arcs',t=>{
  let distance=0,walks=0;
  for(const [i,s] of trunkStarts.entries()){
    w.jump(stops.indexOf(s));
    const route=trunkReturn(w.floor,w.point);
    if(i===0||i===7){
      assert.equal(route,undefined);
      near(w.eyeHeight,1.64);continue;
    }
    assert.ok(route);
    near(w.eyeHeight,.94);
    const {meters}=follow('egress',.075);
    near(meters,route.meters+throat-radius,.16);
    near(dist(w.point,arc(route.hatch.theta,radius)),0,.015);
    distance+=meters;walks++;
  }
  assert.equal(walks,9);
  t.diagnostic('Followed '+distance.toFixed(2)+' m without moving the visitor to a preset');
});
