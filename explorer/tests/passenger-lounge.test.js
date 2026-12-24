import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {passengerLounge} from '../src/passenger-lounge.js';
import {locate} from '../src/ring-layout.js';
import {frame} from '../src/transport.js';
import {commercialRooms,cutsFor} from '../src/upper-plan.js';
import {resolve,stops,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const facing=new Matrix4();
const ray=new Raycaster();
const down=new Vector3(0,-1,0);

test('all three passenger lounges preserve their Level 6 addresses and doors',()=>{
  assert.equal(commercialRooms.length,47);
  const rooms=commercialRooms.filter(r=>r.kind==='lounge');
  assert.deepEqual(rooms.map(r=>r.bearing),[30,150,270]);
  for(const [i,room] of rooms.entries()){
    assert.equal(room.id,'Passenger lounge '+(i+1));
    assert.equal(room.level,30);
    assert.equal(room.side,-1);
    assert.equal(room.span,5.8);
    assert.equal(room.depth,14.2);
    assert.deepEqual(stops[185+i].point,locate(room.pose,0,5.61));
    assert.equal(stops[185+i].name,room.id);
    const cut=cutsFor(30).find(slot=>Math.hypot(slot.x-room.pose.x,slot.z-room.pose.z-frame.radius)<.001);
    assert.equal(cut.width,1.51);
  }
});

test('the lounge loop clears the real fittings, headroom and floor in both directions',()=>{
  const {mesh,walls,path,views}=passengerLounge(finishes());
  const bounds=new Box3().setFromObject(mesh);
  assert.ok(bounds.min.x>=-5.801&&bounds.max.x<=5.801);
  assert.ok(bounds.min.z>=-.001&&bounds.max.z<=14.201);
  assert.ok(bounds.min.y>=-.015&&bounds.max.y<=3.301);
  assert.deepEqual(path[0],[0,-2.4]);
  assert.deepEqual(path.at(-1),path[0]);
  for(const {point,target,pitch} of views){
    assert.ok(path.includes(point));
    assert.ok(pitch<0&&pitch>-.35);
    assert.ok(Math.hypot(point[0]-target[0],point[1]-target[1])>1.5);
  }

  const list=wallList();
  for(const edge of walls)list.add(...edge);
  const detect=indexStructure(mesh);
  for(const route of [path,path.toReversed()]){
    for(let i=1;i<route.length;i++){
      const [x,z]=route[i-1],[u,v]=route[i];
      const count=Math.ceil(Math.hypot(u-x,v-z)/.09);
      for(let j=0;j<count;j++){
        const start=[x+(u-x)*j/count,z+(v-z)*j/count];
        const end=[x+(u-x)*(j+1)/count,z+(v-z)*(j+1)/count];
        const result=resolve(start,[end[0]-start[0],end[1]-start[1]],list.walls);
        assert.ok(Math.hypot(result[0]-end[0],result[1]-end[1])<.001,'controller at '+end);
        const r=visitorRadius;
        const body=clearanceBox(Math.min(start[0],end[0])-r,Math.max(start[0],end[0])+r,.014,2.05,
          Math.min(start[1],end[1])-r,Math.max(start[1],end[1])+r);
        const hits=detect(facing,body,[],1);
        assert.equal(hits.length,0,'route leg '+i+' near '+end+' '+JSON.stringify(hits));
        if(end[1]>.03){
          ray.set(new Vector3(end[0],.08,end[1]),down);
          const hit=ray.intersectObject(mesh)[0];
          assert.ok(hit&&Math.abs(hit.point.y)<.014,'floor near '+end);
        }
      }
    }
  }
});
