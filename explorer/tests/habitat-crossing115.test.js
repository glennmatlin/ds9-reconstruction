import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Box3,Ray,Raycaster,ShaderLib,Triangle,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {station} from '../src/station.js';
import {gradeMesh} from '../src/grade-mesh.js';
import {hullGrade} from '../src/elevations.js';
import {crossingGeometry,crossingTexture} from '../src/habitat-crossing115.js';
import {habitatCrossing115PNG} from '../src/habitat-crossing115-map-data.js';
import layout from '../src/habitat-crossing115-profile.json' with {type:'json'};
import {compactDraws,compactTriangles} from './exterior-topology.js';

const V=(...p)=>new Vector3(...p);
const ray=new Ray(),direction=V(),intersection=V();
function face(points){return {points,box:new Box3().setFromPoints(points),triangle:new Triangle(...points)};}
function surfaces(geometry,start=0,end=geometry.index.count,matrix=null){
  const {position}=geometry.attributes,ids=geometry.index.array;
  const result=[];
  for(let i=start;i<end;i+=3){
    const q=[0,1,2].map(j=>V().fromBufferAttribute(position,ids[i+j]));
    if(matrix)q.forEach(p=>p.applyMatrix4(matrix));
    result.push(face(q));
  }
  return result;
}
function translates(shapes,offset){return shapes.map(a=>face(a.points.map(p=>p.clone().add(offset))));}
function crosses(a,b){
  for(let i=0;i<3;i++){
    const p=a.points[i],q=a.points[(i+1)%3],length=direction.subVectors(q,p).length();
    if(length<1e-8)continue;
    ray.set(p,direction.divideScalar(length));
    const hit=ray.intersectTriangle(...b.points,false,intersection);
    if(hit&&hit.distanceTo(p)<=length+1e-6)return true;
  }
  return false;
}
function contacts(a,b){
  const bounds=new Box3().setFromPoints(a.flatMap(x=>x.points));
  let count=0;
  for(const target of b){
    if(!bounds.intersectsBox(target.box))continue;
    for(const source of a){
      if(source.box.intersectsBox(target.box)&&(crosses(source,target)||crosses(target,source)))count++;
    }
  }
  return count;
}
const meshes=model=>{
  const result=[];model.traverse(o=>{if(o.isMesh)result.push(o);});return result;
};

test('the 24-triangle closed carrier and packed field retain topology and texture identity',()=>{
  const geometry=crossingGeometry(),triangles=surfaces(geometry),edges=new Map();
  assert.equal(triangles.length,24);
  let volume=0;
  for(const {points,triangle} of triangles){
    assert.ok(triangle.getArea()>.01);
    const [a,b,c]=points;
    volume+=a.dot(b.clone().cross(c))/6;
    for(let i=0;i<3;i++){
      const p=points[i].toArray().join('/'),q=points[(i+1)%3].toArray().join('/');
      const key=[p,q].sort().join(':'),edge=edges.get(key)??[];
      edge.push([p,q]);edges.set(key,edge);
    }
  }
  assert.ok(volume>0);
  assert.ok([...edges.values()].every(rows=>rows.length===2&&rows[0][0]===rows[1][1]&&rows[0][1]===rows[1][0]));
  const uv=geometry.attributes.habitatCrossingCoord;
  for(const n of layout.outward)assert.ok(triangles[n].triangle.getNormal(V()).y<-.9);
  for(let i=0;i<uv.count;i++)assert.equal(uv.getZ(i),Number(layout.outward.includes(Math.floor(i/3))));
  const png=Buffer.from(habitatCrossing115PNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024]);
  assert.equal(createHash('sha256').update(png).digest('hex'),'93ca9d1d35d5605ddb419a806a30296418f9640d551700c12f100f04df9705d9');
  const texture=crossingTexture();
  assert.deepEqual([...texture.image.data],[204,128,128,255]);
  assert.equal(texture.flipY,true);
  texture.dispose();
});

