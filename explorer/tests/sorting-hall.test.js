import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {bladeLines} from '../src/blade-guides.js';
import {bladeLocal,bladeStacks} from '../src/blade-plan.js';
import {deckGrid} from '../src/deck-grid.js';
import {finishes} from '../src/interior-finishes.js';
import {group} from '../src/parts.js';
import {buildPylons} from '../src/pylons.js';
import {deck} from '../src/ring-layout.js';
import {buildSorting} from '../src/sorting-hall.js';
import {atSorting,sortingCollars,sortingExtent,sortingEntry,sortingPlan,sortingPoint,sortingSeam} from '../src/sorting-plan.js';
import {materials} from '../src/station.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {surveyServiceDeck} from './service-survey.js';

const areas=bladeStacks.flatMap(({decks})=>decks.slice(1,4)),m=finishes();
const exterior=buildPylons(materials());
exterior.updateMatrixWorld(true);
const point=(x,y,z)=>new Vector3(x,y,z);
const direction=(a,x,z)=>point(x*Math.cos(a)+z*Math.sin(a),0,-x*Math.sin(a)+z*Math.cos(a));
const local=(a,x,y,z)=>{const [u,t]=sortingPoint(a,x,z);return point(u,a.y+y,t);};

function fit(area){
  const root=group('Ore deck'),walls=wallList();
  root.position.y=area.y;
  const model=buildSorting(root,m,walls.add,area),plan=sortingPlan(area);
  root.updateMatrixWorld(true);
  return {root,model,walls,plan};
}

test('all 18 blade-side ore rooms have a joined deck and a reversible standing route',()=>{
  for(const area of areas){
    const {model,walls,plan}=fit(area);
    assert.ok(model.name.endsWith(plan.name));
    assert.deepEqual(plan.path[0],sortingPoint(area,0,sortingEntry));
    assert.deepEqual(plan.path.at(-1),plan.path[0]);
    assert.equal(atSorting(area,plan.center),plan.name);
    assert.ok(plan.views.every(({point})=>plan.path.some(p=>p[0]===point[0]&&p[1]===point[1])));
    for(const path of [plan.path,plan.path.slice().reverse()])for(let i=1;i<path.length;i++){
      const [a,b]=[path[i-1],path[i]],delta=[b[0]-a[0],b[1]-a[1]];
      const end=resolve(a,delta,walls.walls);
      assert.ok(Math.hypot(end[0]-b[0],end[1]-b[1])<.002,plan.name+' '+b);
    }
    const reach=new Raycaster(local(area,.04,.04,sortingEntry),point(0,-1,0),0,.10);
    assert.ok(reach.intersectObject(model).length>0,'joined lip');
    const roof=new Raycaster(local(area,-.07,2.10,sortingEntry),point(0,1,0),0,2.14);
    assert.ok(roof.intersectObject(model).length>0,'open entrance with lintel');
  }
  assert.equal(sortingPlan(bladeStacks[0].decks[0]),undefined);
  assert.equal(buildSorting(group('Other level'),m,()=>{},bladeStacks[0].decks[4]),undefined);
});

test('reachable interiors on the upper and lower blades have 2.05 m headroom on a 10 cm grid',()=>{
  for(const area of areas.slice(0,6)){
    const {root,walls,plan}=fit(area);
    walls.add(...sortingPoint(area,.020,sortingEntry-1.2),...sortingPoint(area,.020,sortingEntry+1.2),.15);
    const grid=deckGrid(walls.walls,plan.center,visitorRadius);
    assert.equal(grid.leak,false);
    const result=surveyServiceDeck(grid,area.y,area.y+4.24,root,exterior,()=>2.05);
    assert.ok(result.checked>38000,area.id+' '+result.checked);
    assert.equal(result.missingBed+result.missingRoof+result.low+result.vertical.length,0,
      area.id+' '+JSON.stringify(result));
  }
});

test('the 36 sockets accept a 0.24 m radius feed and every hall fits inside the shell and car clearance',()=>{
  for(const area of areas){
    const {model}=fit(area),angle=area.tip.axis.angle;
    for(const collar of sortingCollars(area)){
      const {side,point:position,y,u,t,insideRadius}=collar;
      assert.deepEqual(bladeLocal(area,position).map(n=>Math.round(n*1e6)),[u,t].map(n=>Math.round(n*1e6)));
      assert.equal(insideRadius,.29);
      const tangent=direction(angle,0,side);
      const origin=point(position[0],y,position[1]).addScaledVector(tangent,.21);
      const radial=direction(angle,1,0);
      const ray=new Raycaster(origin.clone(),tangent.clone().negate(),0,.83);
      for(const z of [0,.24,.48]){
        for(let i=0;i<8;i++){
          const theta=i*Math.PI/4;
          const p=origin.clone().addScaledVector(radial,z*Math.cos(theta));
          p.y+=z*Math.sin(theta);
          ray.set(p,tangent.clone().negate());
          assert.equal(ray.intersectObject(model).length===0,z<.29,
            area.id+' feed '+side+' at '+[z,theta]);
        }
      }
    }

    const name=(area.tip.sign>0?'Upper':'Lower')+' docking pylon '+area.tip.number;
    const skin=exterior.getObjectByName(name).getObjectByName('Tapered curved hull');
    for(const x of [-sortingExtent.depth,0])for(const y of [-.14,sortingExtent.roof]){
      for(const z of [-sortingExtent.half,0,sortingExtent.half]){
        for(const [u,t] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const ray=new Raycaster(local(area,x,y,z),direction(angle,u,t));
          const hit=ray.intersectObject(skin)[0];
          assert.ok(hit?.distance>7,area.id+' pressure hull at '+[x,y,z,u,t]+' '+hit?.distance);
        }
      }
    }

    for(const line of bladeLines.filter(l=>l.tip===area.tip)){
      const near=line.path.filter(p=>p.y+deck>=area.y-3&&p.y+deck<=area.y+4.24);
      assert.ok(near.length>10);
      for(const p of near){
        const [u]=bladeLocal(area,[p.x,p.z]);
        assert.ok(u-sortingSeam(area)>8.5,line.name+' at '+p.y);
      }
    }
  }
});
