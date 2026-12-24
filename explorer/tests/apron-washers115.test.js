import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Ray,Raycaster,ShaderLib,Triangle,Vector3} from 'three';
import {createHash} from 'node:crypto';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {apronWasherSites,washerGeometry} from '../src/apron-washers115.js';
import {ventralTray115PNG} from '../src/ventral-tray115-map-data.js';
import {compactDraws,compactTriangles} from './exterior-topology.js';

const V=(...p)=>new Vector3(...p),ray=new Ray(),direction=V(),intersection=V(),caster=new Raycaster();
function face(p){return {points:p,bounds:new Box3().setFromPoints(p),triangle:new Triangle(...p)};}
function surfaces(g,start=0,end=g.index?.count??g.attributes.position.count){
  const p=g.attributes.position,ids=g.index?.array??Array.from({length:p.count},(_,i)=>i),out=[];
  for(let i=start;i<end;i+=3)out.push(face([0,1,2].map(j=>V().fromBufferAttribute(p,ids[i+j]))));
  return out;
}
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
function pairs(a,b){
  const box=new Box3().setFromPoints(a.flatMap(f=>f.points));
  let count=0;
  for(const y of b){
    if(!box.intersectsBox(y.bounds))continue;
    for(const x of a)if(x.bounds.intersectsBox(y.bounds)&&(crosses(x,y)||crosses(y,x)))count++;
  }
  return count;
}
const shift=(faces,d)=>faces.map(t=>face(t.points.map(p=>p.clone().add(d))));
function collars(model){const result=[];model.traverse(o=>{if(o.name==='Primary recessed oval docking collar')result.push(o);});return result;}

test('only the six fully enclosed rear boss disks disappear from the compact source, retaining every exposed triangle',t=>{
  const raw=buildDocking(materials(),{previewArches:false,previewHinge:true,previewGrilles:true});
  const next=buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true});
  raw.updateMatrixWorld(true);next.updateMatrixWorld(true);
  let removed=0,seats=0,negative=0,minFront=Infinity,minRear=Infinity;
  for(const [i,part] of collars(raw).entries()){
    const changed=collars(next)[i],r=Math.hypot(part.position.x,part.position.z);
    const carrier=part.getObjectByName('Recessed collar faceplate'),host=surfaces(carrier.geometry);
    const old=part.children.filter(o=>o.name==='Tower mounting boss'),fresh=changed.children.filter(o=>o.name==='Tower mounting boss');
    assert.equal(old.length,4);assert.equal(fresh.length,4);
    for(const [j,mesh] of old.entries()){
      const g=mesh.geometry,h=fresh[j].geometry,p=g.attributes.position;
      for(const [name,a] of Object.entries(g.attributes))assert.deepEqual(h.attributes[name].array,a.array);
      const center=new Box3().setFromBufferAttribute(p).getCenter(V()),omit=center.y*center.z<0;
      const kept=[],rear=[];
      for(let k=0;k<g.index.count;k+=3){
        const ids=Array.from(g.index.array.slice(k,k+3));
        const facePoints=ids.map(id=>V().fromBufferAttribute(p,id));
        const back=facePoints.every(q=>Math.abs(Math.hypot(r+q.x,q.z)-r-.445)<.0002);
        if(omit&&back)rear.push(face(facePoints));else kept.push(...ids);
      }
      assert.deepEqual([...h.index.array],kept);
      assert.equal(rear.length,omit?12:0);
      if(!omit)continue;
      assert.equal(pairs(rear,host),0,'Donor crosses its carrier boundary');
      for(const {triangle:f} of rear)for(const [a,b] of [[0,0],[1,0],[0,1],[.33,.33],[.5,.1],[.1,.5]]){
        const point=f.a.clone().multiplyScalar(1-a-b).addScaledVector(f.b,a).addScaledVector(f.c,b);
        for(const sign of [-1,1]){
          const origin=part.localToWorld(point.clone()),dir=V(sign,0,0).transformDirection(part.matrixWorld);
          caster.set(origin,dir);caster.far=4;
          const hit=caster.intersectObject(carrier)[0];assert.ok(hit);
          if(sign===1)minFront=Math.min(minFront,hit.distance);else minRear=Math.min(minRear,hit.distance);
        }
        const lifted=part.localToWorld(point.clone().add(V(2,0,0)));
        caster.set(lifted,V(1,0,0).transformDirection(part.matrixWorld));caster.far=4;
        assert.equal(caster.intersectObject(carrier).length,0);
        seats++;negative++;
      }
      removed+=rear.length;
    }
  }
  assert.equal(removed,72);assert.equal(seats,432);assert.equal(negative,432);
  assert.ok(minFront>.09&&minRear>1.07);
  t.diagnostic(JSON.stringify({removed,seats,negative,minFront,minRear}));
});

