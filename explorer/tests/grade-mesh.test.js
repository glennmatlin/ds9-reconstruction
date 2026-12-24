import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferGeometry,Float32BufferAttribute,InterleavedBuffer,InterleavedBufferAttribute,Mesh,Vector3} from 'three';
import {gradeMesh} from '../src/grade-mesh.js';

const near=(a,b,tol=.000002)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
const xyz=(attribute,i)=>new Vector3().fromBufferAttribute(attribute,i);
const vectorNear=(a,b)=>a.toArray().forEach((v,i)=>near(v,b.getComponent(i)));
function geometry(points,normals){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('normal',new Float32BufferAttribute(normals,3));
  return g;
}

test('grading a shared mesh preserves the source, indexed seams, material groups and draw range',()=>{
  const flat=geometry([-1,0,-1,1,0,-1,1,0,1,-1,0,1],[0,1,0,0,1,0,0,1,0,0,1,0]);
  flat.setIndex([0,2,1,0,3,2]);
  flat.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  flat.setAttribute('uv2',new Float32BufferAttribute([1,1,2,1,2,2,1,2],2));
  flat.setAttribute('color',new Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));
  flat.addGroup(0,3,5);
  flat.addGroup(3,3,2);
  flat.setDrawRange(3,3);
  flat.computeBoundingBox();
  const moved=new Mesh(flat),other=new Mesh(flat);
  moved.rotation.y=.6;
  moved.position.set(5,3,4);
  moved.scale.set(2,3,2);
  assert.equal(gradeMesh(moved,[[-2,0],[0,0],[2,1],[4,2]]),moved);
  const g=moved.geometry,{position,normal,uv,uv2,color}=g.attributes;
  assert.notEqual(g,flat);
  assert.equal(other.geometry,flat);
  assert.equal(flat.boundingBox.max.y,0);
  assert.equal(flat.attributes.position.getY(2),0);
  near(moved.rotation.y,.6);
  assert.deepEqual(moved.position.toArray(),[5,3,4]);
  assert.deepEqual(moved.scale.toArray(),[2,3,2]);
  assert.deepEqual(g.groups,[{start:0,count:9,materialIndex:5},{start:9,count:9,materialIndex:2}]);
  assert.deepEqual(g.drawRange,{start:9,count:9});
  near(g.boundingBox.max.y,.5);
  assert.ok(g.boundingSphere.radius>=Math.SQRT2);
  const hinges=[];
  for(let i=0;i<position.count;i++){
    const {x,y,z}=xyz(position,i);
    near(y,Math.max(x,0)/2);
    near(uv.getX(i),(x+1)/2);
    near(uv.getY(i),(z+1)/2);
    near(uv2.getX(i),1+uv.getX(i));
    near(uv2.getY(i),1+uv.getY(i));
    near(color.getX(i),uv.getX(i));
    near(color.getY(i),uv.getY(i));
    if(x===0&&z===0)hinges.push(i);
  }
  assert.equal(hinges.length,2,'shared diagonal is welded within each slope');
  const normals=hinges.map(i=>normal.getX(i)).sort((a,b)=>a-b);
  near(normals[0],-1/Math.sqrt(5));
  near(normals[1],0);
  let area=0;
  for(let i=0;i<g.index.count;i+=3){
    const [a,b,c]=Array.from({length:3},(_,j)=>xyz(position,g.index.getX(i+j)));
    const cross=b.clone().sub(a).cross(c.clone().sub(a));
    assert.ok(cross.y>0);
    assert.ok(Math.min(a.x,b.x,c.x)>=0||Math.max(a.x,b.x,c.x)<=0);
    area+=cross.y/2;
  }
  near(area,4);
});

