import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {midpoint,secondAirlock,suites} from '../src/stage.js';
import {visitorRadius,walker} from '../src/walk.js';
import {around} from './column-survey.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const geo=interior(),root=geo.root,kiosk=root.getObjectByName('East airlock kiosk');
const V=(x,y,z)=>new Vector3(x,y,z);
const toStage=root.matrixWorld.clone().invert();
const center=[12.63537930843707,-0.8186728323699423];
const distance=([a,b],[x,z])=>Math.hypot(x-a,z-b);
const near=(actual,expected,tol)=>assert.ok(Math.abs(actual-expected)<=tol,actual+' vs '+expected);
const local=([x,y,z])=>root.localToWorld(V(x,y,z));

test('the low northwest counter stands separately from the Jumja kiosk',()=>{
  assert.deepEqual(kiosk.position.toArray(),[center[0],0,center[1]]);
  assert.ok(root.getObjectByName('Jumja kiosk'));
  const bounds=new Box3();
  kiosk.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.geometry.computeBoundingBox();
    const basis=toStage.clone().multiply(mesh.matrixWorld);
    bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(basis));
  });
  const [west,north]=[11.869479723374829,-1.5974104046242776],[east,south]=[13.401278893499311,-0.03993526011560694];
  near(bounds.min.x,west,.006);
  near(bounds.max.x,east,.006);
  near(bounds.min.z,north,.006);
  near(bounds.max.z,south,.006);
  assert.ok(bounds.max.y>=1.02&&bounds.max.y<1.25);
  const toStageY=p=>p.applyMatrix4(toStage).y;
  const height=(x,z)=>{
    const ray=new Raycaster(local([x,1.35,z]),V(0,-1,0));
    return toStageY(ray.intersectObject(kiosk)[0].point);
  };
  near(height(12.058008852005534,-0.9983815028901735),1.021,.006);
  near(height(12.215116459197787,-1.2379930635838152),1.15,.01);
  near(height(12.882823789764869,-0.5590936416184972),.137,.006);
  const [x,z]=center,deck=root.getObjectByName('Promenade architecture');
  const floor=new Raycaster(local([x,.04,z]),V(0,-1,0),0,.08).intersectObject(deck)[0];
  assert.ok(floor&&Math.abs(toStageY(floor.point))<.02);
});

test('the kiosk and existing Security return leave a physical gap too tight for a visitor',()=>{
  const walls=geo.walls[0];
  const bollard=walls.find(w=>distance([w.x1,w.z1],center)<.0001&&distance([w.x2,w.z2],center)<.0001);
  const side=walls.find(w=>distance([w.x2,w.z2],secondAirlock[1])<.0001&&w.x1>13&&w.x1<13.2);
  assert.ok(bollard&&side);
  const cut=V(side.x1,0,side.z1),axis=V(side.x2,0,side.z2).sub(cut);
  const from=V(center[0],0,center[1]).sub(cut),t=axis.dot(from)/axis.lengthSq();
  assert.ok(t>0&&t<1);
  const centerline=from.distanceTo(axis.multiplyScalar(t));
  near(centerline-bollard.r,.469,.008);
  assert.ok(centerline-bollard.r-side.r<2*visitorRadius);

  const [x,z]=center,r=bollard.r;
  const limits=clearanceBox(x-3,x+r,.024,1.8,z-3,z+r);
  const nearby=around(root,limits.applyMatrix4(root.matrixWorld));
  const kioskParts=nearby.children.filter(mesh=>mesh.name.startsWith('East airlock kiosk /'));
  assert.ok(kioskParts.length>0);
  const structure=indexStructure(nearby);
  for(let i=-8;i<8;i++){
    const low=i*r/8,high=(i+1)*r/8;
    const span=Math.sqrt(r*r-Math.min(Math.abs(low),Math.abs(high))**2);
    assert.deepEqual(structure(root.matrixWorld,clearanceBox(x-span,x+span,.024,1.19,z+low,z+high),kioskParts),[]);
  }

  const eye=local([10.95,1.64,-2.44]),aim=local([12.26,.87,-1.14]);
  const face=new Raycaster(eye,aim.sub(eye).normalize(),0,3).intersectObject(nearby)[0];
  assert.match(face?.object.name??'',/^East airlock kiosk \/ /);
});

test('the visitor can use the street bypass from Security to the airlock and back',()=>{
  const w=walker(geo),keys=new Set();
  w.jump(9);
  const entrance=midpoint(...suites[1].outline),start=w.point.slice();
  const path=[entrance,[11.03,-1.02],[11.91,-2.03],[14.1,-2.65],[15.985,-1.98],[17.02,-1.02]];
  function follow(points){
    for(const p of points){
      for(let i=0;i<250&&distance(w.point,p)>.009;i++){
        w.update(keys,.045,p);
        assert.equal(w.floor,0);
        assert.ok(distance(w.point,center)>=1.08,'cut into the kiosk clearance at '+w.point);
      }
      assert.ok(distance(w.point,p)<.011,'blocked at '+w.point+' toward '+p);
    }
  }
  follow(path);
  assert.equal(w.place,'Second airlock');
  follow([...path.slice(0,-1).reverse(),start]);
  assert.equal(w.place,'Security office');
});
