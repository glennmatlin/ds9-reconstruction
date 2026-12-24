import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {deckGrid} from '../src/deck-grid.js';
import {clear,depth,panes} from '../src/housing-plan.js';
import {finishes} from '../src/interior-finishes.js';
import {box} from '../src/parts.js';
import {resolve,visitorRadius} from '../src/walk.js';
import {windowFlat,windowPath,windowViews} from '../src/window-flat.js';
import {surveyServiceDeck} from './service-survey.js';

const m=finishes();
const ray=new Raycaster();
const empty=new Group();

function localShell(kit,large) {
  const root=new Group(),half=large?5.74:2.83;
  root.add(kit.mesh);
  box(root,m.deck,0,-.07,(depth-.92)/2,2*half,.14,depth+.92);
  box(root,m.charcoal,0,clear+.07,(depth-.92)/2,2*half,.14,depth+.92);
  const walls=[...kit.walls,[-half,depth-.08,half,depth-.08,.117],[-.96,-.90,.96,-.90,.10]];
  for (const s of [-1,1]) {
    const x=s*(half-.09);
    walls.push([x,.37,x,11.52,.133],[s*.96,.18,s*half,.18,.168],[s*.96,-.90,s*.96,.18,.09]);
  }
  root.updateWorldMatrix(true,true);
  return {root,walls:walls.map(([x1,z1,x2,z2,r]) => ({x1,z1,x2,z2,r}))};
}

function cast(root,position,destination) {
  const from=new Vector3(...position);
  ray.set(from,new Vector3(...destination).sub(from).normalize());
  return ray.intersectObject(root,true)[0];
}

for (const large of [false,true]) {
  const name=large?'Four-bay':'Two-bay';
  const kit=windowFlat(m,large), path=windowPath(large), views=windowViews(large);
  const {root,walls}=localShell(kit,large);
  const centers=[...new Set(panes.filter(p => p.room.large===large).map(p => p.u))].sort((a,b)=>a-b);

  test(name+' window fit keeps the documented panes open and closes the bedroom dividers', () => {
    const bounds=new Box3().setFromObject(kit.mesh,true);
    const half=large?5.56:2.65;
    assert.ok(bounds.min.x>=-half-1e-5 && bounds.max.x<=half+1e-5);
    assert.ok(bounds.min.y>=-1e-5 && bounds.max.y<=clear+1e-5);
    assert.ok(bounds.min.z>=.37 && Math.abs(bounds.max.z-11.52)<1e-5);
    assert.equal(centers.length,large?4:2);
    for (const x of centers) {
      const start=[x,1.64,10.69];
      assert.ok(path.some(([u,d]) => u===x && d===10.69),start);
      for (const [u,y] of [[0,0],[-.97,-.83],[-.97,.83],[.97,-.83],[.97,.83]]) {
        assert.equal(cast(kit.mesh,start,[x+u,1.64+y,depth]),undefined,[x,u,y]);
      }
    }
    for (const x of large?[-2.80,2.80]:[0]) {
      for (const z of [11.31,11.51]) {
        const divider=cast(kit.mesh,[x-.45,1.64,z],[x+.10,1.64,z]);
        assert.ok(divider && Math.abs(divider.point.x-x)<.08,[x,z]);
      }
    }
    const triangles=kit.mesh.children.reduce((n,mesh) => n+mesh.geometry.index.count/3,0);
    assert.ok(triangles<=(large?4000:2500),triangles);
  });

  test(name+' routes from the real entrance reach all furnished areas with standing clearance', t => {
    const start=[0,-.43];
    const floor=deckGrid(walls,start,visitorRadius);
    assert.ok(!floor.leak && floor.pending.length>(large?6500:2800));
    assert.deepEqual(kit.path,path);
    assert.deepEqual(path[0],[0,0]);
    assert.deepEqual(path.at(-1),[large?0:1.40,10.69]);
    for (const [i,to] of [...path].entries()) {
      const from=path[i-1]??start;
      const motion=to.map((v,j)=>v-from[j]);
      const next=resolve(from,motion,walls);
      assert.ok(Math.hypot(to[0]-next[0],to[1]-next[1])<1e-6,JSON.stringify({from,to,next}));
    }
    const survey=surveyServiceDeck(floor,0,3.19,root,empty);
    assert.ok(!survey.missingBed && !survey.missingRoof && !survey.low && !survey.vertical.length,
      JSON.stringify(survey));
    for (const [z,first,last] of floor.spans()) {
      for (let x=first;x<=last;x++) {
        const y=.046, u=x/10, d=z/10;
        const overhead=cast(root,[u,y,d],[u,clear,d]);
        assert.ok(overhead?.point.y>=2.05,[u,d]);
      }
    }
    for (const {name,point,target,pitch} of views) {
      const [x,z]=point,[a,b]=target;
      assert.ok(path.some(([u,d])=>u===x && d===z),name);
      const eye=[x,1.64,z],y=eye[1]+Math.hypot(a-x,b-z)*Math.tan(pitch);
      const sight=cast(kit.mesh,eye,[a,y,b]);
      assert.ok(sight && sight.distance>.41 && sight.distance<4,name);
    }
    t.diagnostic(survey.checked+' reachable floor and headroom samples');
  });
}
