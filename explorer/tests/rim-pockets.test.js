import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Triangle,Vector3} from 'three';
import {buildBridges} from '../src/bridges.js';
import {buildDocking} from '../src/docking.js';
import {openPassages} from '../src/passages.js';
import {batch} from '../src/parts.js';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import {ventralHull} from '../src/ventral-hull.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const radius=v=>Math.hypot(v.x,v.z);
const deg=180/Math.PI;
const skin=r=>-28+(r-664)*2.2/16;
const m=materials(),raw=buildDocking(m);
raw.updateMatrixWorld(true);
const pockets=[];
for(const section of raw.children){
  const course=section.getObjectByName('Inboard ventral recesses');
  for(const bay of course?.children.filter(o=>o.isGroup)??[]){
    const tray=bay.getObjectByName('Inboard machinery tray');
    const pts=tray.geometry.attributes.position;
    const center=2*Math.floor(pts.count/4);
    const point=V().fromBufferAttribute(pts,center).lerp(V().fromBufferAttribute(pts,center+1),.5);
    const azimuth=Math.atan2(point.z,point.x);
    const local=new Matrix4().makeRotationY(azimuth),bounds=new Box3();
    const p=V();
    bay.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const positions=mesh.geometry.attributes.position;
      const xf=local.clone().multiply(mesh.matrixWorld);
      for(let i=0;i<positions.count;i++)bounds.expandByPoint(p.fromBufferAttribute(positions,i).applyMatrix4(xf));
    });
    pockets.push({tray,bounds,local,point,id:section.name+' / '+bay.name,
      world:bounds.clone().applyMatrix4(local.clone().invert()),azimuth});
  }
}

function blocker(root,pockets){
  const face=new Triangle(),bbox=new Box3();
  root.updateMatrixWorld(true);
  let found;
  root.traverse(mesh=>{
    if(found||!mesh.isMesh)return;
    const {geometry,matrixWorld}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const box=geometry.boundingBox.clone().applyMatrix4(matrixWorld);
    const nearby=pockets.filter(p=>box.intersectsBox(p.world));
    if(!nearby.length)return;
    const {index,attributes:{position}}=geometry;
    const ids=index?.array,points=position.clone().applyMatrix4(matrixWorld);
    for(let i=0;i<(ids?.length??position.count);i+=3){
      const a=V().fromBufferAttribute(points,ids?ids[i]:i);
      const b=V().fromBufferAttribute(points,ids?ids[i+1]:i+1);
      const c=V().fromBufferAttribute(points,ids?ids[i+2]:i+2);
      bbox.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      for(const p of nearby){
        if(!p.world.intersectsBox(bbox))continue;
        face.a.copy(a).applyMatrix4(p.local);
        face.b.copy(b).applyMatrix4(p.local);
        face.c.copy(c).applyMatrix4(p.local);
        if(p.bounds.intersectsTriangle(face)){
          found={pocket:p.id,obstacle:mesh.name||mesh.material.name,triangle:[a,b,c].map(v=>v.toArray())};
          return;
        }
      }
    }
  });
  return found;
}

test('the ventral shoulder has real recessed trays beside the separate outer course',t=>{
  assert.equal(pockets.length,24);
  const docking=batch(raw);
  docking.name='Docking ring';
  openPassages(docking);
  docking.add(ventralHull(m));
  docking.updateMatrixWorld(true);
  const ray=new Raycaster();
  const cast=(angle,r)=>{
    ray.set(V(r*Math.cos(angle),-50,r*Math.sin(angle)),V(0,1,0));
    return ray.intersectObject(docking)[0]?.point.y;
  };
  let minDepth=Infinity;
  for(const {id,tray,point,azimuth,bounds} of pockets){
    assert.ok(bounds.min.y>=-28.5&&bounds.max.y<=-23,id+' left the ventral pressure-shell shoulder');
    for(let i=0;i<tray.geometry.attributes.position.count;i++){
      const p=V().fromBufferAttribute(tray.geometry.attributes.position,i);
      assert.ok(radius(p)>666.72&&radius(p)<677.18,id+' left the pressure-skin land');
      assert.ok(Math.abs(p.y-skin(radius(p))-2.76)<.01,id+' tray depth');
    }
    const r=radius(point),hit=cast(azimuth,r);
    assert.ok(hit>skin(r)+.64&&hit<skin(r)+3.10,id+' is sealed or see-through at its ventral opening');
    minDepth=Math.min(minDepth,hit-skin(r));
    for(const edge of [665.89,678.10]){
      assert.ok(Math.abs(cast(azimuth,edge)-skin(edge))<.16,id+' lacks continuous hull on a recess bank');
    }
  }
  t.diagnostic('24 installed recesses, minimum exposed depth '+minDepth.toFixed(2)+' m');
});

test('all inboard recess volumes clear the actual external transfer trunks, pylons and crossover roots',()=>{
  for(const p of pockets){
    const offset=((p.azimuth*deg+60)%120+120)%120-60;
    assert.ok(Math.abs(offset)>4,p.id+' overlaps a principal axis');
  }
  const blockers=[ventralHull(m),raw.getObjectByName('Docking ring ports'),buildBridges(m),buildPylons(m)];
  for(const root of blockers)assert.equal(blocker(root,pockets),undefined,root.name+' intersects a recess');
});
