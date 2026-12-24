import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {buildPylons} from '../src/pylons.js';
import {primary} from '../src/primary-plan.js';
import {deck} from '../src/ring-layout.js';
import {transit} from '../src/transit-plan.js';
import {rootPanels,rack} from '../src/pylon-foot.js';

const mat=materials();
const pylons=buildPylons(mat);
pylons.updateMatrixWorld(true);
const upper=pylons.getObjectByName('Upper docking pylon 1');
const assembly=name=>upper.children.filter(c=>c.name===name);
const plates='Stepped pylon root plates';
const foot='Flared pylon foot';
const teeth='Paired pylon rack';


function watertight(meshes){
  const edges=new Map();
  for(const mesh of meshes){
    const {index,attributes:{position}}=mesh.geometry;
    const point=i=>new Vector3().fromBufferAttribute(position,index?index.getX(i):i);
    for(let i=0;i<(index?.count??position.count);i+=3){
      const a=point(i),b=point(i+1),c=point(i+2);
      assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).length()>1e-7);
      const v=[a,b,c].map(p=>p.toArray().join(','));
      for(let j=0;j<3;j++){
        const k=v[j]+' / '+v[(j+1)%3];
        assert.ok(!edges.has(k),'Repeated directed edge '+k);
        edges.set(k,v[(j+1)%3]+' / '+v[j]);
      }
    }
  }
  assert.ok(edges.size>0);
  for(const reverse of edges.values())assert.ok(edges.has(reverse),'Missing return '+reverse);
}

test('both castings and all plate skins close across their material boundaries on all six blades',()=>{
  const check=assembly(foot);
  assert.equal(check.length,2);
  check.forEach(m=>watertight([m]));
  watertight(assembly(plates));
  for(const pair of pylons.children){
    for(const blade of pair.children){
      for(const name of [foot,plates,teeth]){
        const meshes=blade.children.filter(o=>o.name===name);
        assert.deepEqual(meshes.map(o=>o.geometry.uuid),assembly(name).map(o=>o.geometry.uuid));
      }
    }
  }
});

const direction=new Vector3(-1,0,0);
const ray=new Raycaster();
const skin=assembly('Tapered curved hull').concat(assembly(foot));
test('the guide and the pressure hull stay behind both faces of the stepped covers',()=>{
  let checked=0;
  for(const panel of rootPanels){
    for(let i=1;i<panel.length;i++){
      for(const t of [.1,.4,.5,.8,.9]){
        const [y,l,r]=panel[i].map((v,j)=>panel[i-1][j]+(v-panel[i-1][j])*t);
        for(const sign of [-1,1])for(const f of [.1,.3,.5,.7,.9]){
          const z=sign*(l+(r-l)*f);
          ray.set(new Vector3(740,y,z),direction);
          const first=ray.intersectObject(upper)[0];
          const support=ray.intersectObjects(skin,false)[0];
          assert.equal(first.object.name,plates,'Exposed guide at '+[y,z]);
          assert.notEqual(first.object.material,mat.dark);
          assert.ok(first.distance<support.distance);
          checked++;
        }
      }
    }
  }
  assert.equal(checked,700);
});

test('rack valleys seat in the pressure skin and the 120 folded tips remain exposed',()=>{
  const racks=assembly(teeth);
  assert.equal(racks.length,2);
  let crowns=0;
  for(const mesh of racks){
    const pos=mesh.geometry.attributes.position;
    const rows=new Map();
    for(let j=0;j<pos.count;j++){
      const p=new Vector3().fromBufferAttribute(pos,j);
      if(Math.abs(p.z)>.7)rows.set(p.y,p);
    }
    assert.equal(rows.size,2*rack.count+1);
    for(const [i,{x,y,z}] of [...rows.values()].entries()){
      ray.set(new Vector3(740,y,z),direction);
      const surface=ray.intersectObjects(skin,false)[0].point.x;
      if(i%2){
        assert.ok(x>surface+.20);
        crowns++;
      }else{
        assert.ok(x<surface-.20);
        assert.ok(Math.abs(y-rack.start-i/2*rack.pitch)<1e-5);
      }
    }
  }
  assert.equal(crowns,120);
});

test('every primary gate has a clear view across its full pressure oval from outside',t=>{
  const docking=buildDocking(mat);
  docking.updateMatrixWorld(true);
  const ray=new Raycaster(),aim=new Vector3(),inward=new Vector3();
  let nearest=Infinity,checked=0;
  for(const [i,axis] of pylons.children.entries()){
    const dock=docking.getObjectByName('Primary docking port '+120*i+'°');
    const panel=dock.getObjectByName('Closed 81.5 by 36.7 metre swing panel');
    assert.equal(dock.userData.connection.faceRadiusMetres,primary.face);
    assert.ok(panel);
    inward.set(-1,0,0).transformDirection(axis.matrixWorld);
    for(const r of [.34,.5,.66,.82,.95,.985]){
      for(let step=0;step<48;step++){
        const theta=(step+.37)*Math.PI/24;
        const z=r*40.75*Math.cos(theta),v=r*18.35*Math.sin(theta);
        if(Math.hypot(z,v)<transit.outer+.05)continue;
        aim.set(740,deck+transit.axis+v,z).applyMatrix4(axis.matrixWorld);
        ray.set(aim,inward);
        const [face]=ray.intersectObject(panel,false);
        const [blade]=ray.intersectObject(axis);
        assert.ok(face,'No pressure panel at '+[i,v,z]);
        const gap=blade?blade.distance-face.distance:Infinity;
        assert.ok(gap>1.20,'Pylon obstructs oval at '+[i,v,z,gap]);
        nearest=Math.min(nearest,gap);
        checked++;
      }
    }
  }
  assert.ok(nearest<6&&checked>=810);
  t.diagnostic(checked+' forward gate rays, minimum pylon setback '+nearest.toFixed(3)+' m');
});

test('both returns of every long pylon rail enter the curved hull between stations',t=>{
  const skin=upper.getObjectByName('Tapered curved hull');
  const rails=assembly('Raised longitudinal rail');
  assert.equal(rails.length,4);
  const point=new Vector3(),end=new Vector3(),ray=new Raycaster();
  let minimum=Infinity,checks=0;
  for(const part of rails){
    const pos=part.geometry.attributes.position;
    assert.equal(pos.count%5,0);
    for(let j=0;j<pos.count-5;j+=5)for(const edge of [0,4]){
      for(const f of [0,.25,.5,.75,1]){
        point.fromBufferAttribute(pos,j+edge).lerp(end.fromBufferAttribute(pos,j+edge+5),f);
        point.applyMatrix4(part.matrixWorld);
        const sign=Math.sign(point.z);
        ray.set(new Vector3(point.x,point.y,sign*90),new Vector3(0,0,-sign));
        const hit=ray.intersectObject(skin,false)[0];
        assert.ok(hit,'Missing flank behind rail');
        minimum=Math.min(minimum,Math.abs(hit.point.z)-Math.abs(point.z));
        checks++;
      }
    }
  }
  assert.ok(checks>=1800&&minimum>.08,'Unseated rail, overlap '+minimum);
  t.diagnostic(checks+' rail contacts, minimum overlap '+minimum.toFixed(3)+' m');
});
