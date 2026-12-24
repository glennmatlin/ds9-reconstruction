import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {westPath,westRun} from '../src/promenade-plan.js';
import {airlock,inRoom,spawn} from '../src/stage.js';
import {buildStages} from '../src/station.js';
import {stops,visitorRadius,walker} from '../src/walk.js';
import {westShop,westShopPath,westShopPoint,westShopView} from '../src/west-shop-plan.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const model=interior();
const hull=buildStages().next().value.root;
const scan=indexStructure(model.root,hull);
const world=model.root.matrixWorld;
const room=model.root.getObjectByName(westShop.name);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

test('the rear shop wall retains the modeled wall jogs',()=>{
  assert.deepEqual(westShop.outline.slice(2,9),
    [[-8.798026002766251,-7.228282080924856],[-9.622840940525588,-9.025368786127169],[-10.997532503457816,-8.146793063583816],[-12.56860857538036,-10.343232369942198],[-14.178961549100968,-9.225045086705203],[-14.650284370677733,-9.624397687861272],[-17.517498201936377,-8.186728323699423]]);
  assert.deepEqual(westShop.round.point,[-15.632206915629324,-7.348087861271678]);
  for(const p of [...westShop.outline,westShopView.point]){
    assert.ok(!inRoom(p,westRun),'school passage overlap at '+p);
    assert.ok(!inRoom(p,airlock),'airlock overlap at '+p);
  }
  for(const p of [...westShop.counter,westShop.round.point,westShopView.point,westShopView.target]){
    assert.ok(inRoom(p,westShop.outline),'room fit missed '+p);
  }
});

test('the airlock reaches the shop and the school route on the same floor',()=>{
  const walk=walker(model);
  const pace=new Set();
  walk.jump(stops.findIndex(({name})=>name==='Airlock'));
  const returnVia=path=>[...path,...path.slice(0,-1).reverse(),spawn];
  for(const p of [...returnVia(westShopPath),...returnVia(westPath)]){
    for(let i=0;i<240&&distance(walk.point,p)>.011;i++)walk.update(pace,.0625,p);
    assert.ok(distance(walk.point,p)<.012,'walk could not reach '+p);
    assert.equal(walk.floor,0);
  }
});

test('the threshold and shop aisle have a level floor and standing clearance',()=>{
  const ray=new Raycaster();
  const down=new Vector3(0,-1,0);
  assert.ok(room);
  assert.equal(distance(westShopPoint(-.9,0),westShopPoint(.9,0)).toFixed(3),'1.800');
  for(let i=1;i<westShopPath.length;i++){
    const a=westShopPath[i-1],b=westShopPath[i],n=Math.ceil(distance(a,b)/.15);
    for(let j=0;j<=n;j++){
      const [x,z]=a.map((v,k)=>v+(b[k]-v)*j/n);
      const r=visitorRadius;
      const envelope=clearanceBox(x-r,x+r,.060,2.05,z-r,z+r);
      assert.deepEqual(scan(world,envelope),[],'aisle obstruction at '+[x,z]);
      ray.set(new Vector3(x,.18,z).applyMatrix4(world),down);
      ray.far=.185;
      const hit=ray.intersectObject(inRoom([x,z],westShop.outline)?room:model.root)[0];
      assert.ok(hit&&Math.abs(.18-hit.distance)<.008,'deck gap or step at '+[x,z]);
    }
  }
});