test('all three compact crossings contact their named original seats and remain clear of adjoining ring geometry',t=>{
  const raw=station().getObjectByName('Crossovers');
  const model=assembledStation(),arms=model.getObjectByName('Crossovers');
  model.updateMatrixWorld(true);
  let seatChecks=0,negative=0,rayCount=0;
  const fit=[];
  const caster=new Raycaster();
  for(let i=1;i<=3;i++){
    const original=raw.getObjectByName('Crossover '+i),arm=arms.getObjectByName(original.name);
    for(const mesh of original.children)gradeMesh(mesh,hullGrade);
    const target=arm.getObjectByName(arm.name+' / Titanium');
    const starting=target.geometry.index.count-72;
    const added=surfaces(target.geometry,starting);
    const displaced=translates(added,V(0,-5,0));
    const liftedContacts={};
    const seen={};
    for(const old of original.children){
      const mesh=arm.getObjectByName(old.name),a=old.geometry,b=mesh.geometry;
      assert.equal(mesh.material.name,old.material.name);
      assert.deepEqual(b.index.array.slice(0,a.index.count),a.index.array);
      for(const [name,attribute] of Object.entries(a.attributes)){
        assert.deepEqual(b.attributes[name].array.slice(0,attribute.array.length),attribute.array,mesh.name+' '+name);
      }
      assert.equal(b.index.count,a.index.count+(mesh===target?72:0));
      const stock=surfaces(b,0,a.index.count);
      const found=contacts(added,stock),name=mesh.material.name;
      if(found){
        seen[name]=found;liftedContacts[name]=contacts(displaced,stock);
        seatChecks++;negative++;
      }
      if(mesh!==target){
        const attributes=Object.keys(a.attributes);
        if(mesh.material.name==='Oxidized metal'){
          attributes.push('crossoverFlankCoord');
          const field=b.attributes.crossoverFlankCoord;
          assert.equal(field.count,b.attributes.position.count);
          let marked=0;
          for(let j=0;j<field.count;j++)if(field.getZ(j)>.5)marked++;
          assert.equal(marked,42);
        }
        assert.deepEqual(Object.keys(b.attributes),attributes);
      }
    }
    assert.deepEqual(seen,{'Titanium':22,'Bronze':54,'Pale alloy':10});
    assert.deepEqual(liftedContacts,{'Titanium':0,'Bronze':0,'Pale alloy':0});
    const uv=target.geometry.attributes.habitatCrossingCoord;
    assert.ok(target.material.userData.habitatCrossingFinish);
    for(let j=0;j<uv.count-72;j++)assert.equal(uv.getZ(j),0);
    for(let j=0;j<72;j++)assert.equal(uv.getZ(uv.count-72+j),Number(layout.outward.includes(Math.floor(j/3))));
    for(const {triangle} of layout.outward.map(n=>added[n])){
      for(const [a,b] of [[.15,.15],[.7,.15],[.15,.7],[.33,.33],[.4,.4]]){
        const p=triangle.a.clone().multiplyScalar(1-a-b).addScaledVector(triangle.b,a).addScaledVector(triangle.c,b);
        const point=arm.localToWorld(p),origin=point.clone().add(V(0,-12,0));
        caster.set(origin,V(0,1,0));caster.far=12.01;
        const first=caster.intersectObject(model,true)[0];
        assert.equal(first?.object,target);
        assert.ok(first.faceIndex>=starting/3&&Math.abs(first.distance-12)<.001);
        rayCount++;
      }
    }
    const world=surfaces(target.geometry,starting,target.geometry.index.count,arm.matrixWorld);
    const bounds=new Box3().setFromPoints(world.flatMap(x=>x.points));
    for(const name of ['Habitat ring','Core','Docking ring','Pylons']){
      for(const mesh of meshes(model.getObjectByName(name))){
        if(!mesh.geometry.index)continue;
        mesh.geometry.computeBoundingBox();
        if(!bounds.intersectsBox(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)))continue;
        assert.equal(contacts(world,surfaces(mesh.geometry,0,mesh.geometry.index.count,mesh.matrixWorld)),0,mesh.name+' crossing interference');
      }
    }
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    target.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/crossingTexel.r\*\(255.0\/204.0\)/);
    assert.match(shader.fragmentShader,/crossingGradient=.36/);
    fit.push(seen);
  }
  assert.equal(seatChecks,9);assert.equal(negative,9);assert.equal(rayCount,60);
  const installed=meshes(model);
  assert.equal(installed.length,compactDraws);
  assert.equal(installed.reduce((sum,o)=>sum+o.geometry.index.count/3,0),compactTriangles);
  t.diagnostic(JSON.stringify({fit,seatChecks,negative,rayCount,triangles:compactTriangles}));
});

test('the original native export bypasses the compact crossing entirely',()=>{
  const full=assembledStation({fullDetail:true,fitCoreCastings:false,finishReceivers:false});
  assert.ok(meshes(full).every(o=>!o.geometry.attributes.habitatCrossingCoord&&!o.material.userData.habitatCrossingFinish));
});
