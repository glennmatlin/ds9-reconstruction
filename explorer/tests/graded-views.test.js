import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {assembledStation} from '../src/assembled-station.js';
import {station} from '../src/station.js';
import {placeDecks} from '../src/place-decks.js';
import {walker,stops} from '../src/walk.js';

// Trace both vertical directions at every standing or crawling stop.
// Bin the small set of probes rather than indexing millions of faces.
function pointChecks(model,visits){
  const grid=new Map(),cell=u=>Math.floor(u/8);
  for(const p of visits){
    const key=cell(p.x)+cell(p.z)*4096;
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push(p);
  }
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),box=new Box3();
  function nearAny({min,max}){
    for(let z=cell(min.z);z<=cell(max.z);z++)for(let x=cell(min.x);x<=cell(max.x);x++){
      const sites=grid.get(x+4096*z);
      if(sites?.some(t=>t.y>=min.y-3&&t.y<=max.y+3))return true;
    }
    return false;
  }
  function triangle(o){
    const u=b.x-a.x,v=b.z-a.z,h=c.x-a.x,k=c.z-a.z,D=u*k-h*v;
    if(Math.abs(D)<1e-10)return;
    const minX=cell(Math.min(a.x,b.x,c.x)),minZ=cell(Math.min(a.z,b.z,c.z));
    const maxX=cell(Math.max(a.x,b.x,c.x)),maxZ=cell(Math.max(a.z,b.z,c.z));
    for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
      const sites=grid.get(x+4096*z);
      if(!sites)continue;
      for(const t of sites){
        const sx=t.x-a.x,sz=t.z-a.z;
        const r=(k*sx-h*sz)/D,s=(u*sz-v*sx)/D;
        if(r< -1e-6||s< -1e-6||r+s>1.000001)continue;
        const d=a.y+r*(b.y-a.y)+s*(c.y-a.y)-t.y;
        if(d<=0&&-d<t.down){t.down=-d;t.floor=o.name||o.parent.name;}
        if(d>0&&d<t.up){t.up=d;t.ceiling=o.name||o.parent.name;}
      }
    }
  }
  model.updateMatrixWorld(true);
  model.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry.attributes.position)return;
    const g=o.geometry,{position:p}=g.attributes,idx=g.index?.array;
    if(!g.boundingBox)g.computeBoundingBox();
    if(!nearAny(box.copy(g.boundingBox).applyMatrix4(o.matrixWorld)))return;
    const id=i=>idx?idx[i]:i;
    for(let i=0;i<(idx?idx.length:p.count);i+=3){
      a.fromBufferAttribute(p,id(i)).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(p,id(i+1)).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(p,id(i+2)).applyMatrix4(o.matrixWorld);
      triangle(o);
    }
  });
  return visits;
}

function survey(rooms,model){
  model.add(rooms.root);
  model.updateMatrixWorld(true);
  const v=walker(rooms,model);
  v.resize(1600,1000);
  const places=stops.map(({name},i)=>{
    v.jump(i);
    const {x,y,z}=v.camera.position;
    return {i:i+1,name,x,y,z,up:3,down:3};
  });
  v.jump(0);
  return pointChecks(model,places);
}

test('All occupied views keep their support, overhead clearance and position in plan',()=>{
  const rooms=interior(),old=survey(rooms,station());
  const actual=survey(placeDecks(rooms),assembledStation());
  assert.equal(actual.length,689);
  const count={core:0,habitat:0,docking:0,arm:0};
  const chainage=new Map([[78,372],[254,303],[493,303],[494,303],[499,333]]);
  for(const [i,p] of actual.entries()){
    const q=old[i],name=p.i+' '+p.name;
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.0001,name+' shifted in plan');
    assert.ok(Math.abs(p.down-q.down)<.003,name+' lost footing at '+p.floor);
    assert.ok(Math.abs(p.up-q.up)<.005,name+' changed overhead at '+p.ceiling);
    assert.ok(p.down>.42&&p.down<1.75&&p.up>.15,name+' no longer habitable');
    const r=Math.hypot(p.x,p.z);
    const arm=chainage.get(p.i);
    const region=arm?'arm':r<150?'core':r<293?'habitat':'docking';
    const change=arm?35*(544-arm)/251:region==='core'?20.5:region==='habitat'?35:0;
    assert.ok(Math.abs((p.y-q.y)-change)<.0002,name+' has the wrong elevation');
    count[region]++;
  }
  assert.deepEqual(count,{core:354,habitat:125,docking:205,arm:5});
});
