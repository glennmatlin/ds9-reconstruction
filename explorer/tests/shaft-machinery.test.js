import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Vector3} from 'three';
import {vessel} from '../src/consumable-vessels.js';
import {finishes} from '../src/interior-finishes.js';
import {shaftMachinery,shaftRoles} from '../src/shaft-machinery.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes();
const identity=new Matrix4();
const avatar=.24;
const decks=Array.from({length:19},(_,i)=>i+18);
const body='Polysteel vessel shell';

function distance(x,z,[a,b,c,d]){
  const dx=c-a,dz=d-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a-t*dx,z-b-t*dz);
}

function polygons(walls){
  const result=[];
  let polygon=[];
  for(const edge of walls){
    polygon.push(edge);
    const [x,z]=polygon[0];
    if(Math.hypot(edge[2]-x,edge[3]-z)>1e-7)continue;
    assert.ok(polygon.length>=3);
    result.push(polygon);
    polygon=[];
  }
  assert.equal(polygon.length,0,'unterminated collision outline');
  return result;
}

function covers(x,z,edges){
  let inside=false;
  for(const edge of edges){
    const [a,b,c,d,r]=edge;
    if(distance(x,z,edge)<=r+.001)return true;
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside;
  }
  return inside;
}

function survey(name,path,walls,mesh){
  const collide=indexStructure(mesh);
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i];
    const count=Math.ceil(Math.hypot(u-x,v-z)/.13);
    for(let j=0;j<count;j++){
      const a=x+(u-x)*j/count,b=z+(v-z)*j/count;
      const c=x+(u-x)*(j+1)/count,d=z+(v-z)*(j+1)/count;
      const keepOut=clearanceBox(Math.min(a,c)-avatar,Math.max(a,c)+avatar,.005,2.04,
        Math.min(b,d)-avatar,Math.max(b,d)+avatar);
      const hits=collide(identity,keepOut,[],1);
      assert.equal(hits.length,0,name+' hits the walker on leg '+i+' '+JSON.stringify(hits));
      for(const [p,q] of [[a,b],[c,d]]){
        assert.ok(walls.every(edge=>distance(p,q,edge)>avatar+edge[4]+.067),
          name+' wall clearance on leg '+i+' at '+[p,q]);
      }
    }
  }
}

function bottleShell(mesh){
  return mesh.children.find(node=>node.material?.name===body);
}

test('19 machinery rooms fit their shell and have a continuous route to every viewing point',()=>{
  assert.deepEqual(Object.keys(shaftRoles).map(Number),decks);
  const standardShell=bottleShell(vessel(m,'air').mesh);
  const reference=new Box3().setFromObject(standardShell);
  const point=new Vector3();
  let reserveCount=0;
  for(const n of decks){
    const {mesh,walls,path,views}=shaftMachinery(m,n);
    const label=n+' '+shaftRoles[n];
    const collision=polygons(walls);
    assert.equal(collision.length,4,label+' equipment and reserve collision outlines');
    assert.deepEqual(path[0],[0,1.22]);
    assert.deepEqual(path.at(-1),path[0]);
    for(const view of views){
      assert.ok(path.some(p=>p[0]===view.point[0]&&p[1]===view.point[1]),label+' '+view.name);
      assert.ok(view.target.every(Number.isFinite)&&Number.isFinite(view.pitch));
    }
    const bounds=new Box3().setFromObject(mesh);
    assert.ok(bounds.min.x> -6.10+.23&&bounds.max.x<6.10-.23,label+' side clearance');
    assert.ok(bounds.min.z>1.65&&bounds.max.z<8.15-.23,label+' entrance and back clearance');
    assert.ok(bounds.min.y>=-.001&&bounds.max.y<=3.55,label+' height envelope');
    mesh.updateWorldMatrix(true,true);
    mesh.traverse(part=>{
      if(!part.isMesh)return;
      const {position}=part.geometry.attributes;
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld);
        if(point.y>2.04)continue;
        assert.ok(collision.some(edges=>covers(point.x,point.z,edges)),
          label+' uncovered mesh '+part.material.name+' at '+point.toArray().map(a=>a.toFixed(3)));
      }
    });
    survey(label,[[0,-.35],...path],walls,mesh);

    const reserves=bottleShell(mesh),{position}=reserves.geometry.attributes;
    const ranges=[new Box3(),new Box3()];
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i);
      ranges[point.z<4.34?0:1].expandByPoint(point);
    }
    assert.equal(reserves.geometry.index.count,2*standardShell.geometry.index.count,label+' shell triangles');
    for(const range of ranges){
      const size=range.getSize(new Vector3()),expected=reference.getSize(new Vector3());
      assert.ok(Math.abs(size.x-expected.z)<.001&&Math.abs(size.z-expected.x)<.001&&
        Math.abs(size.y-expected.y)<.001,label+' standard reserve dimensions');
      reserveCount++;
    }
  }
  assert.equal(reserveCount,38);
});
