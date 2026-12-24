import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {buildColumnBypass} from '../src/column-bypass.js';
import {
  bypassClear,bypassDepth,bypassHatches,bypassLength,bypassLevel,bypassRoute,bypassStops,bypassWidth,
} from '../src/column-bypass-plan.js';
import {floorOf,south} from '../src/column-plan.js';
import {columnShell} from '../src/column-shell.js';
import {crawlEye,crawlHeight} from '../src/crawl.js';
import {place} from '../src/express.js';
import {finishes} from '../src/interior-finishes.js';
import {locate} from '../src/ring-layout.js';
import {shaftMachinery} from '../src/shaft-machinery.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),root=new Group(),list=wallList(),doors=[];
const area=floorOf(24),room=shaftMachinery(m,24);
root.add(columnShell(m,list.add,area,['Air chemistry','Instruments']),place(room.mesh,south));
for(const [x,z,u,v,r] of room.walls)list.add(...locate(south,x,z),...locate(south,u,v),r);
buildColumnBypass(root,m,list.add,doors);
const ray=new Raycaster(),axis=new Matrix4(),v=(...p)=>new Vector3(...p);
const radius=visitorRadius;
const rounded=n=>+n.toFixed(4);

function near(a,b,tolerance=.001){
  assert.ok(Math.abs(a-b)<tolerance,a+' should equal '+b);
}

function along(hatch,height,side=0){
  const [x,z]=locate(hatch,side,-.42);
  ray.set(v(x,height,z),v(Math.sin(hatch.angle),0,Math.cos(hatch.angle)));
  ray.near=.001;ray.far=.78;
  return ray.intersectObject(root)[0];
}

test('the 3.83 m bypass joins standing decks with a continuous distance policy',()=>{
  assert.equal(bypassLevel,area.level);
  near(bypassLength,1.68+2.15);
  near(bypassWidth,1.30);
  near(bypassClear,1.40);
  const [a,b]=bypassHatches;
  near(bypassDepth([a.x,a.z]),0);
  near(bypassDepth([b.x,b.z]),0);
  near(bypassDepth([a.x,a.z-.42]),-.42);
  near(bypassDepth([b.x-.42,b.z]),-.42);
  near(bypassDepth([a.x+1.05,a.z-.30]),-.50);
  near(bypassDepth([b.x-.30,b.z+1.05]),-.50);
  assert.equal(bypassDepth([0,0]),-Infinity);
  assert.ok(bypassDepth([8.25,3.53])>1.6);
  for(const hatch of bypassHatches){
    for(const [d,eye,height] of [[-1.7,1.64,2.05],[-.32,.94,1.22],[.23,.94,1.22]]){
      const p=locate(hatch,0,d);
      near(crawlEye(bypassLevel,p),eye);
      near(crawlHeight(bypassLevel,p),height);
      near(crawlHeight(bypassLevel+1,p),2.05);
    }
  }
  assert.ok(bypassStops.every(a=>bypassRoute.includes(a.point)&&a.level===bypassLevel));
});

test('each moving grille seals its own hatch, then clears into a physically empty pocket',()=>{
  assert.equal(doors.length,2);
  for(const [i,hatch] of bypassHatches.entries()){
    const track=root.getObjectByName(hatch.name+' leaves');
    const frame=root.getObjectByName(hatch.name+' frame');
    const shell=indexStructure(frame);
    const other=doors[1-i];
    doors[i].move(0);other.move(0);
    root.updateMatrixWorld(true);
    const closed=along(hatch,.94);
    assert.equal(closed?.object.parent.parent,track);
    for(const t of [0,.12,.28,.54,.78,1]){
      doors[i].move(t);
      root.updateMatrixWorld(true);
      for(const panel of track.children){
        const body=new Box3().setFromObject(panel,true).expandByScalar(-.001);
        assert.deepEqual(shell(axis,body),[],'grille intersects its own pocket at '+[hatch.name,t]);
      }
    }
    for(const x of [-.34,0,.34]){
      assert.equal(along(hatch,1.22,x),undefined,'open hatch at '+x);
    }
    const otherTrack=root.getObjectByName(bypassHatches[1-i].name+' leaves');
    assert.equal(along(bypassHatches[1-i],.94)?.object.parent.parent,otherTrack);
  }
});

test('the real crouched body fits through both open hatches and the elbow in both directions',t=>{
  for(const door of doors)door.move(1);
  const scan=indexStructure(root);
  let samples=0;
  const wing=[...bypassRoute].reverse();
  for(const route of [bypassRoute,wing])for(const [i,[u,v0]] of route.slice(1).entries()){
    const [x,z]=route[i],n=Math.ceil(Math.hypot(u-x,v0-z)/.065);
    for(let j=0;j<n;j++){
      const a=x+(u-x)*j/n,b=z+(v0-z)*j/n,c=x+(u-x)*(j+1)/n,d=z+(v0-z)*(j+1)/n;
      const p=resolve([a,b],[c-a,d-b],list.walls);
      assert.ok(Math.hypot(p[0]-c,p[1]-d)<.001,'wall strike at '+[c,d].map(rounded));
      const height=Math.max(crawlHeight(bypassLevel,[a,b]),crawlHeight(bypassLevel,[c,d]));
      const volume=clearanceBox(Math.min(a,c)-radius,Math.max(a,c)+radius,.013,height,
        Math.min(b,d)-radius,Math.max(b,d)+radius);
      const hit=scan(axis,volume,[],1)[0];
      assert.ok(!hit,'body strike at '+[c,d,height].map(rounded)+' '+JSON.stringify(hit));
      ray.set(v(c,.075,d),v(0,-1,0));ray.near=.001;ray.far=.126;
      const floor=ray.intersectObject(root)[0];
      assert.ok(Math.abs(floor?.point.y??Infinity)<.014,'floor at '+[c,d].map(rounded));
      samples++;
    }
  }
  for(const [x,z] of [[8.25,2.39],[7.10,3.53]]){
    ray.set(v(x,.06,z),v(0,1,0));ray.near=.04;ray.far=2.10;
    const roof=ray.intersectObject(root)[0];
    near(roof?.point.y,1.40);
    const horizontal=z===3.53?v(0,0,1):v(1,0,0);
    for(const sign of [-1,1]){
      ray.set(v(x,.91,z),horizontal.clone().multiplyScalar(sign));ray.near=.01;ray.far=.74;
      assert.ok(ray.intersectObject(root)[0]?.distance>=bypassWidth/2-.001);
    }
  }
  t.diagnostic(samples+' samples through the standing approaches, sliding hatches and elbow');
});
