import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {materials} from '../src/station.js';
import {collar} from '../src/launch-roof.js';
import {landings} from '../src/hangar-layout.js';
import {box,group} from '../src/parts.js';
import {omitEnclosedBoxFaces} from '../src/hidden-box-faces.js';

function directMeshes(frame){
  return frame.children.filter(o=>o.isMesh);
}

function corners(mesh,offset){
  const {geometry:g}=mesh;
  return [0,1,2].map(j=>new T.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(offset+j)));
}

function triangleKey(mesh,offset){
  const {geometry:g}=mesh;
  return [0,1,2].map(j=>{
    const id=g.index.getX(offset+j);
    return Object.entries(g.attributes).map(([name,a])=>
      name+'='+Array.from(a.array.subarray(id*a.itemSize,(id+1)*a.itemSize)).join(',')).join('/');
  }).join('|');
}

function sourceBoxes(meshes){
  const boxes=[];
  for(const mesh of meshes){
    const {index,attributes:{position}}=mesh.geometry;
    assert.equal(index.count%36,0);
    for(let start=0;start<index.count;start+=36){
      const points=Array.from({length:36},(_,j)=>
        new T.Vector3().fromBufferAttribute(position,index.getX(start+j)));
      const bounds=new T.Box3().setFromPoints(points);
      assert.ok(bounds.getSize(new T.Vector3()).toArray().every(n=>n>0));
      for(const p of points)for(const k of ['x','y','z'])
        assert.ok(p[k]===bounds.min[k]||p[k]===bounds.max[k]);
      boxes.push({mesh,start,bounds});
    }
  }
  return boxes;
}

function rigBounds(meshes){
  const b=new T.Box3();
  for(const mesh of meshes){
    const position=mesh.geometry.attributes.position;
    for(const i of mesh.geometry.index.array)
      b.expandByPoint(new T.Vector3().fromBufferAttribute(position,i));
  }
  return b;
}

function checkAssembly(before,after,expected){
  const source=directMeshes(before),compact=directMeshes(after);
  const concealed=source.filter(o=>o.name.endsWith('dorsal coaming / Window light'));
  assert.equal(compact.length,source.length-concealed.length);
  assert.ok(compact.every(o=>o.geometry.index.count>0));
  assert.deepEqual(compact.map(o=>o.name),source.filter(o=>!concealed.includes(o)).map(o=>o.name));
  const boxes=sourceBoxes(source);
  const originalBounds=rigBounds(source),updatedBounds=rigBounds(compact);
  assert.deepEqual(updatedBounds,originalBounds);
  let removed=0,minMargin=Infinity;
  for(const mesh of source){
    const wanted=new Map();
    const candidate=compact.find(o=>o.name===mesh.name);
    if(concealed.includes(mesh)){
      assert.equal(candidate,undefined);
      assert.equal(mesh.geometry.index.count,14*36);
    }else{
      assert.ok(candidate);
      assert.equal(candidate.material.name,mesh.material.name);
      assert.equal(candidate.material.color.getHex(),mesh.material.color.getHex());
      assert.equal(candidate.material.roughness,mesh.material.roughness);
      assert.equal(candidate.material.metalness,mesh.material.metalness);
      assert.equal(candidate.material.emissiveIntensity,mesh.material.emissiveIntensity);
      assert.equal(candidate.material.emissive.getHex(),mesh.material.emissive.getHex());
      assert.deepEqual(candidate.position,mesh.position);
      assert.deepEqual(candidate.rotation.toArray(),mesh.rotation.toArray());
      assert.deepEqual(Object.keys(candidate.geometry.attributes),Object.keys(mesh.geometry.attributes));
      for(let j=0;j<candidate.geometry.index.count;j+=3){
        const key=triangleKey(candidate,j);
        wanted.set(key,(wanted.get(key)??0)+1);
      }
    }
    for(let j=0;j<mesh.geometry.index.count;j+=3){
      const key=triangleKey(mesh,j),count=wanted.get(key)??0;
      if(count>0){
        if(count===1)wanted.delete(key);else wanted.set(key,count-1);
        continue;
      }
      const points=corners(mesh,j);
      let best=-Infinity;
      for(const {mesh:owner,start,bounds} of boxes){
        if(owner===mesh&&start===Math.floor(j/36)*36)continue;
        const mat=owner.material;
        if(mat.transparent||mat.opacity!==1||mat.alphaTest||mat.alphaMap)continue;
        const margin=Math.min(...points.flatMap(p=>['x','y','z'].flatMap(k=>
          [p[k]-bounds.min[k],bounds.max[k]-p[k]])));
        best=Math.max(best,margin);
      }
      // The reduced-profile scaling and saved 32-bit vertices still leave
      // each discarded triangle strictly within one original opaque solid.
      assert.ok(best>0.00004,JSON.stringify({name:mesh.name,j,points,best}));
      minMargin=Math.min(minMargin,best);
      removed++;
    }
    assert.equal(wanted.size,0,'New or changed visible face geometry in '+mesh.name);
  }
  assert.equal(removed,expected);
  return {removed,minMargin};
}

