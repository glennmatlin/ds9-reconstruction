import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {floorGrid} from '../src/map.js';
import {resolve,stops,walker,wallIndex} from '../src/walk.js';
import {berthX,deck,doorX,locate,radius,relative,ringLevel,spokes} from '../src/ring-layout.js';
import {bayApproach,circuitPath,circuits,coreRadius,dockingRadius} from '../src/ring-plan.js';
import {bayOffset,landings} from '../src/hangar-layout.js';
import {secondaryPorts} from '../src/port-layout.js';

const model=interior();
const walls=model.walls[ringLevel];
const floor=floorGrid(ringLevel,walls);
const nearWall=wallIndex(walls);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const length=path=>path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0);
const precision=.10;

function* samples(path,spacing){
  yield path[0];
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],count=Math.ceil(distance(path[i-1],path[i])/spacing);
    for(let j=1;j<=count;j++)yield [x+(a-x)*j/count,z+(b-z)*j/count];
  }
}

function reachable(label,path){
  let count=0;
  for(const point of samples(path,precision)){
    const cell=floor.index(point);
    assert.equal(floor.cells[cell],2,
      label+' does not reach the decimetre cell at '+point.map(x=>x.toFixed(3)).join(', '));
    assert.ok(distance(point,floor.position(cell))<=Math.SQRT2*.051,
      label+' was checked at the wrong grid scale');
    count++;
  }
  return count;
}

// Independently check the rendered deck at each handoff and at regular
// intervals. Bounds select the nearby mesh batches without naming any parts.
function floorProbe(root){
  const tile=16,bin=n=>Math.floor(n/tile),buckets=new Map(),key=(i,j)=>i+4096*j;
  root.updateWorldMatrix(true,true);
  const raised=new Map();
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.092);
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.name==='Flush lock tread'){
      const door=model.roomDoors.find(d=>d.name===mesh.parent.name);
      assert.ok(door?.pairedWith,mesh.parent.name);
      raised.set(door,mesh);
      return;
    }
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const bound=new Box3().copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    if(bound.min.y>deck+.046||bound.max.y<deck-.046)return;
    for(let j=bin(bound.min.z);j<=bin(bound.max.z);j++){
      for(let i=bin(bound.min.x);i<=bin(bound.max.x);i++){
        const k=key(i,j);
        if(!buckets.has(k))buckets.set(k,[]);
        buckets.get(k).push(mesh);
      }
    }
  });
  assert.equal(raised.size,24);
  return (label,point)=>{
    const [x,z]=floor.position(floor.index(point));
    ray.ray.origin.set(x,deck+.046,z);
    const result=ray.intersectObjects(buckets.get(key(bin(x),bin(z)))??[],false);
    // The closed tread sits below the walkable datum. Only raise the one
    // at this crossing, then restore the chamber before probing the next.
    for(const [door,tread] of raised)if(door.near([x,z])){
      door.move(1);tread.updateWorldMatrix(true,false);
      try{ray.intersectObject(tread,false,result);}
      finally{door.move(0);tread.updateWorldMatrix(true,false);}
    }
    assert.ok(result.some(hit=>hit.face&&Math.abs(hit.face.normal.y)>.71),
      'No rendered floor at '+label+' '+[x,z]);
  };
}
const supported=floorProbe(model.network.root);

function proveSeal(label,pose,end){
  const stop=locate(pose,end-.76,0);
  const beyond=locate(pose,end+.31,0);
  assert.notEqual(floor.cells[floor.index(beyond)],2,label+' leaks beyond its seal');
  const delta=locate(pose,.92,0).map((v,i)=>v-locate(pose,0,0)[i]);
  const blocked=resolve(stop,delta,nearWall(stop,delta));
  const [distanceAlong,sideways]=relative(pose,blocked);
  assert.ok(distanceAlong>=end-.77&&distanceAlong<end-.48&&Math.abs(sideways)<.01,
    label+' does not stop the visitor at its seal: '+[distanceAlong,sideways]);
  supported(label,stop);
}

