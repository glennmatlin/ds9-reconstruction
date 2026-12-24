import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Box3,BufferGeometry,Euler,Float32BufferAttribute,Matrix4,Mesh,MeshBasicMaterial,
  Raycaster,Vector3,
} from 'three';
import {carve} from '../src/passages.js';

const vertices=[[0,0,0],[12,0,0],[0,12,0]];
const surfaceNormals=[
  new Vector3(.09,.22,1).normalize(),
  new Vector3(.21,-.17,1).normalize(),
  new Vector3(-.24,.10,1).normalize(),
];
const box=(x,y,w,h)=>new Box3(new Vector3(x,y,-1),new Vector3(w,h,1));

function fixture(frame=new Matrix4(),reverse=false){
  const toLocal=frame.clone().invert();
  const position=vertices.map(xyz=>new Vector3(...xyz).applyMatrix4(toLocal).toArray());
  const normals=surfaceNormals.map(n=>n.clone().transformDirection(toLocal).toArray());
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(position.flat(),3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normals.flat(),3));
  geometry.setIndex(reverse?[0,2,1]:[0,1,2]);
  geometry.computeBoundingBox();
  return geometry;
}

function read(geometry,frame=new Matrix4(),reverse=false){
  const positions=geometry.attributes.position,normals=geometry.attributes.normal;
  const index=geometry.index.array;
  const points=Array.from({length:positions.count},(_,i)=>{
    const p=new Vector3().fromBufferAttribute(positions,i).applyMatrix4(frame);
    assert.ok(Math.abs(p.z)<3e-6, 'face left the source plane');
    assert.ok(p.x>=-3e-6 && p.y>=-3e-6 && p.x+p.y<=12+3e-6,'face extends beyond the source');
    const u=p.x/12,v=p.y/12;
    const normal=surfaceNormals[0].clone().multiplyScalar(1-u-v)
      .addScaledVector(surfaceNormals[1],u).addScaledVector(surfaceNormals[2],v).normalize();
    const actual=new Vector3().fromBufferAttribute(normals,i).transformDirection(frame);
    assert.ok(actual.distanceTo(normal)<2e-6,'normal differs from interpolation on the source');
    return p;
  });
  let area=0;
  for(let j=0;j<index.length;j+=3){
    const [a,b,c]=index.slice(j,j+3);
    const nz=points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).z;
    assert.ok(reverse?nz<0:nz>0,'changed winding or degenerate face');
    area+=Math.abs(nz)/2;
  }
  return area;
}

function samples(geometry,bounds,frame=new Matrix4(),reverse=false){
  const mesh=new Mesh(geometry,new MeshBasicMaterial());
  mesh.matrix.copy(frame);
  mesh.matrixAutoUpdate=false;
  mesh.updateMatrixWorld(true);
  const from=reverse?-1:1;
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,-from));
  for(let i=0;i<31;i++){
    for(let j=0;j<31;j++){
      const x=.137+.38*i,y=.279+.38*j;
      ray.ray.origin.set(x,y,from*2);
      const retained=x+y<12 && !bounds.containsPoint(new Vector3(x,y,0));
      assert.equal(ray.intersectObject(mesh).length>0,retained,'unexpected coverage at '+[x,y]);
    }
  }
  // Test both sides of each cut edge, where snapping can leave tiny gaps.
  const {min,max}=bounds;
  const tolerance=.0002;
  for(let i=0;i<2;i++){
    const key=i?'x':'y',other=i?'y':'x';
    for(const edge of [min[key],max[key]]){
      for(const direction of [-1,1]){
        for(const t of [.19,.43,.67,.83]){
          const along=min[other]+(max[other]-min[other])*t;
          const p=new Vector3();
          p[key]=edge+tolerance*direction;
          p[other]=along;
          if(p.x<=tolerance||p.y<=tolerance||p.x+p.y>=12-tolerance)continue;
          const retained=!bounds.containsPoint(p);
          p.z=from*2;
          ray.ray.origin.copy(p);
          assert.equal(ray.intersectObject(mesh).length>0,retained,'gap or overlap at '+p.toArray());
        }
      }
    }
  }
}

test('misses and zero-area contacts retain the original buffers',()=>{
  for(const bounds of [box(8,8,10,10),box(6,6,10,10),box(2,-2,4,0)]){
    const geometry=fixture();
    const {position,normal}=geometry.attributes;
    const {index,boundingBox}=geometry;
    carve(geometry,new Matrix4(),bounds);
    assert.equal(geometry.attributes.position,position);
    assert.equal(geometry.attributes.normal,normal);
    assert.equal(geometry.index,index);
    assert.equal(geometry.boundingBox,boundingBox);
  }
});

for(const [name,bounds,expectedArea,faceCount] of [
  ['interior aperture',box(2,2,4,4),68,7],
  ['edge notch',box(-1,2,4,4),64,5],
  ['corner cut',box(-1,-1,3,3),63,3],
  ['a split into two pieces',box(3,-1,4,13),63.5,3],
  ['aperture touching one point on the outline',box(4,4,6,6),68],
  ['complete cover',box(-1,-1,13,13),0,0],
]){
  test(name+' retains the expected area, boundary and winding',()=>{
    const geometry=fixture();
    carve(geometry,new Matrix4(),bounds);
    if(faceCount!==undefined)assert.equal(geometry.index.count/3,faceCount);
    assert.ok(Math.abs(read(geometry)-expectedArea)<1e-8);
    samples(geometry,bounds);
  });
}

test('an oblique passage preserves coverage and smooth normals in component coordinates',()=>{
  const frame=new Matrix4().makeRotationFromEuler(new Euler(.42,Math.PI/3,-.17));
  frame.setPosition(9,14,-3);
  const bounds=box(2,2,4,4);
  const geometry=fixture(frame,true);
  const repeat=geometry.clone();
  for(const piece of [geometry,repeat])carve(piece,frame,bounds);
  assert.equal(geometry.index.count/3,7);
  assert.ok(Math.abs(read(geometry,frame,true)-68)<2e-5);
  assert.deepEqual(geometry.index.array,repeat.index.array);
  assert.deepEqual(geometry.attributes.position.array,repeat.attributes.position.array);
  assert.deepEqual(geometry.attributes.normal.array,repeat.attributes.normal.array);
  samples(geometry,bounds,frame,true);
});
