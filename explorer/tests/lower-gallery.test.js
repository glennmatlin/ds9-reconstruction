import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Vector3} from 'three';
import {deckGrid} from '../src/deck-grid.js';
import {finishes} from '../src/interior-finishes.js';
import {buildGallery,galleryName,galleryPlan} from '../src/lower-gallery.js';
import {box,group} from '../src/parts.js';
import {arc,locate} from '../src/ring-layout.js';
import {surveyServiceDeck} from './service-survey.js';

const visitor=.24,epsilon=1e-5;
function fixture(n){
  const m=finishes(),level=group('Gallery integration fixture'),walls=[];
  const wall=(x1,z1,x2,z2,r)=>walls.push({x1,z1,x2,z2,r});
  // A straight spine with the two exposed mouth planes of the lower plant.
  box(level,m.deck,0,-.075,0,24,.15,3.60);
  box(level,m.charcoal,0,3.62,0,24,.14,3.74);
  for(const z of [-1.8,1.8]){
    box(level,m.wall,0,1.775,z,24,3.55,.14);
    wall(-12,z,12,z,.118);
  }
  const gallery=buildGallery(level,m,wall,n);
  level.updateMatrixWorld(true);
  return {level,gallery,walls};
}

function shellSizes(geometry){
  const {attributes:{position},index}=geometry;
  const roots=Uint32Array.from({length:position.count},(_,i)=>i);
  const find=i=>{
    while(roots[i]!==i){
      roots[i]=roots[roots[i]];
      i=roots[i];
    }
    return i;
  };
  for(let j=0;j<index.count;j+=3){
    const a=find(index.getX(j));
    roots[find(index.getX(j+1))]=a;
    roots[find(index.getX(j+2))]=a;
  }
  const boxes=new Map(),vertex=new Vector3();
  for(let i=0;i<position.count;i++){
    const id=find(i);
    if(!boxes.has(id))boxes.set(id,new Box3());
    boxes.get(id).expandByPoint(vertex.fromBufferAttribute(position,i));
  }
  const size=new Vector3();
  return [...boxes.values()].map(b=>b.getSize(size).toArray().map(n=>+n.toFixed(2)));
}

test('the air galleries fit four large and four small gas vessels in each numbered room',()=>{
  const {gallery}=fixture(23);
  const rooms=galleryPlan(23).rooms;
  assert.deepEqual(rooms.map(s=>s.id),Array.from({length:12},(_,i)=>'Air reserve '+(i+7)));
  let total=0;
  for(const {id} of rooms){
    const room=gallery.getObjectByName(id);
    const shell=room.children.find(o=>o.material.name==='Polysteel vessel shell');
    assert.ok(shell,id);
    const sizes=shellSizes(shell.geometry);
    assert.equal(sizes.length,8,id);
    assert.equal(sizes.filter(([x,y,z])=>x===1.2&&y===1.2&&z===3.6).length,4,id);
    assert.equal(sizes.filter(([x,y,z])=>x===3.1&&y===3.1&&z===6.8).length,4,id);
    total+=sizes.length;
  }
  assert.equal(total,96);
});

for(const n of [23,26])test('Level '+n+' fits a connected ring, two spine passages and twelve rooms',t=>{
  const {level,gallery,walls}=fixture(n);
  const {name,radius,rooms}=galleryPlan(n);
  assert.equal(gallery.parent,level);
  assert.equal(radius,34.5);
  assert.equal(rooms.length,12);
  if(n===26){
    assert.equal(rooms.filter(r=>r.kind==='pump').length,6);
    assert.equal(rooms.filter(r=>r.kind==='diagnostics').length,3);
    assert.equal(rooms.filter(r=>r.kind==='sorting').length,3);
  }

  const grid=deckGrid(walls,[0,0],visitor);
  assert.equal(grid.leak,false);
  const free=(p,label)=>assert.equal(grid.cells[grid.index(p)],2,label+' at '+p.map(v=>v.toFixed(3)).join(', '));
  for(let t=0;t<360;t+=.25)free(arc(t,radius),'Ring');
  for(const z of [-1.1,0,1.1])for(let i=-345;i<=345;i++)free([i/10,z],'Straight spine');
  assert.equal(galleryName(n,[0,0]),null);
  assert.equal(galleryName(n,[12,0]),null);
  assert.equal(galleryName(n,[13,0]),name);
  assert.equal(galleryName(n,arc(90,radius)),name);
  assert.equal(galleryName(n,[18,8]),null);
  assert.equal(galleryName(n,[57,0]),null);
  for(const {id,theta,pose,path,views} of rooms){
    const center=arc(theta,radius);
    const door=locate(pose,0,0);
    const walk=[center,...path.map(p=>locate(pose,...p)),door,center];
    for(const [i,a] of walk.slice(0,-1).entries()){
      const b=walk[i+1],count=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.075));
      for(let j=0;j<=count;j++)free(a.map((x,k)=>x+(b[k]-x)*j/count),id);
    }
    for(const {point} of views){
      const at=locate(pose,...point);
      free(at,id);
      assert.equal(galleryName(n,at),id);
    }
  }

  const point=new Vector3();
  let minY=Infinity,maxY=-Infinity,maxR=0;
  gallery.traverse(node=>{
    if(!node.isMesh)return;
    if(n===26)assert.notEqual(node.material.name,'Polysteel vessel shell');
    const {position}=node.geometry.attributes;
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld);
      minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
      maxR=Math.max(maxR,Math.hypot(point.x,point.z));
    }
  });
  assert.ok(minY>=-.155-epsilon,minY);
  assert.ok(maxY<=3.97+epsilon,maxY);
  assert.ok(maxR<=55.85+epsilon,maxR);

  const {checked,missingBed,missingRoof,low,vertical,examples}=surveyServiceDeck(grid,0,3.98,level,group('No exterior fixture'));
  assert.ok(checked>140000);
  assert.equal(missingBed+missingRoof+low+vertical.length,0,JSON.stringify({missingBed,missingRoof,low,vertical,examples}));
  t.diagnostic(checked+' reachable 10 cm cells, mesh envelope Y '+minY.toFixed(3)+' to '+maxY.toFixed(3)+', R '+maxR.toFixed(3)+' m');
});
