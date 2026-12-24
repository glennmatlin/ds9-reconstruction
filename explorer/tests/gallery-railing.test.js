import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Vector3} from 'three';
import {galleryRail} from '../src/gallery-railing.js';
import {finishes} from '../src/interior-finishes.js';
import {galleryHeight} from '../src/transport.js';

test('all three rods meet the same swept supports across the uneven crossbridge angles',()=>{
  const path=[[-12.3,.09],[-8.87,2.84],[-9.25,-2.97],[-10.92,-3.73],[-10.65,-6.19]];
  const marks=[];
  const g=galleryRail(new Group(),finishes(),path,(...row)=>marks.push(row));
  g.updateWorldMatrix(true,true);
  const posts=g.children.filter(o=>o.name==='Swept railing support');
  const rods=g.children.filter(o=>o.name==='Continuous rail');
  assert.equal(rods.length,3*(path.length-1));
  assert.equal(marks.length,path.length-1);
  for(const [i,edge] of marks.entries())assert.deepEqual(edge,[...path[i],...path[i+1],.066]);
  const limits=new Box3().setFromObject(g);
  assert.ok(limits.min.y>3.06&&limits.max.y<4.50);
  for(const h of [.29,.65,1.013]){
    const row=rods.filter(o=>Math.abs(o.position.y-galleryHeight-h)<.001);
    assert.equal(row.length,path.length-1);
    let last;
    for(const [i,rod] of row.entries()){
      const end=rod.geometry.parameters.height/2-.003;
      const point=d=>new Vector3(0,d,0).applyMatrix4(rod.matrixWorld);
      const start=point(end);
      if(last)assert.ok(last.distanceTo(start)<.0001,'broken rail at '+path[i]);
      last=point(-end);
      for(const [p,j] of [[start,i],[last,i+1]]){
        const post=posts.find(o=>Math.hypot(o.position.x-path[j][0],o.position.z-path[j][1])<.001);
        const pin=post.children.find(o=>o.geometry.type==='CylinderGeometry'&&Math.abs(o.position.y-h)<.001);
        assert.ok(p.distanceTo(pin.getWorldPosition(new Vector3()))<.0001,'detached pin at '+path[j]);
      }
    }
  }
});
