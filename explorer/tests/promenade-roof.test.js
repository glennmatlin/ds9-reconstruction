import {slidePair} from '../src/lift-doors.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {barPass,suitePass,upperHeight,upperPath} from '../src/arcade-plan.js';
import {buildCore} from '../src/core.js';
import {finishes} from '../src/interior-finishes.js';
import {interior} from '../src/interior.js';
import {promenadeCoffers,promenadeRoof} from '../src/promenade-roof.js';
import {materials,station} from '../src/station.js';
import {journey,wardLevel} from '../src/transport.js';
import {jambs} from '../src/windows.js';

const roof=promenadeRoof(finishes()),roofBox=new Box3().setFromObject(roof);
const up=new Vector3(0,1,0);
const geo=interior();
const architecture=geo.root.getObjectByName('Promenade architecture');
const world=(x,y,z)=>geo.root.localToWorld(new Vector3(x,y,z));

test('the installed roof exposes paired panels recessed behind their cross rails',()=>{
  assert.equal(promenadeCoffers.length,18);
  const ray=new Raycaster(undefined,up,0,1);
  const firstY=(mesh,x,z,installed)=>{
    const eye=installed?world(x,6.5,z):new Vector3(x,6.5,z);
    ray.set(eye,up);
    const hit=ray.intersectObject(mesh)[0];
    return hit?.point.y-(installed?geo.root.position.y:0);
  };
  let visible=0;
  for(const {point:[x,z],depth,width} of promenadeCoffers){
    const rail=firstY(roof,x,z,false);
    assert.ok(rail>6.98&&rail<7.00,'cross rail at '+[x,z]+' has height '+rail);
    const seen=[];
    for(const side of [-1,1]){
      const panel=firstY(roof,x,z+side*depth*.26,false);
      assert.ok(panel>rail+.19&&panel<7.24,'open recess at '+[x,z]+' has height '+panel);
      // Old light trays still cross some pockets. Sample each half beside them.
      seen.push([-.28,-.14,0,.14,.28].some(dx=>[.18,.26,.34,.41].some(dz=>{
        const y=firstY(architecture,x+dx*width,z+side*dz*depth,true);
        return y>7.19&&y<7.24;
      })));
    }
    if(seen.every(Boolean))visible++;
    if(z>3)assert.ok(seen.every(Boolean),'gallery coffer masked at '+[x,z]);
  }
  assert.ok(visible>=15,visible+' twin coffers visible beside the light housings');
  assert.ok(Math.abs(firstY(roof,-9.26,1,false)-6.642)<.002);
  assert.ok(roof.children.length<=7);
});

test('all roof vertices fit under the pressure shell and retain the glass sightline',()=>{
  const shell=buildCore(materials()).getObjectByName('Upper core pressure shell');
  const {points,segments}=shell.geometry.parameters;
  const p=new Vector3();
  for(const mesh of roof.children){
    const xyz=mesh.geometry.attributes.position;
    for(let i=0;i<xyz.count;i++){
      geo.root.localToWorld(p.fromBufferAttribute(xyz,i).applyMatrix4(mesh.matrixWorld));
      const radii=points.slice(1).flatMap((b,j)=>{
        const a=points[j];
        return (a.y>p.y)===(b.y>p.y)?[]:[a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y)];
      });
      // The midpoint of each lathe chord is the conservative radial limit.
      const limit=Math.max(...radii)*Math.cos(Math.PI/segments);
      assert.ok(limit-Math.hypot(p.x,p.z)>.06,'pressure skin at '+p.toArray());
    }
  }
  const model=station();
  model.updateMatrixWorld(true);
  const core=model.getObjectByName('Core'),panes=model.getObjectByName('Gallery windows');
  for(const x of jambs)for(const pitch of [-.23,0,.18,.35]){
    const eye=world(x,5.04,3.86),dir=world(x,5.04+pitch,4.86).sub(eye).normalize();
    const ray=new Raycaster(eye,dir,0,9);
    const [skin]=ray.intersectObjects(panes.parent===core?[core]:[core,panes]);
    assert.equal(skin?.object.name,'Gallery windows');
    ray.far=skin.distance-.01;
    assert.equal(ray.intersectObject(architecture).length,0,'outward sightline at '+[x,pitch]);
    const reverse=new Raycaster(skin.point.clone().addScaledVector(dir,.35),dir.clone().negate(),0,skin.distance+.35);
    assert.equal(reverse.intersectObject(architecture).length,0,'inward sightline at '+[x,pitch]);
  }
});

test('the gallery routes, bridge, and moving leaves clear the new girders',()=>{
  const paths=[upperPath,barPass,suitePass,[[-11,3.9],[12,3.9]],
    [[-7.24,3.86],[-7.24,1.50],upperPath[0]]];
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]];
    for(let j=0;j<=16;j++){
      const x=a[0]+(b[0]-a[0])*j/16,z=a[1]+(b[1]-a[1])*j/16;
      for(const [u,d] of [[0,0],[.24,0],[-.24,0],[0,.24],[0,-.24]]){
        const floor=upperHeight([x,z]);
        const ray=new Raycaster(new Vector3(x+u,floor,z+d),up,0,2.05);
        assert.equal(ray.intersectObject(roof).length,0,'headroom at '+[x,z]);
      }
    }
  }

  const inverse=geo.root.matrixWorld.clone().invert();
  const bounds=node=>{
    const box=new Box3(),relative=new Matrix4();
    node.updateWorldMatrix(true,true);
    node.traverse(part=>{
      if(!part.isMesh)return;
      part.geometry.computeBoundingBox();
      relative.multiplyMatrices(inverse,part.matrixWorld);
      box.union(part.geometry.boundingBox.clone().applyMatrix4(relative));
    });
    return box;
  };
  for(const [bank,{cab,doors,shutters}] of geo.lifts.entries()){
    for(const pair of [shutters,...doors]){
      for(const t of [0,.5,1]){
        slidePair(pair,t);
        for(const leaf of pair)assert.ok(!bounds(leaf).intersectsBox(roofBox),leaf.name);
      }
      slidePair(pair,0);
    }
    const trips=bank?[[0,3],[3,wardLevel]]:[[0,1],[1,3]];
    for(const [from,to] of trips)for(const {start,end,length,sample} of journey(from,to,false,bank).legs){
      const samples=Math.ceil(length/2);
      for(let i=0;i<=samples;i++){
        const t=i/samples,pose=sample?.(t),at=k=>pose?pose[k]:start[k]+(end[k]-start[k])*t;
        cab.position.set(at('x'),at('y'),at('z'));cab.rotation.y=at('angle');
        assert.ok(!bounds(cab).intersectsBox(roofBox),cab.name+' at '+cab.position.toArray());
      }
    }
  }
  const suite=geo.root.getObjectByName('Holosuite inner leaves');
  const door=geo.roomDoors.find(d=>d.level===2&&d.near([suite.position.x,suite.position.z]));
  for(const t of [0,.5,1]){
    door.move(t);
    assert.ok(!bounds(suite).intersectsBox(roofBox));
  }
});
