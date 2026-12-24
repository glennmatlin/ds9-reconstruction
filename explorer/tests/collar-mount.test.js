import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {deck} from '../src/ring-layout.js';
import {materials} from '../src/station.js';
import {primary} from '../src/primary-plan.js';

const raw=buildDocking(materials());
raw.updateWorldMatrix(true,true);
const shell=raw.children.filter(o=>o.name.startsWith('Docking ring hull section '));
test('the 54 upper equipment wells stay clear of the six fitted shoulders',()=>{
  let count=0;
  for(const section of shell){
    const recesses=section.getObjectByName('Dorsal recesses');
    const openings=recesses.children.filter(o=>o.name.startsWith('Open bay '));
    for(const opening of openings){
      count++;
      opening.traverse(o=>{
        if(!o.isMesh)return;
        const p=o.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
          const theta=Math.atan2(v.z,v.x),step=2*Math.PI/3;
          const lateral=Math.abs(Math.sin(theta-Math.round(theta/step)*step))*Math.hypot(v.z,v.x);
          assert.ok(lateral>69,'Clearance to port axis '+lateral+' m');
        }
      });
    }
  }
  assert.equal(count,54);
});

test('the farthest rim is carried by the casting cheeks',()=>{
  let radius=0;
  const point=new Vector3();
  for(const section of shell)section.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.name.startsWith('Grille casting / '))return;
    const vertices=mesh.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld);
      radius=Math.max(radius,Math.hypot(point.x,point.z));
    }
  });
  assert.ok(Math.abs(radius-primary.rimRadius)<.002,radius+' m at the rim cheeks');
});

const near=(a,b,tol=.002)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b);
const ray=new Raycaster(),center=deck+1.36;
const radial=p=>Math.hypot(p.x,p.z);
for(const bearing of [0,120,240]){
  const theta=bearing*Math.PI/180;
  const out=new Vector3(Math.cos(theta),0,Math.sin(theta));
  const side=new Vector3(-out.z,0,out.x);
  const port=raw.getObjectByName('Primary docking port '+bearing+'°');
  const mount=port.getObjectByName('Primary port shoulder and stops');
  function first(u,v,objects=[raw]){
    const from=out.clone().multiplyScalar(750).addScaledVector(side,u);
    from.y=center+v;
    ray.set(from,out.clone().negate());
    const h=ray.intersectObjects(objects)[0];
    assert.ok(h,'Open shell at '+[bearing,u,v]);
    return h;
  }
  test(bearing+'° projecting jaws and neck pistons leave the flange and lower neck exposed',()=>{
    let clearance=Infinity;
    mount.traverse(o=>{
      if(!o.isMesh)return;
      const pos=o.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const p=new Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
        assert.ok(radial(p)<primary.rimRadius);
        clearance=Math.min(clearance,Math.hypot(p.dot(side),p.y-center));
      }
    });
    near(clearance,8.45);
    const jaws=[-17.05,17.05].map(u=>first(u,.28));
    for(const jaw of jaws){
      assert.equal(jaw.object.name,'Set-in jaw contact shoe');
      near(radial(jaw.point),primary.jawRadius);
    }
    near(jaws[0].point.distanceTo(jaws[1].point),34.1);
    for(const sign of [-1,1]){
      const bumper=first(0,sign*9.68);
      assert.equal(bumper.object.name,'Transfer neck stop');
      near(radial(bumper.point),primary.face+5.62);
      for(const u of [-5.1,5.1]){
        assert.equal(first(u,sign*9.1).object.name,'Trapezoidal transfer neck reinforcement');
      }
      near(radial(first(0,sign*7.31).point),primary.receiverLip);
    }
  });
  test(bearing+'° shield leaves, ties and louvers face outward on both sides',()=>{
    for(const s of [-1,1]){
      for(const sign of [-1,1]){
        assert.equal(first(s*56.12,sign*16.77-.52).object.name,'Recessed locking pin');
        assert.equal(first(s*59.80,sign*9.19-.52).object.name,'Tie socket through bolt');
        assert.equal(first(s*61,sign*4.68-.52).object.name,'Raised shoulder escutcheon');
      }
      assert.equal(first(s*78,-.52).object.name,'Shoulder horizontal joint');
      const vent=first(s*78,-1.92);
      assert.equal(vent.object.name,'Outer shoulder vent');
      for(let j=0;j<4;j++){
        const hit=first(s*78,-2.84-j*1.59);
        assert.equal(hit.object.name,'Raked shoulder vent blade');
        assert.ok(radial(hit.point)>radial(vent.point)+.18);
      }
    }
  });
  test(bearing+'° pressure returns seat inside the adjacent bevels',()=>{
    const edges=mount.children.filter(o=>o.name==='Shoulder pressure return');
    assert.equal(edges.length,2);
    for(const edge of edges){
      const pos=edge.geometry.attributes.position,half=pos.count/2;
      const at=i=>new Vector3().fromBufferAttribute(pos,i).applyMatrix4(edge.matrixWorld);
      for(let i=0;i<half;i++){
        for(let j=0;j<12;j++){
          const p=at(i).lerp(at((i+1)%half),j/12);
          const contact=first(p.dot(side),p.y-center,shell);
          const lap=radial(contact.point)-radial(p);
          assert.ok(lap>.45&&lap<4,'Seating overlap '+lap+' m at '+[i,j]);
        }
      }
    }
  });
}
