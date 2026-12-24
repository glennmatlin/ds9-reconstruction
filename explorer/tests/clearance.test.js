import test from 'node:test';
import {slidePair} from '../src/lift-doors.js';
import assert from 'node:assert/strict';
import * as T from 'three';
import {streetHeight} from '../src/promenade-plan.js';
import {upperHeight} from '../src/arcade-plan.js';
import {opsAccessDepth} from '../src/ops-access-plan.js';
import {crawlHeight} from '../src/crawl.js';
import {frame} from '../src/walk.js';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {floorGrid} from '../src/map.js';
import {crownFloor,crownFloors,onAxis,upperDatum,stairWells} from '../src/upper-plan.js';
import {stairHeight} from '../src/ops-stair.js';
import {stairDatum} from '../src/lookout-plan.js';
import {marketHeight} from '../src/market-stair.js';
import {relative} from '../src/ring-layout.js';
import {opsHeight,ops} from '../src/ops-layout.js';
import {landing,wardLevel,wardFloor} from '../src/transport.js';
import {deck,stations} from '../src/ring-layout.js';
import {terminal,terminals} from '../src/pylon-layout.js';

const geo=interior();
const exterior=station();
exterior.updateWorldMatrix(true,true);
const hull=exterior.getObjectByName('Core'),blades=exterior.getObjectByName('Pylons');


