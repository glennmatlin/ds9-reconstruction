import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,MathUtils,Matrix4,Raycaster,Vector3} from 'three';
import {galleries} from '../src/courts.js';
import {floors} from '../src/housing-plan.js';
import {finishes} from '../src/interior-finishes.js';
import {atRing,deck,locate} from '../src/ring-layout.js';
import {buildTrunkGates,trunkGateCuts} from '../src/trunk-gates.js';
import {throat,trunkAxes,trunkDepth,trunkHatches,trunks} from '../src/trunk-plan.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),network=new Group(),doors=[],circuits=new Map(),lists=new Map();
network.position.y=deck;
for(const area of floors.filter(({level})=>trunks.some(trunk=>trunk.level===level))){
  const g=new Group(),list=wallList();
  network.add(g);
  g.position.y=area.y-deck;
  galleries(g,m,list.add,area);
  circuits.set(area.level,g);
  lists.set(area.level,list);
}
const walls=Object.fromEntries([...lists].map(([level,list])=>[level,list.add]));
buildTrunkGates(network,m,walls,doors);
network.updateMatrixWorld(true);

const ray=new Raycaster();
const V=(...p)=>new Vector3(...p);
const up=V(0,1,0);
const radius=visitorRadius;

function near(a,b,tolerance=.001){
  assert.ok(Math.abs(a-b)<tolerance,a+' should equal '+b);
}

function gateAt({area,theta,level}){
  const name='Level '+area.number+' access hatch '+theta+'°';
  const gate=network.getObjectByName(name);
  const door=doors.find(d=>d.name===name);
  assert.ok(gate&&door);
  const pose=atRing(theta,throat);
  return {area,gate,level,door,pose};
}

function oriented(pose,y){
  return new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,y,pose.z);
}

function shot(pose,y,x,z,dx,dy,dz,far,roots){
  const [u,v]=locate(pose,x,z);
  const direction=V(dx,dy,dz).applyAxisAngle(up,pose.angle).normalize();
  ray.set(V(u,y,v),direction);
  ray.near=.0001;ray.far=far;
  return ray.intersectObjects(roots)[0];
}

function inGateBounds(frame,root){
  const inverse=frame.clone().invert(),bounds=new Box3();
  root.updateWorldMatrix(true,true);
  root.traverse(part=>{
    if(!part.isMesh)return;
    if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
    bounds.union(part.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(part.matrixWorld)));
  });
  return bounds;
}

test('only Levels 14 and 12 get three gates each, at the established outward throat datum',()=>{
  assert.equal(doors.length,6);
  assert.equal(new Set(doors.map(door=>door.name)).size,6);
  for(const {number,level} of floors){
    const cuts=trunkGateCuts(level);
    assert.deepEqual(cuts.map(({theta})=>theta),[14,12].includes(number)?trunkAxes:[]);
    for(const cut of cuts)assert.equal(cut.side,1);
  }
  for(const layout of trunkHatches){
    const {area,pose,gate,door}=gateAt(layout);
    const origin=gate.getWorldPosition(V());
    near(origin.y,area.y);
    near(Math.hypot(origin.x,origin.z),274.4);
    assert.equal(door.level,area.level);
    assert.ok(door.near(locate(pose,0,-1.81))&&door.near(locate(pose,0,1.24)));
    assert.equal(door.near(locate(pose,2.02,-.36)),false);
    const [x1,z1,x2,z2]=[door.gap.x1,door.gap.z1,door.gap.x2,door.gap.z2];
    near(Math.hypot(x2-x1,z2-z1),1.30);
  }
});

test('each physical leaf seals its own hatch and parks in an empty pocket below the Habitat roof',()=>{
  for(const layout of trunkHatches){
    const {area,pose,gate,door}=gateAt(layout);
    const [frame,leaf]=gate.children;
    const other=doors.find(d=>d!==door&&d.level===door.level);
    const basis=oriented(pose,area.y);
    const solid=indexStructure(frame,circuits.get(area.level));
    door.move(0);other.move(0);
    gate.updateWorldMatrix(true,true);
    const closed=shot(pose,area.y+.90,0,-.54,0,0,1,.71,[gate]);
    assert.ok(closed?.object.parent===leaf,door.name+" blocks via "+closed?.object.name);
    for(const t of [0,.07,.24,.45,.67,.84,1]){
      door.move(t);
      const swept=inGateBounds(basis,leaf).expandByScalar(-.001);
      assert.deepEqual(solid(basis,swept,[],3),[],door.name+' pocket at '+t);
    }
    const parked=inGateBounds(basis,leaf);
    assert.ok(parked.min.y>1.40&&parked.max.y<2.90);
    assert.ok(parked.max.z<-.08,'moving panel enters the stationary sleeve');
    assert.equal(shot(pose,area.y+1.39,0,-.54,0,0,1,.71,[gate]),undefined);
    assert.equal(network.getObjectByName(other.name).children[1].position.y,0);
  }
});

test('all six open throats clear the crouched body and retain their floor, head and neighboring wall planes',t=>{
  let samples=0;
  for(const layout of trunkHatches){
    const {area,pose,level,gate,door}=gateAt(layout);
    const circuit=circuits.get(level),basis=oriented(pose,area.y);
    const roots=[gate,circuit];
    door.move(1);
    const scan=indexStructure(...roots);
    const left=shot(pose,area.y+.95,0,-.19,-1,0,0,.85,roots);
    const right=shot(pose,area.y+.95,0,-.19,1,0,0,.85,roots);
    near(left?.distance,.65);
    near(right?.distance,.65);
    const roof=shot(pose,area.y+.73,0,.064,0,1,0,.85,roots);
    near(roof?.point.y-area.y,1.40);
    for(const x of [-1.27,1.27]){
      assert.ok(shot(pose,area.y+.90,x,-.63,0,0,1,.85,roots),door.name+' lost its flank wall');
    }
    function bodyHeight(p){
      return MathUtils.lerp(2.05,1.22,MathUtils.smoothstep(trunkDepth(area,p),-1.70,-.32));
    }
    for(const u of [-.22,0,.22])for(const direction of [-1,1]){
      const a=direction>0?-2.35:.102,b=direction>0?.102:-2.35;
      const steps=Math.ceil(Math.abs(b-a)/.069);
      for(let i=0;i<steps;i++){
        const from=a+(b-a)*i/steps,to=a+(b-a)*(i+1)/steps;
        const start=locate(pose,u,from),end=locate(pose,u,to);
        const result=resolve(start,end.map((p,k)=>p-start[k]),lists.get(level).walls);
        assert.ok(Math.hypot(result[0]-end[0],result[1]-end[1])<.001,door.name+' blocked at '+[u,to]);
        const body=clearanceBox(u-radius,u+radius,.011,Math.max(bodyHeight(start),bodyHeight(end)),
          Math.min(from,to)-radius,Math.max(from,to)+radius);
        assert.deepEqual(scan(basis,body,[],3),[],door.name+' geometry crosses '+[u,to]);
        const floor=shot(pose,area.y+.052,u,to,0,-1,0,.077,roots);
        assert.ok(floor&&Math.abs(floor.point.y-area.y)<.011,door.name+' floor seam at '+[u,to]);
        samples++;
      }
    }
  }
  t.diagnostic(samples+' samples through the actual Habitat approach and six shutter sills');
});
