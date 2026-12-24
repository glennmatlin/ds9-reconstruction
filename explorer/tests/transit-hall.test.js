import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {station} from '../src/station.js';
import {finishes} from '../src/interior-finishes.js';
import {transitHall} from '../src/transit-hall.js';
import {interior} from '../src/interior.js';
import {transitStops} from '../src/loop-stops.js';
import {inspectionPaths,transit} from '../src/transit-plan.js';
import {locate,ringLevel,deck,relative,spokes} from '../src/ring-layout.js';
import {stops,walker,wallIndex,resolve} from '../src/walk.js';

const model=station(),geometry=interior(),structure=indexStructure(model,geometry.root);
const outside=indexStructure(model),gates=geometry.root.getObjectByName('Docking Ring chamber gates');
const barrels=[],halls=[],decks=[gates];
geometry.network.root.traverse(node=>{
  if(node.name==='Primary transfer barrel')barrels.push(node);
  const hall=node.name==='Transited cargo inspection';
  if(hall)halls.push(node);
  if(hall||node.name==='Passenger deck and junctions'||node.name==='Public passenger lock')decks.push(node);
});
const primaries=spokes.filter(p=>p.primary);
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const trace=new Raycaster();
function aim(point,direction,limit,targets){
  trace.set(point,direction.normalize());trace.far=limit;
  return trace.intersectObjects(targets,true)[0];
}
const down=new Vector3(0,-1,0),treads=[];
gates.traverse(node=>{if(node.name==='Flush lock tread')treads.push(node);});
function supported([x,z]){
  for(const tread of treads)tread.updateWorldMatrix(true,false);
  const hit=aim(new Vector3(x,deck+.12,z),down,.14,decks);
  assert.ok(hit&&Math.abs(hit.point.y-deck)<.009,'No deck at '+[x,z]);
}

test('the three side halls and full-diameter barrels meet the relocated seals inside the hull',()=>{
  assert.equal(halls.length,3);assert.equal(barrels.length,3);
  for(const pose of primaries){
    const basis=new Matrix4().makeRotationY(pose.angle).setPosition(0,deck,0);
    const {left,right,near,far}=transit.hall;
    assert.deepEqual(outside(basis,clearanceBox(left+.02,right-.02,transit.low+.02,transit.high-.02,near+.02,far-.02)),[]);
    const xyz=(x,y=0,z=0)=>new Vector3(x,transit.axis+y,z).applyMatrix4(basis);
    const axis=xyz(1).sub(xyz(0));
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32,dy=Math.cos(a),dz=Math.sin(a);
      const direction=xyz(0,dy,dz).sub(xyz(0));
      for(const x of [transit.mouth-.40,transit.mouth-.22,664.72,665.90,667.11,669.80,671.37,674.24]){
        const hit=aim(xyz(x),direction,7.2,[model,...barrels]);
        assert.ok(hit&&hit.distance>=6.8548&&hit.distance<6.860,pose.theta+'° liner '+x+' / '+i+' hit '+hit?.distance);
      }
      const outer=aim(xyz(669.8,dy*7.88,dz*7.88),direction.clone().negate(),.43,barrels);
      assert.ok(outer&&Math.abs(7.88-outer.distance-7.62)<.005,'outside of barrel');
      const start=transit.mouth-.14,seal=aim(xyz(start,dy*6.77,dz*6.77),axis,14,[model,...barrels]);
      const radial=start+(seal?.distance??0);
      assert.ok(radial>transit.seal-.105&&radial<transit.seal+.10,'uninterrupted sleeve to seal '+i+' '+radial);
    }
  }
});

test('every removable bearing seats on the cylindrical lining',()=>{
  const parts=transitHall(finishes(),()=>{});
  const bearings=parts.children.filter(x=>x.name==='Lock cassette bearing');
  assert.equal(bearings.length,32);
  for(const bearing of bearings){
    const n=new Vector3(0,1,0).applyQuaternion(bearing.quaternion);
    const hit=aim(bearing.position.clone().add(new Vector3(0,deck,0)),n,1,barrels);
    assert.ok(hit&&Math.abs(hit.distance-bearing.scale.y/2)<.00015,'floating support at '+bearing.position.toArray());
  }
});

