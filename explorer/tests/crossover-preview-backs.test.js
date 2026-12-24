import assert from 'node:assert/strict';
import {Box3,BufferGeometry,Float32BufferAttribute,Group,Mesh,Ray,Raycaster,Triangle,Vector3} from 'three';
import test from 'node:test';
import {buildBridges} from '../src/bridges.js';
import {heightAt,hullGrade} from '../src/elevations.js';
import {gradeMesh} from '../src/grade-mesh.js';
import {openPassages} from '../src/passages.js';
import {materials} from '../src/station.js';

test('the preview only omits backs enclosed by the crossover after all cuts and grading',()=>{
  const palette = materials();
  const stock = buildBridges(palette), preview = buildBridges(palette, {omitSeatedFaces: true});
  const supports = new Group(), omitted = new Group();
  supports.name = omitted.name = 'Crossovers';
  stock.updateWorldMatrix(true, true);
  const counts = {lamp: 0, equipment: 0};
  const faces = [];
  function worldTriangles(mesh){
    const {geometry:{index,attributes:{position}}} = mesh;
    const ids = index?.array ?? Array.from({length:position.count}, (_, i) => i);
    const objects = [];
    for (let i=0; i<ids.length; i+=3){
      const xyz = [0,1,2].map(j => new Vector3().fromBufferAttribute(position, ids[i+j]).applyMatrix4(mesh.matrixWorld));
      objects.push({xyz, box: new Box3().setFromPoints(xyz), triangle: new Triangle(...xyz)});
    }
    return objects;
  }
  for (const [a,arm] of stock.children.entries()){
    const twin = preview.children[a];
    assert.equal(arm.children.length, twin.children.length);
    if (!arm.name.startsWith('Crossover ')) continue;
    const stockSupports = {
      lamp: arm.children[0],
      equipment: arm.children.filter(m=>m.geometry?.type==='ExtrudeGeometry'&&m.material.name==='Recess'),
    };
    const cloned = {};
    const group = new Group();
    group.quaternion.copy(arm.quaternion);
    supports.add(group);
    for(const [name,list] of Object.entries(stockSupports)){
      cloned[name] = [list].flat().map(original=>{
        const item = original.clone();
        item.geometry = original.geometry.clone();
        if(!item.geometry.index) item.geometry.setIndex(Array.from({length:item.geometry.attributes.position.count},(_,i)=>i));
        group.add(item);
        return item;
      });
    }
    const vertices = [], normals = [];
    for (const [i,mesh] of arm.children.entries()){
      const sample = twin.children[i];
      if (mesh.geometry?.index?.count===sample.geometry?.index?.count) continue;
      const name = mesh.scale.x === 3.4?'lamp':'equipment';
      assert.equal(mesh.geometry.type, 'BoxGeometry');
      assert.equal(sample.geometry.type, 'BoxGeometry');
      for (const key of ['position','normal','uv']) assert.deepEqual(mesh.geometry.attributes[key].array, sample.geometry.attributes[key].array);
      const unchanged = new Set();
      const ids = sample.geometry.index.array;
      for (let j=0; j<ids.length;j+=3) unchanged.add(ids.slice(j,j+3).join(','));
      const {geometry:{index,attributes:{position,normal}}}=mesh;
      for (let j=0;j<index.count;j+=3){
        const triangle = index.array.slice(j,j+3);
        if (unchanged.delete(triangle.join(','))) continue;
        counts[name]++;
        for(const v of triangle){
          vertices.push(...new Vector3().fromBufferAttribute(position,v).applyMatrix4(mesh.matrix).toArray());
          normals.push(...new Vector3().fromBufferAttribute(normal,v).toArray());
        }
        const graded = Array.from(triangle,v=>{
          const p=new Vector3().fromBufferAttribute(position,v).applyMatrix4(mesh.matrix);
          p.y+=heightAt(hullGrade,p.x);
          return p.applyMatrix4(arm.matrixWorld);
        });
        const axis=new Vector3(0,name==='lamp'?0:1,name==='lamp'?1:0).transformDirection(arm.matrixWorld);
        faces.push({name, shell:cloned[name], graded, axis});
      }
      assert.equal(unchanged.size,0);
    }
    const removed=new BufferGeometry();
    removed.setAttribute('position',new Float32BufferAttribute(vertices,3));
    removed.setAttribute('normal',new Float32BufferAttribute(normals,3));
    removed.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
    const mesh = new Mesh(removed,palette.hull);
    mesh.quaternion.copy(arm.quaternion);
    omitted.add(mesh);
  }
  assert.deepEqual(counts,{lamp:600,equipment:204});
  const preCut = omitted.children.map(m=>m.geometry.attributes.position.array);
  openPassages(omitted);
  assert.deepEqual(omitted.children.map(m=>m.geometry.attributes.position.array), preCut);
  openPassages(supports);
  for(const arm of supports.children)for(const mesh of arm.children)gradeMesh(mesh,hullGrade);
  supports.updateWorldMatrix(true,true);
  const boundaries=new Map(supports.children.flatMap(arm=>arm.children).map(m=>[m,worldTriangles(m)]));
  const ray=new Raycaster(), along=new Ray(), vector=new Vector3(), collision=new Vector3();
  const thresholds={lamp:Infinity,equipment:Infinity};
  function crosses(edges, triangle){
    for (const [i,a] of edges.entries()){
      const b=edges[(i+1)%edges.length],length=vector.subVectors(b,a).length();
      along.set(a,vector.divideScalar(length));
      const point=along.intersectTriangle(triangle.a,triangle.b,triangle.c,false,collision);
      if(point&&point.distanceTo(a)<length+1e-5)return true;
    }
    return false;
  }
  for(const {name,shell,graded,axis} of faces){
    const center = new Vector3().add(graded[0]).add(graded[1]).add(graded[2]).divideScalar(3);
    const box=new Box3().setFromPoints(graded);
    const triangle=new Triangle(...graded);
    const enclosing=shell.find(mesh=>[-1,1].every(sign=>{
      ray.set(center,axis.clone().multiplyScalar(sign));
      const hits=ray.intersectObject(mesh,false).map(h=>h.distance).filter((d,i,a)=>i===0||d-a[i-1]>1e-5);
      if(hits.length%2!==1||hits[0]<.009)return false;
      if(boundaries.get(mesh).some(face=>box.intersectsBox(face.box)&&(crosses(graded,face.triangle)||crosses(face.xyz,triangle))))return false;
      thresholds[name]=Math.min(thresholds[name],hits[0]);
      return true;
    }));
    assert.ok(enclosing,`${name} ${center.toArray()}`);
  }
  assert.ok(thresholds.lamp>.7 && thresholds.equipment>.019);
});
