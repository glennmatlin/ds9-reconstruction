import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {familyFront,familyLiners,familyPanes,familyWindows} from '../src/family-bays.js';
import {bayCenters,bayEdges} from '../src/five-bay.js';
import {finishes} from '../src/interior-finishes.js';
import {group} from '../src/parts.js';
import {deck,family,locate,relative} from '../src/ring-layout.js';
import {buildStages} from '../src/station.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<.00006,a+' != '+b);
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const root=group('Family aperture test frame');
root.position.set(family.x,deck,family.z);
root.rotation.y=family.angle;
const colliders=[];
const wall=familyWindows(root,finishes(),(...p)=>colliders.push(p));
root.updateMatrixWorld(true);
const world=([x,z],y)=>V(x,y,z).applyMatrix4(root.matrixWorld);

test('the five window bulkheads and colliders follow the shared stage chords',()=>{
  assert.equal(wall.children.length,5);
  for(const [i,liner] of familyLiners.entries()){
    const a=bayEdges[i],b=bayEdges[i+1];
    assert.equal(liner.x,bayCenters[i]);
    assert.equal(liner.z,familyFront(liner.x));
    const [u,d]=locate(liner,.80,0);
    near(d,familyFront(u));
    assert.deepEqual(colliders[i],[a,familyFront(a)-.028,b,familyFront(b)-.028,.094]);
    const panel=wall.children[i].getObjectByName('Faceted family window bulkhead');
    panel.geometry.computeBoundingBox();
    near(panel.geometry.boundingBox.min.x,a);
    near(panel.geometry.boundingBox.max.x,b);
    near(panel.geometry.boundingBox.min.y,0);
    near(panel.geometry.boundingBox.max.y,3.30);
    const linerSurface=wall.children[i].getObjectByName('Pressure pane liner');
    const p=linerSurface.geometry.attributes.position;
    for(let j=0;j<8;j++){
      const z=p.getZ(j),x=p.getX(j);
      near(z-.165,familyFront(x));
    }
    const flange=wall.children[i].getObjectByName('Pressure pane seal');
    for(let j=0;j<8;j++){
      assert.ok(V().fromBufferAttribute(p,8+j).distanceTo(V().fromBufferAttribute(flange.geometry.attributes.position,j))<1e-7);
      const point=V().fromBufferAttribute(p,8+j).applyMatrix4(root.matrixWorld);
      near(relative(familyPanes[i],[point.x,point.z])[1],.150);
    }
  }
  for(const x of bayEdges.slice(1,-1)){
    const ray=new Raycaster(world([x,12.55],1.66),V(0,0,1).transformDirection(root.matrixWorld),0,2);
    assert.ok(ray.intersectObject(wall).length,'gap at seam '+x);
  }
});

test('each family viewport has clear two-way rays through its real radial hull aperture',()=>{
  let section;
  for(const stage of buildStages())if(stage.name==='Habitat ring'){
    section=stage.root.getObjectByName('Habitat ring');break;
  }
  section.updateWorldMatrix(true,true);
  const ray=new Raycaster();
  for(const [i,liner] of familyLiners.entries())for(const t of [-.72,0,.72])for(const h of [-.52,0,.52]){
    const y=1.64+h;
    const mouth=world(locate(liner,t,0),y);
    const [x,z]=locate(familyPanes[i],t,.172);
    const target=V(x,deck+y,z);
    const out=target.clone().sub(mouth).normalize();
    const eye=mouth.clone().addScaledVector(out,-.42);
    const away=target.clone().addScaledVector(out,.34);
    for(const [from,to] of [[eye,away],[away,eye]]){
      ray.set(from,to.clone().sub(from).normalize());
      ray.far=from.distanceTo(to);
      assert.equal(ray.intersectObject(wall).length,0,'blocked liner '+[i,t,h]);
      const hits=ray.intersectObject(section);
      assert.ok(hits.length>0&&hits.every(hit=>hit.object.material.name==='Habitat pressure glass'),
        'blocked radial pane '+[i,t,h]+' '+hits.map(hit=>hit.object.material.name));
    }
  }
});
