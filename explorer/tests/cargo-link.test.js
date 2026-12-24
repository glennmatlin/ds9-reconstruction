import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {cargoAtHold,cargoLink,cargoLinkAt} from '../src/cargo-link-plan.js';
import {cargoStations} from '../src/cargo-transport-plan.js';
import {freightAt,freightRooms} from '../src/freight-plan.js';
import {interior} from '../src/interior.js';
import {padBranch} from '../src/port-layout.js';
import {deck,locate,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {stops,walker} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const geo=interior(), shell=station();
const {port,freight,path,outboard,x,from,to,mouth,headroom}=cargoLink;
const berth=geo.network.root.getObjectByName(port.label);
const d01=geo.network.freight.getObjectByName(freight.id);
const link=berth.getObjectByName(cargoLink.name);
const transport=cargoStations.find(site=>site.port===port);
assert.ok(d01&&link&&transport);
geo.root.updateMatrixWorld(true,true);
const key=new Set(['ShiftLeft']);
const visitor=walker(geo);
const vector=(x,y,z)=>new Vector3(x,y,z);
const ray=new Raycaster();
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

function walk(points){
  for(const target of points){
    const count=Math.ceil(distance(visitor.point,target)/.125)+18;
    for(let i=0;i<count&&distance(visitor.point,target)>.010;i++)visitor.update(key,.056,target);
    assert.ok(distance(visitor.point,target)<.012,JSON.stringify({point:visitor.point,target,place:visitor.place}));
    assert.equal(visitor.floor,ringLevel);
  }
}

test('only D01 has the extra doorway and the shortcut resolves to the existing berth',()=>{
  assert.equal(freightRooms.length,253);
  assert.equal(freight.id,'Freight D01');
  assert.equal(freight.theta,93.3);
  assert.equal(port.theta,90);
  assert.ok(Math.abs(x-padBranch(port))<.08);
  assert.equal(freightAt(path[2]),freight);
  assert.equal(cargoLinkAt(path[0]),undefined);
  assert.equal(cargoLinkAt(path.at(-1)),undefined);
  assert.equal(cargoLinkAt(locate(port,x,-18.3)),cargoLink.name);
  assert.equal(cargoLinkAt(locate(port,665,outboard.z)),cargoLink.name);
  assert.equal(cargoLinkAt(locate(port,665,outboard.z+1.34)),undefined);
  assert.equal(cargoLinkAt(locate(port,668,outboard.z)),undefined);
  assert.ok(geo.network.freight.getObjectByName('Cargo Bay Four'));
  const d02=geo.network.freight.getObjectByName('Freight D02');
  const d03=geo.network.freight.getObjectByName('Freight D03');
  assert.equal(d02.children[0].geometry,d03.children[0].geometry);
  assert.notEqual(d01.children[0].geometry,d02.children[0].geometry);
});

test('the real walker walks through both thresholds in both directions while keeping the transporter and future tee accessible',()=>{
  const start=stops.findIndex(stop=>stop.name===transport.id);
  assert.ok(start>=0);
  visitor.jump(start);
  walk([path.at(-1),...path.toReversed(),...path.slice(1)]);
  const center=locate(port,x,outboard.z);
  walk([center,locate(port,666.70,outboard.z),center,path.at(-1),locate(port,padBranch(port),1.32)]);
  assert.ok(headroom>=2.77);
});

test('the installed passage has level support and a clean 2.05 m swept section, with room for the original transporter',t=>{
  const frame=new Matrix4().makeRotationY(port.angle).setPosition(port.x,deck+port.y,port.z);
  const check=indexStructure(shell,geo.root);
  const occupied=[
    clearanceBox(from+.21,to-.21,.035,2.05,cargoAtHold(to)-.53,mouth+.67),
    clearanceBox(to-.23,outboard.end-.27,.035,2.05,outboard.z-1.08,outboard.z+1.08),
  ];
  for(const volume of occupied)assert.deepEqual(check(frame,volume),[]);
  const roots=[berth,d01];
  const slices=[...path.slice(1),locate(port,x,outboard.z),locate(port,666.70,outboard.z)];
  let count=0;
  for(const [i,to] of slices.slice(1).entries()){
    const a=slices[i],n=Math.max(1,Math.ceil(distance(a,to)/.10));
    for(let j=0;j<=n;j++){
      const [u,z]=a.map((value,k)=>value+(to[k]-value)*j/n);
      ray.set(vector(u,deck+.047,z),vector(0,-1,0));ray.far=.092;
      assert.ok(ray.intersectObjects(roots,true).length,[u,z]);
      ray.set(vector(u,deck+.035,z),vector(0,1,0));ray.far=2.015;
      assert.equal(ray.intersectObjects(roots,true).length,0,[u,z]);
      count++;
    }
  }
  t.diagnostic(count+' floor and standing samples through the installed connector');
});
