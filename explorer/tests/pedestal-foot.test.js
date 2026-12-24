import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {materials} from '../src/station.js';

const core=buildCore(materials());
core.updateMatrixWorld(true);
const pedestal=core.getObjectByName('Ops pedestal and neck');
const floor=core.getObjectByName('Ops pedestal well floor return');
const well=core.getObjectByName('Upper core pressure shell');
const rad=(r,a,y)=>new Vector3(r*Math.cos(a),y,r*Math.sin(a));
const ray=new Raycaster();

function chord(mesh,angle){
  const step=2*Math.PI/mesh.geometry.parameters.segments;
  const phi=(Math.PI/2-angle)/step;
  return Math.cos(step/2)/Math.cos((phi-Math.floor(phi)-.5)*step);
}

function overlap(mesh,r,height,angle){
  const actual=r*chord(mesh,angle);
  ray.set(rad(actual,angle,64),new Vector3(0,-1,0));
  ray.far=8;
  const hits=ray.intersectObject(floor);
  assert.ok(hits.length>=2,'Missing annulus at '+[angle,actual,height]);
  return Math.min(hits[0].point.y-height,height-hits.at(-1).point.y);
}

test('the new 72-sided annulus overlaps both actual pressure lathe edges all around the well',t=>{
  const base=pedestal.geometry.parameters.points[0];
  assert.ok(Math.abs(base.x-27.0312)<.001&&Math.abs(base.y-61.9759)<.001);
  assert.equal(floor.geometry.parameters.segments,72);
  let foot=Infinity,ledge=Infinity;
  for(let i=0;i<360;i++){
    const theta=i*Math.PI/180;
    foot=Math.min(foot,overlap(pedestal,base.x,base.y,theta));
    ledge=Math.min(ledge,overlap(well,32.58,59.18,theta));
  }
  assert.ok(foot>.035,'Pedestal contact '+foot);
  assert.ok(ledge>.08,'Well overlap '+ledge);
  t.diagnostic('720 vertical ray contacts, pedestal minimum '+foot.toFixed(5)+' m, well minimum '+ledge.toFixed(5)+' m');
});

test('the physical enclosure has an uninterrupted local radial surface through the raised foot', t=>{
  let minimum=Infinity,maximum=0,checked=0;
  for(let i=0;i<72;i++){
    const theta=(i+.37)*Math.PI/36;
    for(let row=0;row<=24;row++){
      const y=59.76+row*.10;
      ray.set(rad(7,theta,y),rad(1,theta,0));
      ray.far=29;
      const hit=ray.intersectObjects([floor,pedestal,well],false)[0];
      assert.ok(hit,'Open pressure envelope near '+[theta,y]);
      const r=Math.hypot(hit.point.x,hit.point.z);
      assert.ok(r>25.5&&r<32.65,'No local closure at '+[theta,y,r]);
      minimum=Math.min(minimum,r);
      maximum=Math.max(maximum,r);
      checked++;
    }
  }
  // Previous continuity test's exact lift position. The new floor is far outboard.
  const point=new Vector3(-3.728487733127153,60.001756747220014,6.012396448829769);
  const direction=point.clone().setY(0).normalize();
  ray.set(point,direction);ray.far=29;
  const hit=ray.intersectObjects([floor,pedestal,well],false)[0];
  assert.ok(hit&&hit.object===floor&&hit.distance>20);
  t.diagnostic(checked+' near-shell rays, radial range '+minimum.toFixed(3)+'-'+maximum.toFixed(3)+' m. The lift at y=60 has '+hit.distance.toFixed(3)+' m to annulus');
});

test('Level 4 retains the clearance and the upper transfer ring dimensions',t=>{
  const points=pedestal.geometry.parameters.points;
  const unchanged=[[25.28,79.72],[24.29,80.33],[23.56,80.49],[11.42,80.49],
    [10.92,81.06],[10.92,84.5],[10.38,85.05],[10.38,86.95],
    [12.17,87.48],[15.34,88.49],[15.34,92.82],[16,94]];
  assert.deepEqual(points.slice(5).map(p=>p.toArray()),unchanged);
  let minimum=Infinity;
  for(let i=0;i<36;i++){
    const theta=i*Math.PI/18;
    for(const height of [76,77,78,79.43]){
      ray.set(rad(40,theta,height),rad(-1,theta,0));
      ray.far=20;
      const hit=ray.intersectObject(pedestal)[0];
      assert.ok(hit,'Missing outer skirt '+[theta,height]);
      minimum=Math.min(minimum,Math.hypot(hit.point.x,hit.point.z)-23.84);
    }
  }
  assert.ok(minimum>.75,'Level 4 margin '+minimum);
  t.diagnostic('144 outer radial samples, minimum '+minimum.toFixed(4)+' m beyond 23.84 m room bound');
});

test('annular return is a closed outward-facing physical shell',t=>{
  const {index,attributes:{position}}=floor.geometry;
  const key=i=>[position.getX(i),position.getY(i),position.getZ(i)].map(x=>Math.round(x*100000)).join(',');
  const edges=new Set(),a=new Vector3(),b=new Vector3(),c=new Vector3(),normal=new Vector3();
  let volume=0;
  for(let i=0;i<index.count;i+=3){
    const corners=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    for(let j=0;j<3;j++){
      const first=key(corners[j]),second=key(corners[(j+1)%3]);
      const edge=first+'/'+second,back=second+'/'+first;
      assert.ok(first!==second&&!edges.has(edge),'Degenerate or repeated face edge');
      if(!edges.delete(back))edges.add(edge);
    }
    a.fromBufferAttribute(position,corners[0]);
    b.fromBufferAttribute(position,corners[1]);
    c.fromBufferAttribute(position,corners[2]);
    volume+=a.dot(normal.crossVectors(b,c))/6;
  }
  assert.equal(edges.size,0,'Open floor ring');
  assert.ok(Math.abs(volume-590.5005)<.02,'Unexpected or inward floor volume '+volume);
  t.diagnostic('closed annulus volume '+volume.toFixed(4)+' m³');
});
