import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {bayHoist} from '../src/bay-hoist.js';
import {bayRoom} from '../src/bay.js';
import {departure} from '../src/flight.js';
import {hangar} from '../src/hangar.js';
import {ascent,landings,top} from '../src/hangar-layout.js';
import {finishes} from '../src/interior-finishes.js';
import {deck} from '../src/ring-layout.js';
import {sill} from '../src/runabout.js';

const m=finishes(),V=(x,y,z)=>new Vector3(x,y,z);
const error=1e-5;
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<error,actual+' != '+expected);
const contact=t=>-sill+t*ascent-1.725;
const range=node=>new Box3().setFromObject(node,true);
const probe=new Raycaster();

function interfaceRay(root,x,y,z,dy){
  probe.set(V(x,y,z),V(0,dy,0));
  probe.far=.14;
  return probe.intersectObject(root)[0];
}

for(const variant of [1,2])test('Type '+variant+' telescopes between the real sump and skid planes',t=>{
  const root=new Group(),lift=bayHoist(root,m,variant);
  const hoist=root.getObjectByName('Type '+variant+' elevator hoist');
  const shell=bayRoom(m,()=>{});
  shell.updateMatrixWorld(true);
  assert.equal(hoist.children.filter(g=>g.name==='Lower telescoping web').length,4);
  assert.equal(hoist.children.filter(g=>g.name==='Upper telescoping web').length,4);
  const guide=hoist.getObjectByName('Telescoping guide columns and central mast');
  assert.equal(guide.children.length,17);
  for(const p of [[0,0],[-8,7],[8,-7]]){
    const [x,z]=p;
    const floor=interfaceRay(shell,x,-5.45,z,-1);
    const foundation=interfaceRay(hoist,x,-5.55,z,1);
    assert.ok(floor&&foundation,'Missing sump bearing at '+p);
    near(foundation.point.y,floor.point.y);
  }
  let maxDraws=0;
  const fractions=[...Array.from({length:101},(_,i)=>i/100),.735,.127,0];
  for(const f of fractions){
    lift(f);
    root.updateMatrixWorld(true);
    const bounds=range(hoist);
    assert.ok(bounds.min.x> -13.0&&bounds.max.x<13.0&&bounds.min.z> -8.04&&bounds.max.z<8.04);
    near(bounds.min.y,-5.50);
    near(bounds.max.y,contact(f));
    const head=hoist.getObjectByName('Platform skid seats');
    const spans=guide.children.map(range);
    for(let i=1;i<spans.length;i++){
      assert.ok(spans[i-1].max.y-spans[i].min.y>.27,'Sleeve lost mechanical overlap at '+f);
    }
    near(spans.at(-1).max.y,range(head).max.y-.30);
    for(const x of [-10.0,10.0])for(const z of [-7,7]){
      const p=interfaceRay(hoist,x,contact(f)+.035,z,-1);
      assert.ok(p,'Missing skid bearing '+[x,z,f]);
      near(p.point.y,contact(f));
    }
    let draws=0;
    hoist.traverseVisible(o=>{if(o.isMesh)draws++;});
    maxDraws=Math.max(maxDraws,draws);
  }
  assert.equal(guide.children.filter(g=>g.visible).length,1,'Collapsed sleeves should remain nested');
  const bounds=range(hoist),size=bounds.getSize(V(0,0,0));
  near(size.x,variant===2?24.84:22.18);
  near(size.z,15.77);
  t.diagnostic(size.x.toFixed(2)+' m by '+size.z.toFixed(2)+' m, '+maxDraws+' active material batches');
});

test('all six hangars park on their hoists and every occupied bay follows the launch and return stroke',()=>{
  const root=new Group(),rig=hangar(root,m,()=>{},()=>{});
  root.updateMatrixWorld(true);
  const checks=[];
  for(const {letter} of landings){
    const room=root.getObjectByName('Launch bay '+letter);
    const hoist=room?.children.find(o=>/^Type [12] elevator hoist$/.test(o.name));
    const platform=room?.getObjectByName('Runabout elevator');
    assert.ok(hoist&&platform,'Missing installed platform and hoist in bay '+letter);
    checks.push({room,hoist,platform});
  }
  assert.equal(new Set(checks.map(({hoist})=>hoist)).size,6);
  function registered({room,hoist,platform},f){
    const surface=contact(f);
    const [x,z]=[-9.5,7];
    const world=room.localToWorld(V(x,surface,z));
    probe.set(world.clone().add(V(0,-.045,0)),V(0,1,0));
    probe.far=.14;
    const [pad]=probe.intersectObject(platform);
    probe.set(world.clone().add(V(0,.045,0)),V(0,-1,0));
    const [head]=probe.intersectObject(hoist);
    assert.ok(pad&&head,room.name+' lacks contact at '+f);
    near(head.point.y,pad.point.y);
    near(pad.point.y,world.y);
  }
  for(const record of checks)registered(record,0);
  const times=[0,1.3,3.6,6.55,7.3,8.65,9.74,11.1,12.93,15,21.8];
  const timeline=[...times,...times.toReversed()];
  assert.ok(rig.fleet.length>1);
  for(const active of rig.fleet){
    const current=checks.find(({room})=>room===active.room);
    assert.ok(current);
    for(const time of timeline){
      const {lift,bridge,hatch,roof}=departure(time);
      assert.ok(!lift||bridge===1&&hatch===1&&roof===1);
      active.position(lift,bridge,hatch);
      root.updateMatrixWorld(true);
      registered(current,lift);
      for(const other of checks)if(other!==current){
        near(other.platform.position.y,-sill);
        near(other.hoist.getObjectByName('Platform skid seats').position.y,contact(0));
      }
    }
  }
  near(ascent-sill+deck,top);
});