test('the two overhanging compact washers have closed physical plates, fitted feet and exposed annular top faces',t=>{
  const model=assembledStation();model.updateMatrixWorld(true);
  const docking=model.getObjectByName('Docking ring'),target=docking.getObjectByName('Docking ring / Titanium');
  const g=target.geometry,start=g.index.count-2*38*3,carrier=surfaces(g,0,start);
  const coord=g.attributes.apronWasherCoord;
  assert.ok(target.material.userData.apronWashersFinish);
  assert.ok(target.material.userData.housingRoofStrength);
  assert.ok(coord.count>=228);
  for(let i=0;i<coord.count-228;i++)assert.equal(coord.getZ(i),0);
  for(let i=coord.count-228;i<coord.count;i++){
    const {dorsalPanelUv,fairingLidUv,beltEdgeUv,housingRoofUv,primaryReceiverKind}=g.attributes;
    assert.deepEqual([dorsalPanelUv.getX(i),dorsalPanelUv.getY(i)],[-2,0]);
    assert.deepEqual([fairingLidUv.getX(i),fairingLidUv.getY(i)],[-1,-1]);
    assert.equal(beltEdgeUv.getZ(i),0);
    assert.equal(housingRoofUv.getZ(i),0);
    assert.equal(primaryReceiverKind.getX(i),0);
  }
  let direct=0,negative=0,topRays=0;
  for(const [i,site] of apronWasherSites.slice(1).entries()){
    const source=washerGeometry(site),shape=surfaces(g,start+i*114,start+(i+1)*114);
    assert.equal(shape.length,38);assert.equal(source.index.count/3,38);
    const edges=new Map();let volume=0;
    for(const {points} of shape){
      const [a,b,c]=points;volume+=a.clone().sub(V(...site.center)).dot(b.clone().sub(V(...site.center)).cross(c.clone().sub(V(...site.center))))/6;
      for(let j=0;j<3;j++){
        const p=points[j].toArray().join('/'),q=points[(j+1)%3].toArray().join('/'),key=[p,q].sort().join(':');
        const list=edges.get(key)??[];list.push([p,q]);edges.set(key,list);
      }
    }
    assert.ok(volume>0);
    assert.ok([...edges.values()].every(list=>list.length===2&&list[0][0]===list[1][1]&&list[0][1]===list[1][0]));
    const n=V(...site.normal).normalize();
    const contacts=pairs(shape,carrier);assert.ok(contacts>0);
    assert.equal(pairs(shift(shape,n.clone().multiplyScalar(2)),carrier),0);
    for(const mesh of docking.children.filter(o=>o.isMesh&&o!==target&&o.geometry.index)){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      const box=new Box3().setFromPoints(shape.flatMap(f=>f.points));
      if(box.intersectsBox(mesh.geometry.boundingBox))assert.equal(pairs(shape,surfaces(mesh.geometry)),0,mesh.name+' washer contact');
    }
    for(let j=0;j<24;j+=3){
      const f=shape[j],point=f.triangle.getMidpoint(V());
      assert.ok(f.triangle.getNormal(V()).dot(n)>.9);
      caster.set(point.clone().addScaledVector(n,2),n.clone().negate());caster.far=2.01;
      assert.equal(caster.intersectObject(docking,true)[0]?.object,target);
      topRays++;
    }
    direct+=contacts;negative++;
  }
  const site=apronWasherSites[0],n=V(...site.normal).normalize(),center=V(...site.center);
  const u=V(-n.z,0,n.x).normalize(),v=n.clone().cross(u);
  for(const r of [0,.66,1.4,2.2])for(let j=0;j<20;j++){
    const angle=j*Math.PI/10,point=center.clone().addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle));
    caster.set(point.clone().addScaledVector(n,5),n.clone().negate());caster.far=5.01;
    const hit=caster.intersectObject(docking,true)[0];
    assert.equal(hit?.object,target);
    assert.ok(Math.abs(hit.distance-5)<.002);
    assert.ok(hit.face.normal.clone().transformDirection(target.matrixWorld).dot(n)>.999);
  }
  assert.equal(negative,2);assert.equal(topRays,16);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  target.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/apronWasherField.z<.5&&abs\(washerAxial\)<.035/);
  assert.equal(shader.uniforms.housingRoofStrength,target.material.userData.housingRoofStrength);
  const meshes=[];model.traverse(o=>{if(o.isMesh)meshes.push(o);});
  assert.equal(meshes.length,compactDraws);
  assert.equal(meshes.reduce((sum,o)=>sum+o.geometry.index.count/3,0),compactTriangles);
  t.diagnostic(JSON.stringify({direct,negative,topRays,firstPlaneRays:80}));
});

test('the three lower stack repeats use the revised projected compact atlas',()=>{
  const png=Buffer.from(ventralTray115PNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3072,1536]);
  assert.equal(createHash('sha256').update(png).digest('hex'),'c5623147a72348fedfd01f8b8de7675f378a1ae9f64b19cbe12e25a9fff2f551');
});
