import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {clinicAnnex,clinicOutline} from '../src/clinic-annex.js';
import {clinicGate,clinicRoute,clinicStarts,clinicVisit} from '../src/clinic-visit.js';
import {interior} from '../src/interior.js';
import {finishes} from '../src/interior-finishes.js';
import {station} from '../src/station.js';
import {resolve,stops,wallIndex} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const geo=interior(), hull=station();
const wing=geo.root.getObjectByName('Infirmary treatment wing');
const exam=geo.root.getObjectByName('Infirmary');
assert.ok(wing&&exam);
for(const door of geo.roomDoors)door.move?.(1);
geo.root.updateWorldMatrix(true,true);
const world=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(geo.root.matrixWorld);
const direct=(x,y,z)=>new Vector3(x,y,z).transformDirection(geo.root.matrixWorld);
const ray=new Raycaster();

test('the added three-bed chamber, overhead frame and research work surfaces are real geometry',()=>{
  const reference=clinicAnnex(new Group(),finishes(),()=>{},()=>{});
  for(const name of ['Surgical biobed','Intensive-care biobed','Observation biobed',
    'Octagonal surgical ceiling frame','Intensive-care observation divider',
    'Intensive-care monitor','Diagnostic and research center','Lab optical reader']){
    const part=reference.getObjectByName(name);
    assert.ok(part,name);
    assert.ok(!new Box3().setFromObject(part,true).isEmpty(),name);
  }
  const position=reference.getObjectByName('Surgical biobed').position;
  const referenceHeight=new Box3().setFromObject(reference,true).max.y;
  assert.ok(position.x<-20.5&&position.z>4.45);
  assert.ok(referenceHeight<=3.22);
});

test('annex roof and finished wall courses fit inside the complete pressure shell and neighboring rooms',t=>{
  const structure=indexStructure(hull,geo.root);
  const keep=[wing,exam], part=geo.root.matrixWorld;
  let min=Infinity, checked=0;
  for(let x=-27.8;x< -16.57;x+=.40){
    const a=x+.4, zs=[];
    for(const [i,p] of clinicOutline.entries()){
      const q=clinicOutline[(i+1)%clinicOutline.length];
      if(p[0]>=x&&p[0]<=a)zs.push(p[1]);
      for(const edge of [x,a]){
        if((p[0]<edge)===(q[0]<edge))continue;
        zs.push(p[1]+(q[1]-p[1])*(edge-p[0])/(q[0]-p[0]));
      }
    }
    if(!zs.length)continue;
    const range=[Math.min(...zs)-.12,Math.max(...zs)+.12];
    assert.ok(range[0]>=1.88);
    const envelope=clearanceBox(x,a,-.161,3.221,...range);
    const crossings=structure(part,envelope,keep);
    assert.deepEqual(crossings,[],JSON.stringify({x,range,crossings}));
    const xmid=(x+a)/2;
    ray.set(world(xmid,3.22,range[1]),direct(0,0,1));ray.far=15;
    const hit=ray.intersectObject(hull,true)[0];
    assert.ok(hit&&hit.distance>.20,JSON.stringify({xmid,range,hit:hit?.distance}));
    min=Math.min(min,hit.distance);checked++;
  }
  assert.ok(checked>=27);
  t.diagnostic('Minimum forward roof clearance at sampled strips '+min.toFixed(2)+' m');
});

test('the original Infirmary stop reaches all three fitted spaces and returns on the installed deck',t=>{
  const {start,steps}=clinicVisit(stops), initial=stops[start];
  assert.equal(initial.name,'Infirmary');
  assert.deepEqual(initial.point,[-10.72,3.72]);
  const path=steps.flatMap(({point})=>point?[point]:[]);
  assert.deepEqual(path.at(0),initial.point);
  assert.deepEqual(path.at(-1),initial.point);
  assert.deepEqual(path.slice(1,clinicRoute.length+1),clinicRoute);
  const normal=new Vector3(...clinicGate[0],0).distanceTo(new Vector3(...clinicGate[1],0));
  assert.ok(normal>1.40);
  const nearby=wallIndex(geo.walls[0]), rooms=[wing,exam];
  let samples=0;
  for(const [i,to] of path.slice(1).entries()){
    const from=path[i];
    const motion=to.map((v,k)=>v-from[k]), result=resolve(from,motion,nearby(from,motion));
    assert.ok(Math.hypot(result[0]-to[0],result[1]-to[1])<.001,JSON.stringify({from,to,result}));
    const n=Math.max(1,Math.ceil(Math.hypot(...motion)/.10));
    for(let j=1;j<=n;j++){
      const [x,z]=from.map((v,k)=>v+motion[k]*j/n);
      const eye=world(x,.047,z);
      ray.set(eye,direct(0,-1,0));ray.far=.091;
      assert.ok(ray.intersectObjects(rooms,true).length,[x,z]);
      ray.set(eye,direct(0,1,0));ray.far=2.05-.047;
      assert.equal(ray.intersectObjects(rooms,true).length,0,[x,z]);
      samples++;
    }
  }
  for(const {name,point,yaw,pitch} of clinicStarts){
    assert.ok(path.includes(point),name);
    ray.set(world(point[0],1.64,point[1]),direct(
      -Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch),
    ));ray.far=3.30;
    const hit=ray.intersectObject(wing,true)[0];
    assert.ok(hit?.distance>.40,name);
    if(!name.endsWith('research'))assert.equal(hit.object.material.name,'Infirmary blue upholstery',name);
  }
  t.diagnostic(samples+' walked floor and 2.05 m headroom checks');
});