test('a rotated, offset grade clips a long nonindexed interleaved triangle at each slope break',()=>{
  const [dx,dz,offset]=[.6,-.8,.375],normal=new Vector3(.2,.9,.1).normalize();
  const points=[[-2,-.5],[3,-.5],[.2,1.15]];
  const data=points.flatMap(([u,w])=>[dx*(u-offset)-dz*w,.17*u,dz*(u-offset)+dx*w,...normal.toArray(),u,w]);
  const packed=new InterleavedBuffer(new Float32Array(data),8),g=new BufferGeometry();
  g.setAttribute('position',new InterleavedBufferAttribute(packed,3,0));
  g.setAttribute('normal',new InterleavedBufferAttribute(packed,3,3));
  g.setAttribute('uv',new InterleavedBufferAttribute(packed,2,6));
  const mesh=new Mesh(g),profile=[[-1,0],[0,1],[1.5,1],[2,-.1]];
  gradeMesh(mesh,profile,[dx,dz,offset]);
  const out=mesh.geometry,{position,uv}=out.attributes;
  const project=({x,z})=>dx*x+dz*z+offset;
  const grade=u=>u<=-1?0:u<=0?u+1:u<=1.5?1:u<=2?1-2.2*(u-1.5):-.1;
  let area=0;
  for(let i=0;i<out.index.count;i+=3){
    const ids=Array.from({length:3},(_,j)=>out.index.getX(i+j)),vertices=ids.map(j=>xyz(position,j));
    const u=vertices.map(project),mean=u.reduce((a,b)=>a+b)/3;
    for(const [cut] of profile)assert.ok(!(Math.min(...u)<cut-.000001&&Math.max(...u)>cut+.000001));
    const slope=mean<-1||mean>2?0:mean<0?1:mean>1.5?-2.2:0;
    const expected=new Vector3(normal.x-dx*slope*normal.y,normal.y,normal.z-dz*slope*normal.y).normalize();
    const [a,b,c]=vertices,cross=b.clone().sub(a).cross(c.clone().sub(a));
    assert.ok(cross.y<0,'triangle winding');
    area-=cross.y/2;
    for(const [j,id] of ids.entries()){
      const {x,y,z}=vertices[j];
      near(y,.17*u[j]+grade(u[j]));
      near(uv.getX(id),u[j]);
      near(uv.getY(id),-dz*x+dx*z);
      vectorNear(xyz(out.attributes.normal,id),expected);
    }
  }
  near(area,5*1.65/2);
  assert.equal(out.index.count/3,9);
});

test('collinear profile knots add no splits and endpoints get the normals of their face side',()=>{
  const g=geometry([0,0,0,2,0,1,3,0,0,0,0,0,0,0,-1,3,0,0],
    [0,1,0,0,1,0,0,1,0,0,0,1,0,0,1,0,0,1]);
  const mesh=new Mesh(g);
  gradeMesh(mesh,[[0,0],[1,.1],[2,.2],[3,.3]]);
  const {position,normal}=mesh.geometry.attributes;
  assert.equal(mesh.geometry.index.count,6);
  assert.equal(position.count,6,'original hard edges remain distinct');
  for(let i=0;i<6;i++)near(position.getY(i),.1*position.getX(i));
  for(let i=0;i<3;i++)vectorNear(xyz(normal,i),new Vector3(-.1,1,0).normalize());
  for(let i=3;i<6;i++)vectorNear(xyz(normal,i),new Vector3(0,0,1));
});

test('coincident cut points leave a complete surface without zero-area triangles',()=>{
  const g=geometry([-1,0,0,0,0,1,1,0,0,0,0,-1],
    [0,1,0,0,1,0,0,1,0,0,1,0]);
  g.setIndex([0,1,2,0,2,3,0,0,1]);
  const mesh=new Mesh(g);
  gradeMesh(mesh,[[0,0],[1,1]]);
  const {position}=mesh.geometry.attributes,ids=mesh.geometry.index.array;
  assert.equal(ids.length,12);
  let area=0;
  for(let i=0;i<ids.length;i+=3){
    const a=xyz(position,ids[i]),b=xyz(position,ids[i+1]),c=xyz(position,ids[i+2]);
    const cross=b.sub(a).cross(c.sub(a));
    assert.ok(cross.y>0);
    area+=cross.y/2;
  }
  near(area,2);
});

test('large meshes and profiles retain all vertices and use 32-bit indices',()=>{
  const size=70002,points=new Float32Array(size*3),normals=new Float32Array(size*3);
  for(let i=0;i<size;i+=3){
    const b=i*3;
    points.set([.2,0,i,.2,0,i+1,.3,0,i],b);
    normals[b+1]=normals[b+4]=normals[b+7]=1;
  }
  const mesh=new Mesh(geometry(points,normals));
  const profile=Array.from({length:20000},(_,i)=>[i*.125,i*.03125]);
  gradeMesh(mesh,profile);
  const {index,attributes:{position}}=mesh.geometry;
  assert.ok(index.array instanceof Uint32Array);
  assert.equal(index.count,size);
  assert.equal(index.getX(index.count-1),size-1);
  near(position.getY(size-1),.075);
  near(mesh.geometry.boundingBox.max.y,.075);
});
