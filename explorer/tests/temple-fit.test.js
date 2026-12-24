import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {templeRoom} from '../src/temple.js';
import {finishes} from '../src/interior-finishes.js';
import {lowerEdge,inRoom,temple,templeFace} from '../src/stage.js';
import {slab} from '../src/parts.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const near=(a,b,tolerance=.005)=>assert.ok(Math.abs(a-b)<tolerance,`${a} versus ${b}`);

function model(){
  const geometry=new Group(),ground=wallList(),m=finishes();
  const room=templeRoom(m,ground.add);
  const [a,b]=lowerEdge.slice(3,5);
  slab(geometry,m.deck,[[a[0]-.5,2.37],[b[0]+.5,2.37],b,a],-.09,.18);
  geometry.add(room);
  geometry.updateWorldMatrix(true,true);
  const at=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(room.matrixWorld);
  const point=(x,z)=>{
    const v=at(x,0,z);
    return [v.x,v.z];
  };
  return {geometry,room,at,point,walls:ground.walls};
}

test('the temple fits the splayed scenic face and stepped backing in the working layout',()=>{
  const {room,point}=model();
  assert.deepEqual(temple.slice(0,2),lowerEdge.slice(3,5));
  assert.deepEqual(templeFace,[[-4.399013001383126,4.752295953757226],[-1.0997532503457814,5.311389595375723]]);
  near(room.position.x,-2.7494);
  near(room.position.z,5.0318);
  near(room.rotation.y,-.1679);
  const bounds=new Box3().setFromObject(room,true);
  near(bounds.max.y,3.22);
  assert.ok(bounds.min.x>-4.83&&bounds.max.x<.10);
  assert.ok(bounds.max.z<7.02);
  for(const d of [-.58,.62])assert.ok(inRoom(point(0,d),temple));
});

test('the clipped circular doorway preserves a level 2.05 m standing opening',()=>{
  const {room,at}=model();
  function cast(x,y,a,b){
    const p=at(x,y,a),q=at(x,y,b);
    return new Raycaster(p,q.sub(p).normalize(),.001,Math.abs(a-b)).intersectObject(room)[0];
  }
  for(const y of [.035,1.64,2.05]){
    for(const x of [-visitorRadius,0,visitorRadius]){
      assert.equal(cast(x,y,-.38,.37),undefined);
    }
  }
  for(const s of [-1,1]){
    assert.ok(cast(s*.80,.04,-.38,.37));
    assert.ok(cast(s*1.12,1.64,-.38,.37));
  }
  assert.ok(cast(0,2.208,-.38,.37));
  const inner=cast(-.64,1.64,-1.45,1.50);
  assert.ok(inner&&inner.distance>2.37&&inner.distance<2.70);
});

test('a standing visitor can reach the sanctuary and walk back along the same deck',()=>{
  const {geometry,room,point,at,walls}=model();
  const scan=indexStructure(room),r=visitorRadius;
  assert.deepEqual(scan(room.matrixWorld,clearanceBox(-r,r,.025,2.075,-1.32,.625+r)),[]);
  const route=[[-1.95,2.5],[-2.05,4.2],point(0,-.70),point(0,.62)];
  for(const path of [route,route.toReversed()]){
    for(const [i,[x,z]] of path.slice(0,-1).entries()){
      const [u,v]=path[i+1];
      const [a,b]=resolve([x,z],[u-x,v-z],walls);
      near(a,u);
      near(b,v);
    }
  }
  const down=new Vector3(0,-1,0);
  for(const x of [-r,0,r]){
    for(let i=0;i<=35;i++){
      const z=-1.28+i*.056;
      const ray=new Raycaster(at(x,.037,z),down,.001,.094);
      const floor=ray.intersectObject(geometry)[0];
      assert.ok(floor,`missing floor at ${x}, ${z}`);
      near(floor.point.y,0,.009);
    }
  }
});
