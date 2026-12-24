import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {publicPads,traceCorners,mallLocal,publicPadAt,eastPath} from '../src/promenade-plan.js';
import {stops,walker,visitorRadius} from '../src/walk.js';
import {padStarts} from '../src/public-visit.js';
import {locate} from '../src/ring-layout.js';
import {padPath,padWidth,padDepth} from '../src/cafe-transporter.js';
import {guidedWalk} from '../src/tour.js';
import {commercialRooms} from '../src/upper-plan.js';
import {around,bodySurvey} from './column-survey.js';
import {surveyServiceDeck} from './service-survey.js';

const model=interior();
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

test('the public pad trio follows the four traced corners and a 120 degree schedule',t=>{
  const gaps=traceCorners.map((p,i)=>dist(p,publicPads[0].boundary[i]));
  assert.ok(Math.max(...gaps)<.04);
  t.diagnostic('Corner residuals in metres '+gaps.map(g=>g.toFixed(4)).join(', '));
  assert.equal(publicPads.length,3);
  assert.equal(commercialRooms.filter(p=>p.kind==='pad').length,0);
  assert.equal(commercialRooms.filter(p=>p.kind==='lounge').length,3);
  const w=walker(model);
  for(const [i,site] of publicPads.entries()){
    const [a]=mallLocal(site.center),[b]=mallLocal(publicPads[(i+1)%3].center);
    assert.ok(Math.abs((b-a+360)%360-120)<1e-6);
    assert.equal(site.width,padWidth);
    assert.equal(site.depth,padDepth);
    assert.equal(publicPadAt(locate(site,0,.4)),site);
    assert.ok(model.root.getObjectByName(site.name));
    assert.equal(stops.indexOf(padStarts[i]),404+i);
    w.jump(stops.indexOf(padStarts[i]));
    assert.equal(w.place,site.name);
    assert.ok(Math.abs(w.camera.position.y-47.74)<.001);
    w.jump(185+i);
    assert.equal(w.place,'Passenger lounge '+(i+1));
    assert.ok(Math.abs(w.camera.position.y-51.24)<.001);
  }
});

test('the three operating thresholds and both bends of Market support an upright visitor',t=>{
  model.root.updateWorldMatrix(true,true);
  for(const door of model.roomDoors)door.move(1);
  for(const site of publicPads){
    const cells=new Map();
    const add=path=>{
      for(const [i,[x,z]] of path.slice(1).entries()){
        const p=path[i],n=Math.ceil(dist(p,[x,z])/.035);
        for(let j=0;j<=n;j++){
          const u=Math.round(10*(p[0]+(x-p[0])*j/n)),v=Math.round(10*(p[1]+(z-p[1])*j/n));
          cells.set(u+','+v,[v,u,u]);
        }
      }
    };
    add(padPath.map(p=>locate(site,...p)));
    if(site.number===1)add(eastPath);
    else add([locate(site,0,-3.2),locate(site,0,1.10)]);
    for(const u of [-.94,0,.94])add([locate(site,u,-.37),locate(site,u,.48)]);
    const spans=[...cells.values()];
    const bounds=new Box3().setFromPoints(spans.map(([v,u])=>new Vector3(u/10,1.6,v/10))).expandByVector(new Vector3(1,2,1));
    const local=new Group();
    local.matrixAutoUpdate=false;
    local.matrix.copy(model.root.matrixWorld).invert();
    local.add(around(model.root,bounds.applyMatrix4(model.root.matrixWorld)));
    local.updateMatrixWorld(true);
    const report=surveyServiceDeck({spans:()=>spans},0,8,local,new Group());
    assert.equal(report.missingBed+report.missingRoof+report.low+report.vertical.length,0,site.name+' '+JSON.stringify(report));
    assert.deepEqual(bodySurvey(spans,0,visitorRadius,[local]),[]);
    t.diagnostic(site.name+' · '+report.checked+' supported positions');
  }
});

test('the full café trip walks out and back to the same table on one floor',t=>{
  for(const dt of [1/60,.075]){
    const w=walker(model),g=guidedWalk(w,'public'),anchor=w.point.slice();
    const rooms=new Set([w.place]);
    let length=0;
    for(let time=0;time<425&&!g.done&&!g.error;time+=dt){
      const p=w.point.slice();
      g.tick(dt);
      const d=dist(p,w.point);
      assert.ok(d<=4.3*dt+.002);
      assert.equal(w.floor,0);
      assert.ok(Math.abs(w.camera.position.y-47.74)<.001);
      rooms.add(w.place);length+=d;
    }
    assert.equal(g.error,'');
    assert.ok(g.done);
    assert.equal(w.place,'Replimat');
    assert.ok(dist(anchor,w.point)<.012);
    for(const site of publicPads)assert.ok(rooms.has(site.name));
    for(const name of ['Market passage','School passage','Promenade · Arc 1','Promenade · Arc 2','Promenade · Arc 3'])assert.ok(rooms.has(name),name);
    assert.ok(Math.abs(length-714.18)<.45);
    t.diagnostic(length.toFixed(2)+' m with '+dt.toFixed(4)+' s ticks');
  }
});