test('all three circuits close on one flood at decimetre scale',t=>{
  assert.equal(floor.leak,false,'Level 4 reaches the outside of its navigation grid');
  assert.ok(floor.pending.length>3000000,'The flood missed portions of the connected rings');
  for(const circuit of circuits){
    const path=circuitPath(circuit);
    assert.deepEqual(path.at(0),path.at(-1));
    const count=reachable(circuit.name,path);
    for(const point of samples(path,10))supported(circuit.name,point);
    t.diagnostic(circuit.name+' '+length(path).toFixed(2)+' m, '+count+' center samples');
  }
});

test('all six spokes meet their circuits, including three main seals and lounges',t=>{
  for(const spoke of spokes){
    const label='Spoke '+spoke.theta+' degrees';
    const radii=spoke.primary?[coreRadius,radius,dockingRadius,doorX-.45-.76]:[coreRadius,radius];
    const path=radii.map(r=>locate(spoke,r,0));
    reachable(label,path);
    for(const point of samples(path,16))supported(label,point);
    if(spoke.primary){
      proveSeal(label,spoke,doorX-.45);
      const lounge=[[berthX,0],[berthX,-3.69],[berthX,-11.84]].map(([u,d])=>locate(spoke,u,d));
      reachable(label+' lounge access',lounge);
      for(const point of samples(lounge,2.3))supported(label+' lounge',point);
    }
    t.diagnostic(label+' '+length(path).toFixed(2)+' m');
  }
});

test('nine auxiliary spurs reach their sealed ends from the docking circuit',t=>{
  assert.equal(secondaryPorts.length,9);
  for(const port of secondaryPorts){
    const angle=(360-port.theta)%360,label='Secondary bearing '+angle+' degrees';
    const path=[dockingRadius,port.end-.76].map(r=>locate(port,r,0));
    reachable(label,path);
    for(const point of samples(path,5))supported(label,point);
    proveSeal(label,port,port.end);
    t.diagnostic(label+' '+length(path).toFixed(2)+' m');
  }
});

test('all six landing-bay approaches reach the perimeter inside the doorway',t=>{
  const room=circuit=>circuit.r===radius;
  const nodes=circuits.find(room).nodes.filter(node=>node.stop);
  assert.deepEqual(nodes.map(node=>node.stop.letter),landings.map(stop=>stop.letter));
  for(const node of nodes){
    const {bank,count}=bayApproach(node);
    const {letter,pose}=node.stop,label='Bay '+letter;
    const path=[locate(node.pose,radius,0),...Array.from({length:count+1},(_,i)=>bank(i,0)),
      locate(pose,-16.65,bayOffset),locate(pose,-16.65,13.35)];
    reachable(label,path);
    for(const point of samples(path,2))supported(label,point);
    t.diagnostic(label+' '+length(path).toFixed(2)+' m to the perimeter');
  }
});

test('the assembled walker completes every centerline turn on all three circuits',t=>{
  const visitor=walker(model,station());
  const start=stops.findIndex(stop=>stop.level===ringLevel&&distance(stop.point,[104,0])<.01);
  assert.ok(start>=0,'The east radial entry stop is missing');
  const keys=new Set(['ShiftLeft']),dt=.28;
  function advance(label,point){
    const max=Math.ceil(distance(visitor.point,point)/(3.45*dt))+8;
    for(let i=0;i<max&&distance(visitor.point,point)>.052;i++)visitor.update(keys,dt,point);
    assert.ok(distance(visitor.point,point)<=.052,
      label+' stopped at '+visitor.point+' before '+point);
    assert.equal(visitor.floor,ringLevel);
  }
  for(const circuit of circuits){
    visitor.jump(start);
    const first=circuit.nodes[0],path=circuitPath(circuit);
    assert.equal(first.theta,0);
    advance(circuit.name+' radial approach',locate(first.pose,first.rin,0));
    for(const [i,point] of path.entries())advance(circuit.name+' turn '+i,point);
    assert.ok(distance(visitor.point,path[0])<=.052,circuit.name+' did not make a full loop');
    t.diagnostic(circuit.name+' completed '+path.length+' centerline waypoints');
  }
});
