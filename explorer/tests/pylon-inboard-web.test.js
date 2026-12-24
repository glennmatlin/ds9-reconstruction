import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';

const stock=materials();
const model=buildPylons(stock,{pocketDetail:'preview',fitRootCladding:true});
model.updateMatrixWorld(true);
const first=model.getObjectByName('Upper docking pylon 1');
const named=(blade,name)=>blade.children.filter(obj=>obj.name===name);
const web='Inboard root web',cast='Rounded pylon pocket casting';

test('all twelve inboard webs point out from the closed casting and share their rail geometry',()=>{
  for(const blade of model.children.flatMap(axis=>axis.children)){
    for(const name of [web,cast,'Flared pylon foot','Tapered curved hull']){
      const meshes=named(blade,name),original=named(first,name);
      assert.equal(meshes.length,original.length);
      for(const [i,part] of meshes.entries())assert.equal(part.geometry,original[i].geometry);
    }
    for(const mesh of named(blade,web)){
      const {index,attributes:{position,normal}}=mesh.geometry;
      const point=i=>new Vector3().fromBufferAttribute(position,index.getX(i));
      const origin=point(0);
      let volume=0;
      for(let i=0;i<index.count;i+=3){
        const [a,b,c]=[0,1,2].map(j=>point(i+j).sub(origin));
        volume+=a.dot(b.clone().cross(c))/6;
        const face=b.sub(a).cross(c.sub(a)).normalize();
        for(let j=0;j<3;j++){
          const n=new Vector3().fromBufferAttribute(normal,index.getX(i+j));
          assert.ok(n.dot(face)>.9999);
        }
      }
      assert.ok(volume>0,'inward web on '+blade.name);
    }
  }
});

test('the compact paired rails keep both feet embedded and their crests exposed across the bend',t=>{
  const ray=new Raycaster();
  let foot=Infinity,crown=Infinity,count=0;
  for(const [i,sign] of [-1,1].entries()){
    const support=[named(first,web)[i],named(first,'Flared pylon foot')[i],named(first,'Tapered curved hull')[0]];
    const strip=named(first,cast)[i];
    const {groups,index,attributes:{position}}=strip.geometry;
    const group=groups.find(g=>g.materialIndex===2);
    assert.equal(strip.material[group.materialIndex],stock.hull);
    const ids=[...new Set(index.array.slice(group.start,group.start+group.count))].sort((a,b)=>a-b);
    const points=ids.map(k=>new Vector3().fromBufferAttribute(position,k));
    const n=new Vector3(-.32,0,sign*Math.sqrt(1-.32**2));
    const split=points.findIndex((p,k)=>k>0&&p.y<points[k-1].y);
    assert.ok(split>0&&split%3===0);
    for(const lane of [points.slice(0,split),points.slice(split)]){
      const start=lane[0].y,end=lane.at(-1).y;
      for(let k=0;k<lane.length-3;k+=3){
        for(const d of [0,.1,.25,.5,.75,.9,1])for(const j of [0,1,2]){
          const p=lane[k+j].clone().lerp(lane[k+j+3],d);
          if(j===1&&Math.min(p.y-start,end-p.y)<5)continue;
          ray.set(p.clone().addScaledVector(n,50),n.clone().negate());
          const hit=ray.intersectObjects(support,false)[0];
          assert.ok(hit,'missing shoulder seat');
          if(j===1)crown=Math.min(crown,hit.distance-50);
          else foot=Math.min(foot,50-hit.distance);
          count++;
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({count,foot,crown}));
  assert.ok(foot>.1 && crown>.50);
});
