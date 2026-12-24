import test from 'node:test';
import assert from 'node:assert/strict';
import {deckGrid} from '../src/deck-grid.js';

const wall=(x1,z1,x2,z2,r=.13)=>({x1,z1,x2,z2,r});
const rectangle=(a,b,c,d)=>[
  wall(a,b,c,b),wall(c,b,c,d),wall(c,d,a,d),wall(a,d,a,b),
];

function dense(walls,start){
  const half=80, width=2*half+1;
  const cells=new Uint8Array(width*width);
  const index=([x,z])=>(Math.round(z*10)+half)*width+Math.round(x*10)+half;
  const point=i=>[(i%width-half)/10,(Math.floor(i/width)-half)/10];
  for(let i=0;i<cells.length;i++){
    const [x,z]=point(i);
    for(const {x1,z1,x2,z2,r} of walls){
      const dx=x2-x1,dz=z2-z1,d2=dx*dx+dz*dz;
      const f=d2?Math.max(0,Math.min(1,((x-x1)*dx+(z-z1)*dz)/d2)):0;
      if(((x-x1)-f*dx)**2+((z-z1)-f*dz)**2<(r+.24)**2){cells[i]=1;break;}
    }
  }
  const pending=[index(start)];cells[pending[0]]=2;
  for(let i=0;i<pending.length;i++)for(const n of [pending[i]-1,pending[i]+1,pending[i]-width,pending[i]+width]){
    if(cells[n]===0){cells[n]=2;pending.push(n);}
  }
  return {cells,point,pending};
}

test('capsule walls and four-way reachability match a dense reference',()=>{
  const walls=[...rectangle(-6,-5,6,5),wall(0,-5,0,3.04,.19),wall(2.24,-4.23,5.47,4.63,.113),
    wall(-2.45,-2.55,-2.45,-2.55,.34),wall(-3.05,1.55,-5.67,3.26,.14)];
  const start=[-2,0], ref=dense(walls,start), grid=deckGrid(walls,start);
  assert.equal(grid.leak,false);
  assert.equal(grid.pending.length,ref.pending.length);
  for(let i=0;i<ref.cells.length;i++){
    const p=ref.point(i), q=grid.index(p);
    assert.equal(grid.cells[q],ref.cells[i],p.join(', '));
    assert.deepEqual(grid.position(q),p);
  }
  assert.deepEqual(new Set([...grid.pending].map(i=>grid.position(i).join(','))),
    new Set(ref.pending.map(i=>ref.point(i).join(','))));
  let count=0;
  for(const [z,lo,hi] of grid.spans()){
    count+=hi-lo+1;
    for(const x of [lo,hi])assert.equal(grid.cells[grid.index([x/10,z/10])],2);
  }
  assert.equal(count,grid.pending.length);
});

test('1.4 km divided deck keeps over three million centers in hundreds of spans',()=>{
  const walls=[...rectangle(-700,-26,700,26),wall(0,-26,0,26)];
  const east=deckGrid(walls), west=deckGrid(walls,[-104,0]);
  assert.equal(east.leak,false);
  assert.equal(west.leak,false);
  assert.ok(east.pending.length>3_500_000);
  assert.equal(east.pending.length,west.pending.length);
  assert.ok([...east.spans()].length<530);
  assert.equal(east.cells[east.index([699.5,0])],2);
  assert.equal(east.cells[east.index([-699.5,0])],0);
  assert.equal(west.cells[west.index([-699.5,0])],2);
  assert.equal(west.cells[west.index([699.5,0])],0);
  assert.equal(east.cells[east.index([0,0])],1);
  assert.equal(east.cells.length,14701**2);
  assert.deepEqual(east.position(east.index([735,-735])),[735,-735]);
  assert.equal(east.index([735.1,-735]),-1);
  assert.equal(east.cells[-1],undefined);
});

test('two annuli and six spoke openings flood as one enclosed deck',()=>{
  const walls=[], halfWidth=2.4, step=Math.PI/3;
  const point=(a,r)=>[r*Math.cos(a),r*Math.sin(a)];
  function arc(r,from,to){
    const count=Math.ceil((to-from)*r/1.9);
    let previous=point(from,r);
    for(let i=1;i<=count;i++){
      const p=point(from+(to-from)*i/count,r);
      walls.push(wall(...previous,...p));previous=p;
    }
  }
  for(const r of [267.5,652.5])arc(r,0,6*step);
  for(const r of [272.5,647.5]){
    const opening=Math.asin(halfWidth/r);
    for(let i=0;i<6;i++)arc(r,i*step+opening,(i+1)*step-opening);
  }
  for(let i=0;i<6;i++)for(const sign of [-1,1]){
    const ends=[272.5,647.5].map(r=>point(i*step+sign*Math.asin(halfWidth/r),r));
    walls.push(wall(...ends[0],...ends[1]));
  }
  const grid=deckGrid(walls,[270,0]);
  assert.equal(grid.leak,false);
  assert.ok(grid.pending.length>3_300_000);
  assert.ok([...grid.spans()].length<55_000);
  for(let i=0;i<6;i++){
    for(const r of [270,460,650])assert.equal(grid.cells[grid.index(point(i*step,r))],2);
    for(const r of [266,654])assert.equal(grid.cells[grid.index(point(i*step,r))],0);
  }
});

test('a leak stops at the first exterior span and a blocked start stays blocked',()=>{
  const walls=[wall(-3,-3,3,-3),wall(-3,-3,-3,3),wall(3,-3,3,3),wall(-3,3,-.5,3),wall(.5,3,3,3)];
  const broken=deckGrid(walls,[0,0]);
  assert.equal(broken.leak,true);
  assert.ok(broken.pending.length<4000);
  assert.equal(broken.cells[broken.index([700,0])],0);
  const noWalls=deckGrid([]);
  assert.equal(noWalls.leak,true);
  assert.equal(noWalls.pending.length,0);
  const blocked=deckGrid(walls,[3,0]);
  assert.equal(blocked.leak,false);
  assert.equal(blocked.pending.length,0);
  assert.equal(blocked.cells[blocked.index([3,0])],1);
  const outside=deckGrid(walls,[736,0]);
  assert.equal(outside.leak,true);
  assert.equal(outside.pending.length,0);
});