// Check the visible triangles independently of the collision walls. Dock
// the lifts at the level under inspection and slide both sets of doors open.
// For each reachable 10 cm sample, project nearby triangles onto XZ and
// interpolate their heights. Allow the stair controller one 18 cm riser.
function survey(level){
  const stop=terminal(level),upper=crownFloor(level);
  for(const [bank,{cab,doors,shutters}] of geo.lifts.entries()){
    const {x,y,z,angle}=landing(stop||upper||level===wardLevel&&!bank?0:level===1&&bank?3:level,bank);
    cab.position.set(x,y,z);cab.rotation.y=angle;
    for(const pair of [...doors,shutters])slidePair(pair,1);
  }
  geo.network.express.draw(stations[0].center,0,1);
  for(const car of geo.network.pylons){
    const here=car.line.stops.find(s=>s.level===level)??car.line.door;
    car.draw(here.center,here.index,1);
  }
  for(const hoist of [geo.network.arrival,...geo.network.delivery.cars,...geo.network.supplies.cars]){
    const stopHere=hoist.line.stops.find(s=>s.level===level)??hoist.line.stops[0];
    hoist.draw(stopHere.center,stopHere.index,1);
  }
  for(const lift of geo.network.blades.cars)lift.draw(lift.line.stops[0].center,0,1);
  const car=geo.network.upper.car;
  const target=car.line.stops.find(s=>s.level===level)??car.line.stops[0];
  car.draw(target.center,target.index,1);
  for(const door of geo.roomDoors)door.move(1);
  geo.root.updateMatrixWorld(true);
  const grid=floorGrid(level,geo.walls[level]);
  assert.ok(!grid.leak,'floor leak on deck '+level);
  const floor=Array.from(grid.pending,i=>{
    const point=grid.position(i),[x,z]=point;
    const climb=level===29?stairDatum(point):undefined;
    const stair=climb!==undefined?crownFloor(level).y+climb:onAxis(level)?stairHeight(level,point):upper&&level>=29?
      stairWells.map(w=>marketHeight(level,relative(w.pose,point))).find(y=>y!==undefined):undefined;
    const datum=stair!==undefined?stair-frame.deck:upper?upperDatum(level,point)-frame.deck:
      stop?0:level===wardLevel?wardFloor:level===3?ops.base-frame.deck+opsHeight(point):
        level?upperHeight(point):streetHeight(point);
    // At a tread edge the smoothed camera plane is half a riser above
    // the lower tread. The other floor samples retain the 45 mm limit.
    return {x,z,datum,tol:stair!==undefined?.102:.045,bed:-Infinity,roof:Infinity};
  });
  const toLocal=geo.root.matrixWorld.clone().invert();
  if(stop){
    const {x,y,z,angle}=stop.world;
    toLocal.makeRotationY(angle-stop.angle).setPosition(x,y+deck,z).invert();
  }
  if(onAxis(level))toLocal.premultiply(new T.Matrix4().makeTranslation(0,0,frame.radius));
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,minY=Infinity;
  for(const {x,z,datum} of floor.values()){
    minY=Math.min(minY,datum);
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
  }
  const xMin=Math.round(minX*10),xMax=Math.round(maxX*10),zMin=Math.round(minZ*10),zMax=Math.round(maxZ*10);
  // Look up the next occupied sample on each scanline in constant time.
  // A large projected triangle can span whole empty arcs of the station.
  const stride=xMax-xMin+2,columns=new Int32Array((zMax-zMin+1)*stride);
  const offset=(x,z)=>(z-zMin)*stride+x-xMin;
  for(const [i,p] of floor.entries())columns[offset(Math.round(p.x*10),Math.round(p.z*10))]=i+1;
  const next=new Int32Array(columns.length);
  for(let z=zMin;z<=zMax;z++){
    let first=xMax+1;
    for(let x=xMax+1;x>=xMin;x--){
      const k=offset(x,z);
      if(columns[k])first=x;
      next[k]=first;
    }
  }
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(const part of [geo.root,stop?blades:hull])part.traverseVisible(o=>{
    if(!o.isMesh)return;
    const transform=toLocal.clone().multiply(o.matrixWorld);
    // A surface entirely below the allowed floor tolerance cannot provide
    // support. Keep every potential ceiling, even for the highest sample.
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    const bound=o.geometry.boundingBox.clone().applyMatrix4(transform);
    if(bound.max.y<minY-.1021||bound.max.x<minX-.001||bound.min.x>maxX+.001||
       bound.max.z<minZ-.001||bound.min.z>maxZ+.001)return;
    if(stop&&bound.min.y>4.8)return;
    const {index,attributes:{position}}=o.geometry;
    const n=index?.count??position.count;
    const set=(v,j)=>v.fromBufferAttribute(position,index?index.getX(j):j).applyMatrix4(transform);
    for(let i=0;i<n;i+=3){
      set(a,i);set(b,i+1);set(c,i+2);
      const x0=Math.ceil(10*Math.min(a.x,b.x,c.x)-1e-5),x1=Math.floor(10*Math.max(a.x,b.x,c.x)+1e-5);
      const z0=Math.max(zMin,Math.ceil(10*Math.min(a.z,b.z,c.z)-1e-5)),z1=Math.min(zMax,Math.floor(10*Math.max(a.z,b.z,c.z)+1e-5));
      const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z,det=bx*cz-bz*cx;
      if(x1<xMin||x0>xMax||Math.abs(det)<1e-10||z1<z0||x1<x0)continue;
      const lo=Math.max(xMin,x0),hi=Math.min(xMax,x1);
      for(let z=z0;z<=z1;z++)for(let x=next[offset(lo,z)];x<=hi;x=next[offset(x+1,z)]){
        const p=floor[columns[offset(x,z)]-1];
        const dx=p.x-a.x,dz=p.z-a.z;
        const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det;
        if(u< -1e-5||v< -1e-5||u+v>1.00001)continue;
        const h=a.y+(b.y-a.y)*u+(c.y-a.y)*v-p.datum;
        if(h<0.18)p.bed=Math.max(p.bed,h);
        else if(h<p.roof){p.roof=h;p.name=o.material.name;}
      }
    }
  });
  return floor;
}
test('all open routes have continuous floors with 2 m standing clearance or a 1.40 m access liner',async t=>{
  let checked=0;
  for(const level of [0,1,3,wardLevel,...crownFloors.map(a=>a.level)])await t.test('Level '+level,()=>{
    const points=survey(level);
    checked+=points.length;
    const low=p=>level===3&&opsAccessDepth([p.x,p.z])>=-.32;
    const crawl=points.filter(low);
    if(level===3){
      assert.ok(crawl.length>=600);
      for(const p of crawl)assert.equal(crawlHeight(level,[p.x,p.z]),1.22);
      assert.ok(crawl.some(p=>Math.abs(p.roof-1.4)<.002));
    }
    const bad=points.filter(p=>p.bed< -p.tol||p.roof<(low(p)?1.398:2)||!Number.isFinite(p.roof));
    console.log('Level',level,'points',points.length,'obstructions',bad.length);
    assert.equal(bad.length,0,'deck '+level+' failed near '+JSON.stringify(bad.slice(0,4)));
  });
  assert.ok(checked>40000);
  console.log('Open floor samples checked',checked);
});

test('each pylon deck clears the shell and the open pressure gate at standing height',()=>{
  let total=0;
  for(const stop of terminals){
    const points=survey(stop.level);
    const bad=points.filter(p=>p.bed<-.045||p.roof<2||!Number.isFinite(p.roof));
    assert.equal(bad.length,0,stop.name+' failed near '+JSON.stringify(bad.slice(0,4)));
    assert.ok(points.some(p=>p.x>46.67));
    assert.ok(points.some(p=>p.x< -1.84));
    total+=points.length;
  }
  console.log('Pylon floor samples checked',total);
});
