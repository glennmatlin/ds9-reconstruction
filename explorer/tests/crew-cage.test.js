import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {bladeLines} from '../src/blade-guides.js';
import {bladeButton,bladeButtonHit} from '../src/blade-panel.js';
import {buildCrewCage} from '../src/crew-cage.js';
import {transitCar} from '../src/express.js';
import {finishes} from '../src/interior-finishes.js';
import {lines} from '../src/pylon-layout.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),cageName='Personnel open-cage turbolift';
const V=(...values)=>new Vector3(...values),identity=new Matrix4();
const ray=new Raycaster();
function hits(mesh,origin,direction,far){
  ray.set(origin,direction);ray.far=far;
  return ray.intersectObject(mesh,true);
}

test('the open crew platform keeps standing space, a flush sill and side sightlines',t=>{
  const root=new Group(),cage=buildCrewCage(root,m);
  root.updateMatrixWorld(true);
  const check=indexStructure(cage);
  assert.deepEqual(check(identity,clearanceBox(-.75,.75,.012,2.05,-.76,.78)),[]);
  assert.deepEqual(check(identity,clearanceBox(-.24,.24,.012,2.05,.78,1.421)),[]);
  for(const z of [-.80,-.57,-.30,0,.32,.57,.88])for(const s of [-1,1]){
    assert.deepEqual(hits(cage,V(0,1.64,z),V(s,0,0),1.55),[],'Side sightline '+[s,z]);
  }
  for(const s of [-1,1]){
    const handrail=hits(cage,V(0,1.052,0),V(s,0,0),1.55)[0];
    assert.ok(handrail&&Math.abs(handrail.point.x-s*1.247)<.05);
  }
  for(const [x,z] of [[0,1.419],[.82,1.419],[-.82,.86],[.79,-.76],[0,0]]){
    const floor=hits(cage,V(x,.041,z),V(0,-1,0),.05)[0];
    assert.ok(floor&&Math.abs(floor.point.y)<.006001,'Floor at '+[x,z]);
  }
  const bounds=new Box3().setFromObject(cage,true);
  assert.ok(bounds.min.x>=-1.415&&bounds.max.x<=1.415);
  assert.ok(bounds.min.z>=-1.425&&Math.abs(bounds.max.z-1.420)<1e-6);
  assert.ok(Math.abs(bounds.min.y+.15)<1e-6&&Math.abs(bounds.max.y-2.65)<1e-6);
  const copy=buildCrewCage(new Group(),m);
  assert.ok(cage.children.every((part,i)=>part.geometry===copy.children[i].geometry));
  const triangles=cage.children.reduce((total,part)=>total+part.geometry.index.count/3,0);
  assert.ok(cage.children.length<=8&&triangles<2600);
  t.diagnostic(cage.children.length+' draws, '+triangles+' triangles and 1.68 m open side sightlines');
});

test('only the six crew cars carry the cage and the real deck keys and shutters work',()=>{
  let crewCount=0;
  const cars=[...bladeLines,lines[0]].map(line=>transitCar(new Group(),m,line,()=>()=>{}));
  for(const car of cars){
    const {body,line}=car,crew=line.kind==='blade'&&line.type==='crew';
    const cage=body.getObjectByName(cageName);
    assert.equal(Boolean(cage),crew,line.name);
    if(!crew)continue;
    crewCount++;
    const stop=line.stops[0];
    car.draw(stop.center,0,1);
    body.updateWorldMatrix(true,true);
    const shutters=body.children.filter(o=>o.name==='Express sliding shutter');
    assert.deepEqual(shutters.map(o=>o.position.x),[-1.245,1.245]);
    for(let i=0;i<42;i++){
      const key=bladeButton(i,line),origin=V(key.x,key.y,.1).applyMatrix4(body.matrixWorld);
      const direction=V(0,0,-1).transformDirection(body.matrixWorld);
      const hit=hits(body,origin,direction,1.5)[0];
      assert.ok(hit,line.name+' deck '+key.number);
      const {x,y,z}=body.worldToLocal(hit.point.clone());
      assert.equal(bladeButtonHit(x,y,z,line),i,line.name+' deck '+key.number);
    }
    car.draw(stop.center,0,0);
    assert.deepEqual(shutters.map(o=>o.position.x),[-.4,.4]);
  }
  assert.equal(crewCount,6);
});
