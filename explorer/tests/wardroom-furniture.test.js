import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {bayFront} from '../src/five-bay.js';
import {finishes} from '../src/interior-finishes.js';
import {rear,tableCenter} from '../src/wardroom-plan.js';
import {wardroomTable} from '../src/wardroom-table.js';
import {buildWardroom} from '../src/wardroom.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),furniture=new Group();
wardroomTable(furniture,m,()=>{});
furniture.updateWorldMatrix(true,true);
const [table,...chairs]=furniture.children;
const approx=(a,b,tol=.005)=>assert.ok(Math.abs(a-b)<tol,a+' versus '+b);

test('the full-length table keeps fourteen original high-back seats physically clear',()=>{
  const bounds=new Box3().setFromObject(table,true);
  approx(bounds.max.x-bounds.min.x,9.60);
  approx((bounds.min.z+bounds.max.z)/2,tableCenter);
  const probe=indexStructure(table);
  assert.equal(chairs.length,14);
  assert.equal(chairs.filter(chair=>chair.position.z<tableCenter).length,7);
  for(const chair of chairs){
    assert.deepEqual(chair.scale.toArray(),[1,1,1]);
    const box=new Box3().setFromObject(chair,true);
    assert.ok(box.min.x> -4.90&&box.max.x<4.90);
    approx(box.min.y,0);
    approx(box.max.y,1.314);
    // The front of each cushion tucks under the cantilevered table, but
    // its molded arms, spindle and controls occupy separate volumes.
    chair.traverse(part=>{
      if(!part.isMesh)return;
      part.geometry.computeBoundingBox();
      assert.deepEqual(probe(part.matrixWorld,part.geometry.boundingBox.clone().expandByScalar(-.001)),[],
        'table overlaps chair at '+chair.position.toArray());
    });
  }
});

test('both furniture aisles retain 0.60 m at the worst measured wall finishes',()=>{
  for(const chair of chairs){
    const box=new Box3().setFromObject(chair,true);
    const nearestAxis=box.min.x*box.max.x<=0?0:Math.min(Math.abs(box.min.x),Math.abs(box.max.x));
    const farthestAxis=Math.max(Math.abs(box.min.x),Math.abs(box.max.x));
    const lower=rear(nearestAxis)+.210,upper=bayFront(farthestAxis)-.215;
    if(chair.position.z<tableCenter){
      assert.ok(box.min.z-lower>=.60,'rear aisle width at '+chair.position.x);
      assert.ok(25.70-lower>=visitorRadius&&box.min.z-25.70>=visitorRadius);
    }else{
      assert.ok(upper-box.max.z>=.60,'window aisle width at '+chair.position.x);
      assert.ok(upper-28.72>=visitorRadius&&28.72-box.max.z>=visitorRadius);
    }
  }
});

test('both long aisles and the tapered turns clear the assembled room in either direction',()=>{
  const edges=wallList(),doors=[];
  const room=buildWardroom(m,edges.add,doors);
  for(const door of doors)door.move(1);
  room.updateWorldMatrix(true,true);
  const scan=indexStructure(room),identity=new Matrix4();
  const width=visitorRadius;
  const route=[[-5.42,25.70],[5.42,25.70],[5.42,28.64],[4.90,28.72],
    [-4.90,28.72],[-5.42,28.64],[-5.42,25.70]];
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  for(const points of [route,route.toReversed()])for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],dx=u-x,dz=v-z;
    const reached=resolve([x,z],[dx,dz],edges.walls);
    approx(reached[0],u);approx(reached[1],v);
  }
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[u,v]=route[i],dx=u-x,dz=v-z;
    const intervals=Math.ceil(Math.hypot(dx,dz)/.075);
    for(let j=0;j<=intervals;j++){
      const a=x+dx*j/intervals,b=z+dz*j/intervals;
      assert.deepEqual(scan(identity,clearanceBox(a-width,a+width,.046,2.05,b-width,b+width)),[],
        'standing aisle at '+[a,b]);
      for(const off of [-width,0,width]){
        ray.set(new Vector3(a,.045,b+off),down);ray.far=.085;
        const [floor]=ray.intersectObject(room);
        assert.ok(floor&&Math.abs(floor.point.y)<.023,'floor seam at '+[a,b+off]);
      }
    }
  }
});
