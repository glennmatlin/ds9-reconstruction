import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {buildAsrv} from '../src/asrv.js';
import {finishes} from '../src/interior-finishes.js';
import {resolve} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const {mesh,edges}=buildAsrv(finishes());
mesh.updateWorldMatrix(true,true);
const ray=new Raycaster();
const V=(...p)=>new Vector3(...p);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function hits(origin,direction,far=1){
  ray.set(origin,direction);ray.far=far;
  return ray.intersectObject(mesh);
}

test('ASRV hull is a clipped three-metre cube with four fitted acceleration seats',t=>{
  const bounds=new Box3().setFromObject(mesh,true);
  for(const [a,b] of [[bounds.min,V(-1.5,-.57,-1.5)],[bounds.max,V(1.5,2.43,1.5)]]){
    assert.ok(a.distanceTo(b)<1e-6,'Incorrect outside extent '+a.toArray());
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    assert.deepEqual(hits(V(sx*1.44,2.57,sz*1.44),V(0,-1,0),3.3),[]);
    const seat=hits(V(sx*.855,.749,sz*.855),V(0,-1,0),.5)[0];
    assert.equal(seat?.object.material.name,'ASRV slate-blue upholstery');
  }
  const triangles=mesh.children.reduce((sum,part)=>sum+part.geometry.index.count/3,0);
  assert.ok(mesh.children.length<=10&&triangles<4000);
  t.diagnostic(mesh.children.length+' draw calls and '+triangles+' triangles in a shared cabin');
});

test('open boarding hatch has the full standing aisle and a level floor at the sill',()=>{
  const probe=indexStructure(mesh),identity=new Matrix4();
  assert.deepEqual(probe(identity,clearanceBox(-.24,1.78,.009,2.05,-.24,.24)),[]);
  assert.deepEqual(probe(identity,clearanceBox(1.342,1.57,.009,2.101,-.531,.531)),[]);
  for(const x of [1.499,1.33,.90,.40,0])for(const z of [-.24,0,.24]){
    const deck=hits(V(x,.046,z),V(0,-1,0),.094)[0];
    assert.ok(deck&&Math.abs(deck.point.y)<.00001);
  }
  const walls=edges.map(([x1,z1,x2,z2,r])=>({x1,z1,x2,z2,r}));
  const entry=[1.78,0],center=resolve(entry,[-1.78,0],walls);
  assert.ok(distance(center,[0,0])<1e-8);
  assert.ok(distance(resolve(center,[1.78,0],walls),entry)<1e-8);
  for(const x of [-.855,.855])for(const z of [-.855,.855]){
    assert.ok(distance(resolve(center,[x,z],walls),[x,z])>.25);
  }
});

test('the three remaining docking faces are physically closed and block movement',()=>{
  const walls=edges.map(([x1,z1,x2,z2,r])=>({x1,z1,x2,z2,r}));
  for(const [x,z] of [[0,-1],[-1,0],[0,1]]){
    assert.ok(hits(V(x*1.72,1.4,z*1.72),V(-x,0,-z),.50).length);
    assert.ok(hits(V(x*1.20,1.4,z*1.20),V(x,0,z),.40).length);
    assert.ok(distance(resolve([0,0],[x*1.8,z*1.8],walls),[0,0])<1.17);
  }
});
