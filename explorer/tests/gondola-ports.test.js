import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {gondolaPortCenters,gondolaPortOutline,gondolaPortPlane} from '../src/gondola-ports.js';
import {buildPylons} from '../src/pylons.js';
import {materials,station} from '../src/station.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const midY=459.10;
const glass=o=>o.material.name==='Gondola pressure glass';
const near=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' != '+b);
const bladeNames=[1,2,3].flatMap(n=>['Upper docking pylon '+n,'Lower docking pylon '+n]);

test('the fitted slots meet the cabin plane and retain every collar fastener',()=>{
  const raw=buildPylons(materials());
  raw.updateMatrixWorld(true);
  for(const name of bladeNames){
    const blade=raw.getObjectByName(name);
    const g=blade.getObjectByName('Gondola sight slots');
    assert.equal(g.children.filter(glass).length,3,name);
    assert.ok(g.children.filter(glass).every(o=>o.material.transparent&&o.material.opacity<.21&&!o.material.depthWrite),name);
    let fasteners=0;
    blade.traverse(m=>{if(m.name==='Recessed collar fastener')fasteners++;});
    assert.equal(fasteners,11,name+' black collar fasteners');
    const bounds=new Box3(),transform=blade.matrixWorld.clone().invert();
    const p=V();
    g.traverse(m=>{
      if(!m.isMesh)return;
      const local=transform.clone().multiply(m.matrixWorld),pos=m.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)bounds.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(local));
    });
    near(bounds.max.x,gondolaPortPlane);
    near(bounds.min.z,-5.77);
    near(bounds.max.z,5.77);
    near(bounds.min.y,458.40);
    near(bounds.max.y,459.80);
    for(const [i,mesh] of g.children.filter(glass).entries()){
      mesh.geometry.computeBoundingBox();
      const pane=mesh.geometry.boundingBox;
      near(pane.getCenter(p).z,gondolaPortCenters[i]);
      assert.ok(pane.min.x>313.9&&pane.max.x<317.4,name+' exterior inset');
    }
  }
  for(const t of gondolaPortCenters){
    const outline=gondolaPortOutline(t);
    assert.equal(outline.length,8);
    near(Math.max(...outline.map(p=>p[0]))-Math.min(...outline.map(p=>p[0])),1.74);
  }
});

test('all six assembled blades have clear double-sided sightlines and solid intervening skin',t=>{
  const assembly=station(),pylons=assembly.getObjectByName('Pylons');
  const raw=buildPylons(materials());
  assembly.updateMatrixWorld(true);
  raw.updateMatrixWorld(true);
  const ray=new Raycaster();
  let clear=0;
  for(const name of bladeNames){
    const blade=raw.getObjectByName(name);
    const oneRay=(a,b)=>{
      a.applyMatrix4(blade.matrixWorld);
      b.applyMatrix4(blade.matrixWorld);
      const reach=a.distanceTo(b);
      ray.set(a,b.sub(a).normalize());
      ray.far=reach;
      return ray.intersectObject(pylons);
    };
    for(const center of gondolaPortCenters){
      for(const ys of [458.61,midY,459.59])for(const z of [-.62,0,.62]){
        const point=(u)=>V(u,ys,center+z);
        for(const [a,b] of [[324.49,311],[311,324.49]]){
          const hits=oneRay(point(a),point(b));
          assert.ok(hits.length&&hits.every(h=>glass(h.object)),name+' obscured or unsealed at '+ys+' / '+(center+z));
          clear++;
        }
      }
      // Sight out from slightly above the center of the actual opening.
      for(const offset of [-.27,0,.27]){
        const hits=oneRay(V(327.0,459.38,center+offset),V(311,458.89,center));
        assert.ok(hits.length&&hits.every(h=>glass(h.object)),name+' console eye blocked at '+center);
        clear++;
      }
      for(const y of [458.28,459.94]){
        const edge=oneRay(V(311,y,center),V(324.55,y,center));
        assert.ok(edge.length&&edge.every(h=>!glass(h.object)),name+' lost skin above or below slot at '+center);
      }
    }
    for(const z of [-6.07,-2.45,2.45,6.07]){
      const web=oneRay(V(311,midY,z),V(324.55,midY,z));
      assert.ok(web.length&&web.every(h=>!glass(h.object)),name+' lost solid slot shoulder at '+z);
    }
  }
  t.diagnostic(clear+' clear glazed sightlines through the assembled blade geometry');
});