test('the public floor, desk, two gallery returns and bridge have headroom on every spoke',()=>{
  const person=walker(geometry,model);
  for(const pose of primaries){
    const matrix=new Matrix4().makeRotationY(pose.angle).setPosition(0,deck,0);
    for(const path of inspectionPaths.flatMap(route=>[route,route.toReversed()])){
      const step=stops.length;
      stops.push({name:'Inspection path',level:ringLevel,point:locate(pose,...path[0]),yaw:0});
      try{person.jump(step);}finally{stops.pop();}
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i-1],[u,v]=path[i];
        const end=locate(pose,u,v);
        const frame=matrix.clone().multiply(new Matrix4().makeTranslation(x,0,z)).multiply(new Matrix4().makeRotationY(Math.atan2(z-v,u-x)));
        assert.deepEqual(structure(frame,clearanceBox(-.24,Math.hypot(u-x,v-z)+.24,.021,2.05,-.24,.24),[gates]),[],pose.theta+' walk to '+[u,v]);
        for(let j=0;j<360&&gap(person.point,end)>.01;j++){
          person.update(new Set(['ShiftLeft']),.041,end);
          if(j%3===0)supported(person.point);
        }
        assert.ok(gap(person.point,end)<.01,pose.theta+' blocked toward '+[u,v]+' at '+relative(pose,person.point));
      }
    }
  }
});

test('rails around the open receiving pit also stop the walker',()=>{
  const walls=wallIndex(geometry.walls[ringLevel]);
  for(const basis of primaries){
    for(const [a,b] of [[[655.70,10.2],[657.60,10.2]],[[661.85,17.11],[660.05,17.11]],
      [[658.8,14.15],[658.8,12.60]],[[658.8,14.85],[658.8,16.47]],
      [[658.8,8.05],[658.8,9.69]],[[658.8,19.85],[658.8,18.18]]]){
      const p=locate(basis,...a),q=locate(basis,...b),d=q.map((x,i)=>x-p[i]);
      const stopped=resolve(p,d,walls(p,d));
      assert.ok(gap(stopped,q)>.49&&gap(stopped,p)>.06,'unconvincing rail '+basis.theta+' '+a);
      supported(stopped);
    }
  }
});

test('the bridge sign hangs from the roof and reads from either side',()=>{
  const hall=transitHall(finishes(),()=>{});
  const hangers=hall.children.filter(p=>p.name==='Bridge sign hanger');
  assert.equal(hangers.length,2);
  const sign=hall.getObjectByName('PASSENGER BRIDGE');
  assert.deepEqual(sign.children.filter(p=>p.name==='Sign face').map(p=>p.rotation.y),[0,Math.PI]);
  for(const hanger of hangers){
    assert.ok(Math.abs(hanger.position.y+hanger.scale.y/2-transit.high)<1e-6);
    assert.ok(hanger.position.y-hanger.scale.y/2<sign.position.y+.307);
    assert.ok(Math.abs(hanger.position.x-sign.position.x)<1.93);
    assert.equal(hanger.position.z,sign.position.z);
  }
});

test('the desk sign and both cradle stacks share the frame at phone and desktop widths',()=>{
  const person=walker(geometry,model);
  for(const [w,h] of [[390,844],[320,568],[1920,1080]]){
    person.resize(w,h);
    for(const [i,marks] of [[1,[[659.67,2.93,4.96]]],[5,[[656.45,1.1,24.75],[660.57,1.1,24.75]]]]){
      person.jump(stops.indexOf(transitStops[i]));
      for(const [x,y,z] of marks){
        const p=new Vector3(x,deck+y,z).project(person.camera);
        assert.ok(p.z>-1&&p.z<1&&Math.abs(p.x)<.94&&Math.abs(p.y)<.94,
          transitStops[i].name+' at '+w+' misses '+[x,y,z]+' at '+p.toArray());
      }
    }
  }
});

test('each inspection bookmark opens on the deck with a sightline into its own hall',()=>{
  const person=walker(geometry,model);
  for(const [i,stop] of transitStops.entries()){
    person.jump(stops.indexOf(stop));
    assert.equal(person.place,['Transit hall','Transit hall','Loading gallery','Docking lock','Passenger bridge','Transit hall'][i]);
    const origin=person.camera.position;
    assert.ok(Math.abs(origin.y-2.20)<.002);
    supported(stop.point);
    const view=aim(origin,person.camera.getWorldDirection(new Vector3()),52,[model,geometry.root]);
    assert.ok(view&&view.distance>1.1,stop.name+' blocked at '+view?.distance);
  }
});