function compareOutsideRays(a,b){
  // All geometry remains local in each rigid frame. Use equivalent world
  // matrices and inspect the six directions from outside its solid bounds.
  a.position.set(0,0,0);a.rotation.set(0,0,0);
  b.position.set(0,0,0);b.rotation.set(0,0,0);
  a.updateWorldMatrix(false,true);b.updateWorldMatrix(false,true);
  const before=directMeshes(a),after=directMeshes(b),bounds=rigBounds(before);
  const ray=new T.Raycaster(),keys=['x','y','z'];
  let checks=0;
  for(const axis of keys)for(const sign of [-1,1]){
    const [u,v]=keys.filter(k=>k!==axis);
    for(const x of [.03,.23,.51,.83,.97])for(const y of [.04,.27,.49,.79,.96]){
      const origin=new T.Vector3(),direction=new T.Vector3();
      origin[axis]=(sign>0?bounds.max[axis]:bounds.min[axis])+sign*2;
      origin[u]=T.MathUtils.lerp(bounds.min[u],bounds.max[u],x);
      origin[v]=T.MathUtils.lerp(bounds.min[v],bounds.max[v],y);
      direction[axis]=-sign;
      ray.set(origin,direction);
      const p=ray.intersectObjects(before)[0],q=ray.intersectObjects(after)[0];
      assert.equal(Boolean(q),Boolean(p));
      if(p){
        assert.ok(Math.abs(p.distance-q.distance)<1e-6);
        assert.equal(p.object.material.name,q.object.material.name);
        checks++;
      }
    }
  }
  return checks;
}

test('the compact bay covers remove only actual enclosed box triangles in each rigid component',t=>{
  const m=materials();
  let removed=0,minimum=Infinity,rays=0;
  for(const {pose,letter} of landings){
    for(const moving of [false,true]){
      const before=collar(m,pose,letter,moving,true,false);
      const after=collar(m,pose,letter,moving,true,true);
      const result=checkAssembly(before,after,448);
      minimum=Math.min(minimum,result.minMargin);
      if(moving)removed+=result.removed;
      // Rays use the rigid frame and each pressure leaf separately. The
      // source closure and all outer solid surfaces must be identical.
      rays+=compareOutsideRays(before,after);
      const x=before.children.find(o=>o.isGroup),y=after.children.find(o=>o.isGroup);
      assert.equal(x.children.length,4);
      assert.equal(y.children.length,4);
      for(const [i,a] of x.children.entries()){
        const b=y.children[i];
        const check=checkAssembly(a,b,52);
        if(moving)removed+=check.removed;
        minimum=Math.min(minimum,check.minMargin);
        rays+=compareOutsideRays(a,b);
      }
    }
  }
  assert.equal(removed,3936);
  assert.ok(rays>6000);
  t.diagnostic(JSON.stringify({testedBays:6,removed,minimumMarginMetres:minimum,firstHits:rays}));
});

test('the enclosure check keeps protruding faces and requires an opaque closed support',()=>{
  const m=materials();
  const root=group('Contact witnesses');
  const carrier=box(root,m.hull,0,0,0,3,3,3);
  const insert=box(root,m.dark,0,0,1.51,1,1,1);
  const baseline=insert.geometry.index.count;
  assert.equal(omitEnclosedBoxFaces(root),2);
  assert.equal(insert.geometry.index.count,baseline-6);
  assert.equal(carrier.geometry.index.count,36);
  const transparent=group('Glass witnesses');
  box(transparent,new T.MeshStandardMaterial({transparent:true,opacity:.4}),0,0,0,3,3,3);
  const under=box(transparent,m.dark,0,0,0,1,1,1);
  assert.equal(omitEnclosedBoxFaces(transparent),0);
  assert.equal(under.geometry.index.count,36);
});