test('each flush lip follows the casing and leaves the live aperture clear',()=>{
  const palette=materials(),raw=buildPylons(palette);
  raw.updateMatrixWorld(true);
  for(const name of bladeNames){
    const blade=raw.getObjectByName(name);
    const g=blade.getObjectByName('Gondola sight slots');
    const backing=blade.getObjectByName('Control gondola window surround');
    assert.equal(backing.material,palette.hull,name+' finish break');
    const lips=g.children.filter(mesh=>mesh.name==='Flush viewport lip');
    assert.equal(lips.length,3,name);
    const triangles=g.children.reduce((sum,mesh)=>sum+mesh.geometry.index.count/3,0);
    assert.equal(triangles,210,name+' port triangle budget');
    const inward=V(1,0,0).transformDirection(blade.matrixWorld);
    const ray=new Raycaster(undefined,inward,0,16);
    const local=blade.matrixWorld.clone().invert();
    for(const [i,lip] of lips.entries()){
      const samples=lip.geometry.attributes.position,c=gondolaPortCenters[i];
      assert.equal(samples.count,24,name+' lip tracing');
      for(let j=0;j<12;j++){
        const edge=V().fromBufferAttribute(samples,j);
        const bore=V().fromBufferAttribute(samples,j+12);
        const width=Math.hypot(edge.y-bore.y,edge.z-bore.z);
        assert.ok(width>.018&&width<.031,name+' lip width '+width);
        const outside=V(310,midY+(edge.y-midY)*1.004,c+(edge.z-c)*1.004);
        ray.set(outside.applyMatrix4(blade.matrixWorld),inward);
        const [hit]=ray.intersectObject(backing);
        assert.ok(hit,name+' missed surrounding skin');
        const relief=hit.point.applyMatrix4(local).x-edge.x;
        assert.ok(Math.abs(relief-.010)<.008,name+' lip projection '+relief);
      }
      for(const yd of [-.49,0,.49])for(const offset of [-.62,0,.62]){
        ray.set(V(310,midY+yd,c+offset).applyMatrix4(blade.matrixWorld),inward);
        const hits=ray.intersectObject(blade,true);
        assert.ok(hits.length>0&&glass(hits[0].object),name+' blocked aperture');
      }
    }
  }
});

test('each gondola fastener is a backed recess with the same lip as the surrounding belt',()=>{
  const raw=buildPylons(materials());
  for(const name of bladeNames){
    const shell=raw.getObjectByName(name).getObjectByName('Pylon control gondola');
    const belt=shell.getObjectByName('Control deck belt').geometry;
    const vertices=belt.attributes.position;
    const point=(a,i)=>V().fromBufferAttribute(a,i);
    const rim=new Set(Array.from({length:vertices.count},(_,i)=>point(vertices,i).toArray().join(',')));
    const seats=shell.children.filter(m=>m.name==='Recessed collar fastener');
    assert.equal(seats.length,11);
    for(const seat of seats){
      const p=seat.geometry.attributes.position,center=V(),back=V();
      for(let j=0;j<8;j++){
        const lip=point(p,j),base=point(p,j+8);
        assert.ok(rim.has(lip.toArray().join(',')),name+' disconnected lip');
        near(lip.distanceTo(base),.29);
        center.addScaledVector(lip,1/8);
        back.addScaledVector(base,1/8);
      }
      const direction=back.clone().sub(center).normalize();
      const probe=new Raycaster(center.clone().addScaledVector(direction,-.15),direction,0,.6);
      const hits=probe.intersectObject(shell);
      assert.equal(hits[0]?.object,seat,name+' missing or obstructed recess');
      near(hits[0].distance,.44);
    }
  }
});

test('one arched hood spans the three sight slots without stepping between windows',()=>{
  const raw=buildPylons(materials());
  raw.updateMatrixWorld(true);
  const hood=raw.getObjectByName('Control gondola window surround');
  const ray=new Raycaster(undefined,V(1,0,0),0,16);
  for(const y of [458.26,459.96]){
    let previous;
    for(let i=-60;i<=60;i++){
      const z=i*.1;
      ray.set(V(310,y,z),V(1,0,0));
      const hit=ray.intersectObject(hood)[0];
      assert.ok(hit,'Missing arch at '+[y,z]);
      if(previous)assert.ok(Math.abs(hit.point.x-previous.x)<.02,'Step at '+[y,z]);
      previous=hit.point;
    }
  }
});

test('the seam from each pylon cheek to the latch follows metal along both edges',()=>{
  const blade=buildPylons(materials()).getObjectByName('Upper docking pylon 1');
  blade.updateMatrixWorld(true);
  const pos=blade.getObjectByName('Docking brow seams').geometry.attributes.position;
  const skins=[],ray=new Raycaster(),p=V(),q=V();
  blade.traverse(o=>{
    if(['Tapered curved hull','Cheek behind docking brow','Docking head shoulder'].includes(o.name))skins.push(o);
  });
  for(const start of [0,pos.count/2]){
    for(let j=start;j<start+pos.count/2-4;j+=4)for(const i of [j,j+2]){
      for(const t of [0,.25,.5,.75,1]){
        p.fromBufferAttribute(pos,i).lerp(q.fromBufferAttribute(pos,i+4),t);
        const sign=Math.sign(p.z);
        ray.set(V(p.x,p.y,25*sign),V(0,0,-sign));
        const hit=ray.intersectObjects(skins)[0];
        const h=sign*(p.z-hit.point.z);
        q.fromBufferAttribute(pos,i+1).lerp(V().fromBufferAttribute(pos,i+5),t);
        assert.ok(h>.03&&h<.3&&sign*(q.z-hit.point.z)<-.07,'Detached brow at '+p.toArray());
      }
    }
  }
});
