import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {dressCourt} from '../src/court-details.js';
import {finishes} from '../src/interior-finishes.js';
import {floors,innerLane,plots} from '../src/housing-plan.js';
import {interior} from '../src/interior.js';
import {group} from '../src/parts.js';
import {arc,atRing,half,radius,relative} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {resolve,visitorRadius,wallIndex} from '../src/walk.js';

test('the repeated crossway lining stays inside its triangle budget',t=>{
  const root=group('Test crossway'),pose=atRing(0,innerLane+half);
  const length=radius-innerLane-2*half;
  dressCourt(root,finishes(),()=>{},pose,length,innerLane+half,radius-half);
  let triangles=0;
  root.traverse(mesh=>{
    if(mesh.isMesh)triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;
  });
  assert.ok(triangles>0&&triangles<=2200,triangles+' lining triangles per crossway');
  t.diagnostic(triangles+' lining triangles per crossway');
});

test('full-height walking sweeps connect both curved streets on every Habitat floor',t=>{
  const geo=interior(),hull=station();
  const check=indexStructure(geo.root,hull);
  let checked=0;
  assert.equal(plots.length+2,683);
  assert.equal(geo.network.housing.apartments.length+2,683);
  for(const {number,level,y,inner} of floors){
    const nearWall=wallIndex(geo.walls[level]);
    for(const court of [inner[0],inner[5]]){
      const {theta}=court,label='Habitat '+number+' at '+theta.toFixed(2)+'°';
      const pose=atRing(theta,innerLane);
      const transform=new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,y,pose.z);
      const path=[arc(theta-.36,innerLane),arc(theta,innerLane),arc(theta,radius),arc(theta+.36,radius)];
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],delta=b.map((value,k)=>value-a[k]);
        const actual=resolve(a,delta,nearWall(a,delta));
        assert.ok(Math.hypot(actual[0]-b[0],actual[1]-b[1])<.012,label+' collides on leg '+i);
        const [x,z]=relative(pose,a),[u,v]=relative(pose,b);
        const margin=visitorRadius;
        const sweep=clearanceBox(Math.min(x,u)-margin,Math.max(x,u)+margin,.018,2.05,
          Math.min(z,v)-margin,Math.max(z,v)+margin);
        assert.deepEqual(check(transform,sweep),[],label+' standing-height intrusion on leg '+i);
        const count=Math.ceil(Math.hypot(...delta)/.22);
        for(let j=0;j<=count;j++){
          const [p,q]=a.map((value,k)=>value+delta[k]*j/count);
          // The floor under this short route is in the local gallery or
          // transfer-ring benches. A narrow triangle probe includes both.
          const floor=clearanceBox(-.012,.012,-.048,.016,-.012,.012);
          const feet=new Matrix4().makeTranslation(p,y,q);
          assert.ok(check(feet,floor).length,label+' has no rendered floor at '+[p,q]);
          checked++;
        }
      }
    }
  }
  t.diagnostic(checked+' floor samples across ten continuous standing-height sweeps');
});
