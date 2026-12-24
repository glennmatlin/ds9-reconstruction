import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {buildBridges} from '../src/bridges.js';
import {keelBays} from '../src/crossover-keel.js';
import {materials,station} from '../src/station.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const near=(a,b,d=.006)=>assert.ok(Math.abs(a-b)<d,a+' != '+b);
const trayFloor=-17.54;

test('the three new ventral fields return to the cap before the measured flange roots',()=>{
  const raw=buildBridges(materials());
  for(let i=1;i<=3;i++){
    const arm=raw.getObjectByName('Crossover '+i);
    const bed=arm.getObjectByName('Crossover ventral center structure');
    assert.equal(bed.children.filter(o=>o.name==='Recessed crossover service tray').length,4);
    assert.equal(bed.children.filter(o=>o.name==='Rolled ventral stringer course').length,12);
    const local=new Box3();
    bed.traverse(mesh=>{
      if(!mesh.isMesh)return;
      assert.ok(mesh.material.emissiveIntensity===0||mesh.material.emissive?.getHex()===0);
      const p=mesh.geometry.attributes.position;
      for(let j=0;j<p.count;j++)local.expandByPoint(V().fromBufferAttribute(p,j));
    });
    near(local.min.x,296);
    near(local.max.x,486);
    near(local.max.y,-16.68);
    near(local.min.y,-19.01);
  }
});

test('outside rays see open tray recesses, backing, cross ribs and continuous lower stringers',t=>{
  const root=station(),arms=root.getObjectByName('Crossovers');
  root.updateMatrixWorld(true);
  const ray=new Raycaster();
  function cast(part,x,z,sign=1){
    ray.set(V(x,sign>0?-55:55,z).applyMatrix4(part.matrixWorld),V(0,sign,0));
    ray.far=47;
    return ray.intersectObject(part)[0];
  }
  let depth=Infinity;
  for(let i=1;i<=3;i++){
    const arm=arms.getObjectByName('Crossover '+i);
    for(const {from,to} of keelBays){
      const x=(from+to)/2,floor=cast(arm,x,0),rib=cast(arm,from+.35*(to-from),0);
      assert.ok(floor&&rib,arm.name+' tray missing its backing or cross member');
      near(floor.point.y,trayFloor);
      near(rib.point.y,-17.79);
      assert.equal(floor.object.material.name,'Oxidized metal');
      near(cast(arm,from-.65,0).point.y,-18.58);
      depth=Math.min(depth,floor.point.y-cast(arm,from-.65,0).point.y);
    }
    for(const z of [-34.85,34.85]){
      const rolled=cast(arm,368,z),land=cast(arm,368,1.146*z);
      near(rolled.point.y,-19.01,.03);
      assert.ok(land&&land.point.y>rolled.point.y+1.50,'disconnected shoulder');
    }
    assert.ok(cast(arm,575,0).point.y< -37.00,arm.name+' missing the retained root fairing');
    near(cast(arm,336,0,-1).point.y,20.47);
    near(cast(arm,338.13,0,-1).point.y,20.25);
    near(cast(arm,336,4,-1).point.y,20.25);
  }
  const coastal=V(514,-255,-240),toward=V(367.8,trayFloor,0);
  ray.set(coastal,toward.clone().sub(coastal).normalize());
  ray.far=coastal.distanceTo(toward)+.05;
  const first=ray.intersectObject(root)[0];
  assert.ok(first&&first.point.distanceTo(toward)<.06,'rim obscures the approach view');
  t.diagnostic('12 exposed tray recesses, minimum depth '+depth.toFixed(2)+' m');
});
