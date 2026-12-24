import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {buildOperationsShoulderPreview,shoulder} from '../src/operations-shoulder.js';
import {materials} from '../src/station.js';
import profile from '../src/operations-shoulder-profile.json' with {type:'json'};

const rad=(r,a,y)=>new Vector3(r*Math.cos(a),y,r*Math.sin(a));

test('preview slats retain every native span, crest and bronze coating',t=>{
  const paint=materials(),preview=new Group();
  buildOperationsShoulderPreview(preview,paint);
  const actual=preview.children.filter(part=>part.name==='Shoulder cross slat');
  const pitch=2*Math.PI/shoulder.panels;
  const expected=[];
  for(let i=0;i<shoulder.panels;i+=shoulder.grillePeriod)
    for(const course of profile.grilleSections)
      for(const spec of course.slats)expected.push({angle:shoulder.first+i*pitch,spec});
  assert.equal(actual.length,174);
  assert.equal(actual.length,expected.length);
  const point=new Vector3();
  let maximum=0;
  for(const [index,part] of actual.entries()){
    assert.equal(part.material,paint.bronze);
    const {angle,spec}=expected[index],center=rad(spec.radius,angle,spec.height);
    const across=rad(1,angle-Math.PI/2,0),normal=rad(spec.slope,angle,1).normalize();
    const along=normal.clone().cross(across);
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z1=-Infinity;
    const vertices=part.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).sub(center);
      const x=point.dot(across),y=point.dot(along),z=point.dot(normal);
      x0=Math.min(x0,x);x1=Math.max(x1,x);
      y0=Math.min(y0,y);y1=Math.max(y1,y);
      z1=Math.max(z1,z);
    }
    maximum=Math.max(maximum,Math.abs(x1-x0-spec.width),Math.abs(y1-y0-spec.length),
      Math.abs(z1-spec.base-spec.depth));
  }
  assert.ok(maximum<.00004,'Slat span or crest deviation '+maximum);
  t.diagnostic('174 exact spans and crests, maximum '+maximum.toFixed(6)+' m');
});

test('only the hidden backs and bounded intermediate chords are omitted from wall runs',t=>{
  const paint=materials(),preview=new Group();
  buildOperationsShoulderPreview(preview,paint);
  const parts=preview.children.filter(part=>part.name.startsWith('Pressure wall '));
  const runs=[...profile.wallLouverRuns,...profile.wallSeamRuns];
  assert.equal(parts.length,runs.length);
  const vertex=new Vector3();
  let maximum=0,retained=0,removed=0;
  for(const [index,part] of parts.entries()){
    const {rings,material}=runs[index];
    assert.equal(part.material,paint[material]);
    const vertices=part.geometry.attributes.position;
    const rows=rings.map(row=>Array.from({length:row.length/3},(_,i)=>new Vector3().fromArray(row,3*i)));
    const kept=[];
    for(const [i,row] of rows.entries()){
      const native=row.every(point=>{
        for(let k=0;k<vertices.count;k++){
          vertex.fromBufferAttribute(vertices,k);
          if(vertex.distanceToSquared(point)<.00003**2)return true;
        }
        return false;
      });
      if(native)kept.push(i);
    }
    assert.equal(kept[0],0,'Retain first clipped ring');
    assert.equal(kept.at(-1),rows.length-1,'Retain last clipped ring');
    retained+=kept.length;removed+=rows.length-kept.length;
    for(let j=1;j<kept.length;j++){
      const first=kept[j-1],last=kept[j];
      for(let i=first+1;i<last;i++){
        const fraction=(i-first)/(last-first);
        for(const [column,point] of rows[i].entries()){
          vertex.copy(rows[first][column]).lerp(rows[last][column],fraction);
          maximum=Math.max(maximum,point.distanceTo(vertex));
        }
      }
    }
  }
  assert.ok(maximum<=.09001,'Preview chord deviates '+maximum);
  t.diagnostic(retained+' native wall rings, '+removed+' intermediate rings bounded by '+maximum.toFixed(5)+' m');
});

function chord(mesh,angle){
  const step=2*Math.PI/mesh.geometry.parameters.segments,phi=(Math.PI/2-angle)/step;
  return Math.cos(step/2)/Math.cos((phi-Math.floor(phi)-.5)*step);
}

test('the closed 36-sector preview annulus keeps the exact pressure profile and seated coverage',t=>{
  const paint=materials(),full=buildCore(paint);
  const preview=buildCore(paint,{includeShoulder:false,preview:true});
  preview.updateMatrixWorld(true);
  const floor=preview.getObjectByName('Ops pedestal well floor return');
  const original=full.getObjectByName('Ops pedestal well floor return');
  const pedestal=preview.getObjectByName('Ops pedestal and neck');
  const well=preview.getObjectByName('Upper core pressure shell');
  assert.equal(floor.material,original.material);
  assert.equal(floor.geometry.parameters.segments,36);
  assert.equal(original.geometry.parameters.segments,72);
  assert.deepEqual(floor.geometry.parameters.points,original.geometry.parameters.points);
  const ray=new Raycaster(),down=new Vector3(0,-1,0),base=pedestal.geometry.parameters.points[0];
  let minFoot=Infinity,minWell=Infinity;
  function overlap(mesh,r,h,angle){
    ray.set(rad(r*chord(mesh,angle),angle,64),down);ray.far=8;
    const hits=ray.intersectObject(floor);
    assert.ok(hits.length>=2,'Missing annular seat');
    return Math.min(hits[0].point.y-h,h-hits.at(-1).point.y);
  }
  for(let i=0;i<360;i++){
    const theta=i*Math.PI/180;
    minFoot=Math.min(minFoot,overlap(pedestal,base.x,base.y,theta));
    minWell=Math.min(minWell,overlap(well,32.58,59.18,theta));
  }
  assert.ok(minFoot>.035&&minWell>.08,'Open seat '+[minFoot,minWell]);
  let covered=0;
  for(let i=0;i<72;i++){
    const theta=(i+.37)*Math.PI/36;
    for(let row=0;row<=24;row++){
      const y=59.76+row*.10;
      ray.set(rad(7,theta,y),rad(1,theta,0));ray.far=29;
      const hit=ray.intersectObjects([floor,pedestal,well],false)[0];
      assert.ok(hit,'Missing near-shell surface');
      const r=Math.hypot(hit.point.x,hit.point.z);
      assert.ok(r>25.5&&r<32.65,'Invalid local closure');
      covered++;
    }
  }
  t.diagnostic('720 annular contacts, minimum pedestal '+minFoot.toFixed(5)+' m, well '+minWell.toFixed(5)+' m, '+covered+' local closure rays');
});
