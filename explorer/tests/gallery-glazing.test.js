import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {galleryGlazing,galleryRake,gallerySlotOffsets} from '../src/gallery-glazing.js';
import {finishes} from '../src/interior-finishes.js';
import {group} from '../src/parts.js';
import {jambs} from '../src/promenade-plan.js';
import {buildStages} from '../src/station.js';
import {frame,galleryHeight} from '../src/transport.js';
import {count,paneRadius} from '../src/window-frames.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' != '+b);
const root=group('Gallery glazing test frame');
root.position.set(Math.sin(frame.angle)*frame.radius,frame.deck,Math.cos(frame.angle)*frame.radius);
root.rotation.y=frame.angle;
const gallery=galleryGlazing(root,finishes(),jambs,13.17);
root.updateMatrixWorld(true);
const core=buildStages().next().value.root.getObjectByName('Core');
core.updateMatrixWorld(true);
const windows=core.getObjectByName('Gallery windows');
const bayCenters=jambs;
const bays=gallery.children.filter(o=>o.name==='Three pointed gallery lights');

test('the gallery mullions rake inward in three dimensions and leave standing space to the sill',()=>{
  const rails=[];
  gallery.traverse(o=>{if(o.name==='Diagonal mullion face')rails.push(o);});
  assert.equal(rails.length,12);
  for(const rail of rails){
    const p=rail.geometry.attributes.position;
    near((p.getZ(0)-p.getZ(2))/(p.getY(2)-p.getY(0)),galleryRake);
    assert.ok(Math.abs((p.getX(0)+p.getX(1)-p.getX(2)-p.getX(3))/2)>.07);
  }
  // At the physical edge a standing visitor can reach the entire width
  // through Z5.04. The raised sill masks the deck edge below ankle height.
  const section=clearanceBox(-13.16,13.16,galleryHeight+.100,galleryHeight+2.05,1.35,5.04);
  assert.deepEqual(indexStructure(gallery)(new Matrix4().copy(root.matrixWorld),section),[]);
});

test('both ends of each reveal share the modeled frame and shell without gaps',()=>{
  const glazingPoints=[],position=windows.geometry.attributes.position;
  for(let j=0;j<position.count;j++)glazingPoints.push(V().fromBufferAttribute(position,j).applyMatrix4(windows.matrixWorld));
  let joints=0;
  assert.equal(bays.length,3);
  for(const [j,bay] of bays.entries()){
    const sleeve=bay.getObjectByName('Common reveal to the glazing edge');
    const jambs=bay.children.filter(o=>o.name==='Recessed inner bearing');
    assert.equal(jambs.length,3);
    assert.equal(bay.children.filter(o=>o.name==='Common reveal to the glazing edge').length,1);
    const liner=sleeve.geometry.attributes.position;
    assert.equal(liner.count,count*2);
    const group=new Box3();
    for(const m of bay.children){
      m.geometry.computeBoundingBox();
      group.union(m.geometry.boundingBox);
    }
    assert.ok(group.max.x-group.min.x<5.14,'triplet exceeds the scenic frontage');
    for(const [i,jamb] of jambs.entries()){
      const pos=jamb.geometry.attributes.position;
      const opening=new Box3();
      for(let n=count;n<pos.count;n++)opening.expandByPoint(V().fromBufferAttribute(pos,n));
      near(opening.max.x-opening.min.x,1.19);
      near(opening.getCenter(V()).x,bayCenters[j]+gallerySlotOffsets[i]);
    }
    for(let i=0;i<count;i++){
      const outer=V().fromBufferAttribute(liner,i+count).applyMatrix4(sleeve.matrixWorld);
      assert.ok(glazingPoints.some(p=>p.distanceToSquared(outer)<1e-8),'missed pressure glazing at '+outer.toArray());
      joints++;
    }
  }
  assert.equal(joints,3*count);
});

test('reframing preserves the original interior and exterior sight axes',()=>{
  const world=(...p)=>V(...p).applyMatrix4(root.matrixWorld);
  for(const x of jambs){
    for(const pitch of [-.23,0,.18,.35]){
      const eye=world(x,5.04,3.86), direction=world(x,5.04+pitch,4.86).sub(eye).normalize();
      const ray=new Raycaster(eye,direction,0,9);
      const [hit]=ray.intersectObject(core);
      assert.equal(hit?.object.name,'Gallery windows');
      ray.far=hit.distance-.001;
      assert.deepEqual(ray.intersectObject(gallery),[],'outbound '+[x,pitch]);
      const inward=new Raycaster(hit.point.clone().addScaledVector(direction,.34),direction.clone().negate(),0,hit.distance+.34);
      assert.deepEqual(inward.intersectObject(gallery),[],'inbound '+[x,pitch]);
    }
  }
});

test('each side opening has oblique sightlines through its own original pressure pane',()=>{
  const world=(...p)=>V(...p).applyMatrix4(root.matrixWorld);
  for(const x of jambs)for(const side of [-1,1]){
    const start=world(x+side*2.16,5.04,3.86);
    for(const [offset,y] of [[.47,4.70],[.72,5.10],[.94,5.94]]){
      const u=x+side*offset;
      const surface=world(u,y,Math.sqrt(paneRadius(y)**2-u**2)-frame.radius);
      const line=surface.clone().sub(start).normalize();
      const ray=new Raycaster(start,line,0,9);
      const [face]=ray.intersectObject(core);
      assert.equal(face?.object.name,'Gallery windows','original pane '+[x,side,offset,y]);
      assert.ok(face.point.distanceTo(surface)<.025,'encountered another pane');
      ray.far=face.distance-.001;
      assert.deepEqual(ray.intersectObject(gallery),[],'oblique outbound '+[x,side,offset,y]);
      const back=new Raycaster(face.point.clone().addScaledVector(line,.31),line.clone().negate(),0,face.distance+.31);
      assert.deepEqual(back.intersectObject(gallery),[],'oblique inbound '+[x,side,offset,y]);
    }
  }
});
