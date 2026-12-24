import assert from 'node:assert/strict';
import test from 'node:test';
import {V,point,collisions,edgeGap} from './ore-clearance.js';
import {oreManifolds} from '../src/ore-manifold.js';
import {oreLines,oreRadius,oreRim} from '../src/ore-line-plan.js';
import {bladeLines} from '../src/blade-guides.js';
import {lines as passengerLines} from '../src/pylon-layout.js';
import {buildOreLines} from '../src/ore-lines.js';
import {group} from '../src/parts.js';
import {deck} from '../src/ring-layout.js';
import {interior} from '../src/interior.js';
import {materials,station} from '../src/station.js';

function fail(hits){
  assert.equal(hits.length,0,hits.slice(0,65).map(h=>JSON.stringify(h)).join('\n'));
}

test('paired routes connect the six physical conveyor pairs to the twelve separator sockets',()=>{
  assert.equal(oreLines.length,12);
  assert.equal(new Set(oreLines.map(l=>l.site.id)).size,6);
  for(const l of oreLines){
    assert.ok(l.length>590&&l.length<710,l.id+' measured '+l.length+' m');
    assert.ok(Math.abs(l.mouth[1]-l.tip.world.y-deck-1.10)<1e-8,l.id+' conveyor height');
    assert.ok(Math.abs(l.cast[1]-deck-8.02)<1e-8,l.id+' separator feed height');
    assert.ok(Math.abs(l.mouth[2]-l.q*3.953)<1e-8,l.id+' conveyor flank');
    assert.ok(Math.abs(l.cast[2]+26.34*l.tip.sign)<1e-8,l.id+' root feed side');
    assert.ok(l.points.flat().every(Number.isFinite));
  }
  assert.ok(oreRadius<oreRim&&oreRim<.65);
});

test('the built conduits are one compact, finite assembly in the transfer-deck frame',()=>{
  const parent=group('Transfer deck');
  parent.position.y=deck;
  const m=materials();
  const model=buildOreLines({root:parent},{metal:m.hull,bronze:m.bronze,charcoal:m.seam});
  assert.equal(model.parent,parent);
  let tris=0,draws=0;
  model.traverse(o=>{
    if(!o.isMesh)return;
    draws++;
    tris+=o.geometry.index.count/3;
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite));
  });
  assert.ok(draws<=3&&tris<36000,'draws='+draws+' triangles='+tris);
});

test('the fitted ore ducts clear the installed pressure skin and interior equipment',()=>{
  const root=station(),geo=interior();
  const complete=[...oreLines,...oreManifolds];
  const hits=[...collisions(root,complete),...collisions(geo.root,complete)];
  fail(hits);
});

test('every ore jacket is well clear of the working and historic lift guides',t=>{
  const asCenter=p=>V(p.x,p.y+deck+1.25,p.z);
  let minimum=Infinity;
  for(const duct of oreLines){
    const lifts=bladeLines.filter(l=>l.tip===duct.tip);
    const line=passengerLines.find(l=>l.number===duct.tip.number);
    const historic=line.route(0,duct.tip.index,true).legs.at(-1);
    const paths=[...lifts.map(l=>l.path.map(asCenter)),
      Array.from({length:1201},(_,i)=>asCenter(historic.sample(i/1200)))];
    const tube=duct.points.map(point);
    // Even the broadest rotating cabin fits within 3 m of its center.
    // Keep a margin for sampling the historic spline between poses.
    const safe=8.5,safeSquared=safe*safe;
    for(const trace of paths)for(let i=1;i<trace.length;i++){
      const a=trace[i-1],b=trace[i];
      const lo=Math.min(a.y,b.y)-12,hi=Math.max(a.y,b.y)+12;
      for(let j=1;j<tube.length;j++){
        const p=tube[j-1],q=tube[j];
        if(Math.min(p.y,q.y)>hi||Math.max(p.y,q.y)<lo)continue;
        const gap=edgeGap(a,b,p,q);
        assert.ok(gap>safeSquared,duct.id+' follows a lift within '+safe+' m');
        minimum=Math.min(minimum,gap);
      }
    }
  }
  t.diagnostic('Minimum sampled lift-guide separation '+Math.sqrt(minimum).toFixed(2)+' m');
});
