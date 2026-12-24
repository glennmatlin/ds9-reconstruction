import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {materials} from '../src/station.js';
import film from './pedestal-cast-panels-samples.json' with {type:'json'};

const paints=materials(),root=buildCore(paints,{includeShoulder:false,castPedestalStudy:true});
const base=buildCore(materials(),{includeShoulder:false});
const preview=buildCore(materials(),{includeShoulder:false,preview:true,castPedestalStudy:true});
for(const model of [root,base,preview])model.updateMatrixWorld(true);
const ops=model=>model.getObjectByName('Ops and communications crown');
const parts=(model,name)=>ops(model).children.filter(o=>o.name===name);
const panels=parts(root,'Fitted pedestal cast panel');
const shell=ops(root).getObjectByName('Ops pedestal and neck');
const point=(mesh,i)=>new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld);
const points=mesh=>Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>point(mesh,i));
const radial=(angle,r=1,y=0)=>new Vector3(r*Math.cos(angle),y,r*Math.sin(angle));
const ray=new Raycaster();
ray.far=20;
function fromOutside(angle,y,tangentOffset=0){
  const outward=radial(angle),tangent=radial(angle+Math.PI/2);
  ray.set(radial(angle,40,y).addScaledVector(tangent,tangentOffset),outward.negate());
}

test('ten detailed pedestal cast panels are closed, outward and match the Blender points',t=>{
  assert.equal(panels.length,10);
  assert.equal(film.length,1600);
  let error=0,minVolume=Infinity,total=0;
  for(const [sector,mesh] of panels.entries()){
    const {index,attributes:{position}}=mesh.geometry;
    assert.equal(position.count,160);
    assert.equal(index.count/3,316);
    const stock=sector%3===0?paints.light:paints.hull;
    assert.notEqual(mesh.material,stock);
    assert.equal(mesh.material.name,'Operations cast skirt / '+stock.name);
    assert.equal(mesh.material.roughness,.60);
    const expected=stock.color.clone().multiplyScalar(.64);
    assert.ok(mesh.material.color.toArray().every((v,i)=>Math.abs(v-expected.toArray()[i])<1e-8));
    const edges=new Set();
    let volume=0;
    for(let i=0;i<position.count;i++)error=Math.max(error,point(mesh,i).distanceTo(new Vector3(...film[sector*160+i])));
    for(let i=0;i<index.count;i+=3){
      const corners=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      for(let j=0;j<3;j++){
        const a=corners[j],b=corners[(j+1)%3];
        assert.ok(a!==b&&!edges.has(a+'/'+b),'Invalid cast panel face');
        if(!edges.delete(b+'/'+a))edges.add(a+'/'+b);
      }
      const [a,b,c]=corners.map(k=>point(mesh,k));
      volume+=a.dot(b.cross(c))/6;
    }
    assert.equal(edges.size,0,'Open cast panel');
    assert.ok(volume>0,'Inward cast panel');
    minVolume=Math.min(minVolume,volume);
    total+=index.count/3;
  }
  assert.ok(error<.00002,'Blender coordinate deviation '+error);
  assert.equal(total,3160);
  assert.equal(parts(base,'Fitted pedestal cast panel').length,0);
  assert.equal(parts(preview,'Fitted pedestal cast panel').length,0);
  const hull=panels[1].material;
  assert.equal(parts(root,'Pedestal canted rib').length,10);
  assert.ok(parts(root,'Pedestal canted rib').every(rib=>rib.material===hull));
  assert.ok([base,preview].every(model=>parts(model,'Pedestal canted rib').every(rib=>rib.material.name==='Titanium')));
  t.diagnostic('1600 vertices, maximum '+error.toFixed(6)+' m; ten closed outward panels, minimum volume '+minVolume.toFixed(3)+' m³');
});

test('every cast face spans its existing pressure skin with embedded back and room clearance',t=>{
  let contacts=0,minEmbed=Infinity,minRelief=Infinity,minRoom=Infinity;
  for(const panel of panels){
    for(let row=0;row<7;row++)for(let column=0;column<9;column++){
      const i=row*10+column;
      const p=[i,i+1,i+10,i+11].map(k=>point(panel,k)).reduce((a,b)=>a.add(b),new Vector3()).multiplyScalar(.25);
      const angle=Math.atan2(p.z,p.x);
      fromOutside(angle,p.y);
      const hits=ray.intersectObject(panel,false),seat=ray.intersectObject(shell,false)[0];
      assert.ok(hits.length>=2&&seat,'Missing physical panel seat');
      minRelief=Math.min(minRelief,seat.distance-hits[0].distance);
      minEmbed=Math.min(minEmbed,hits.at(-1).distance-seat.distance);
      minRoom=Math.min(minRoom,Math.hypot(hits.at(-1).point.x,hits.at(-1).point.z)-23.84);
      contacts++;
    }
  }
  assert.equal(contacts,630);
  assert.ok(minEmbed>.10,'Panel detached '+minEmbed);
  assert.ok(minRelief>.16,'Panel relief '+minRelief);
  assert.ok(minRoom>1.25,'Transfer room margin '+minRoom);
  const known=new Set(['Ops pedestal and neck','Pedestal apron plate','Apron panel edge','Pedestal canted rib','Apron inspection cap','Fitted pedestal cast panel']);
  const panelBounds=panels.map(mesh=>new Box3().setFromObject(mesh));
  ops(root).traverse(mesh=>{
    if(!mesh.isMesh||known.has(mesh.name))return;
    const bounds=new Box3().setFromObject(mesh);
    assert.ok(panelBounds.every(panel=>!panel.intersectsBox(bounds)),mesh.name+' overlaps cast sleeve bounds');
  });
  t.diagnostic(contacts+' radial contacts, min '+minEmbed.toFixed(3)+'m embedded, '+minRelief.toFixed(3)+'m relief, '+minRoom.toFixed(3)+'m room margin');
});

test('every existing inspection cap remains rigidly mounted with exposed face and buried rear',t=>{
  const caps=parts(root,'Apron inspection cap'),original=parts(base,'Apron inspection cap');
  assert.equal(caps.length,10);
  let samples=0,front=Infinity,back=Infinity;
  for(const [sector,cap] of caps.entries()){
    assert.equal(cap.material.name,'Bronze');
    const {groups,index,attributes:{position}}=cap.geometry;
    assert.deepEqual(position.array,original[sector].geometry.attributes.position.array);
    const angle=sector*Math.PI/5,out=radial(angle),tangent=radial(angle+Math.PI/2);
    for(const side of [4,5]){
      const group=groups.find(g=>g.materialIndex===side);
      for(let face=group.start;face<group.start+group.count;face+=3){
        const corners=[0,1,2].map(k=>point(cap,index.getX(face+k)));
        for(let a=0;a<=5;a++)for(let b=0;a+b<=5;b++){
          const p=corners[0].clone().multiplyScalar(a/5).addScaledVector(corners[1],b/5)
            .addScaledVector(corners[2],1-a/5-b/5);
          fromOutside(angle,p.y,p.dot(tangent));
          const hit=ray.intersectObjects(panels,false)[0];
          assert.ok(hit,'Missing cap seat');
          const relative=p.dot(out)-hit.point.dot(out);
          if(side===4)front=Math.min(front,relative);else back=Math.min(back,-relative);
          samples++;
        }
      }
    }
  }
  assert.equal(samples,840);
  assert.ok(front>.10&&back>.08,'Cap face or mounting conflict '+[front,back]);
  t.diagnostic(samples+' cap face/perimeter checks, min front '+front.toFixed(4)+'m, min rear embed '+back.toFixed(4)+'m');
});

test('all canted ribs and bronze apron edges retain their clear physical seats',t=>{
  const ribs=parts(root,'Pedestal canted rib');
  let samples=0,ribFront=Infinity,ribBack=Infinity;
  for(const [i,rib] of ribs.entries()){
    const angle=(i+.5)*Math.PI/5,tangent=radial(angle+Math.PI/2);
    const xs=points(rib).map(p=>p.dot(tangent));
    for(const u of [.15,.5,.85])for(const y of [62.3,64,66,68,70,72,74,76,78,79.2]){
      fromOutside(angle,y,Math.min(...xs)+u*(Math.max(...xs)-Math.min(...xs)));
      const hits=ray.intersectObject(rib,false),seat=ray.intersectObject(shell,false)[0];
      assert.ok(hits.length>=2&&seat,'Rib not mounted');
      assert.equal(ray.intersectObjects(panels,false).length,0,'Cast panel crosses radial rib');
      ribFront=Math.min(ribFront,seat.distance-hits[0].distance);
      ribBack=Math.min(ribBack,hits.at(-1).distance-seat.distance);
      samples++;
    }
  }
  assert.equal(samples,300);
  assert.ok(ribFront>.30&&ribBack>.10);
  for(const name of ['Apron panel edge','Pedestal apron plate']){
    const stock=parts(root,name);
    assert.equal(stock.length,50);
    for(const mesh of stock){
      const p=points(mesh).reduce((a,b)=>a.add(b),new Vector3()).multiplyScalar(1/mesh.geometry.attributes.position.count);
      fromOutside(Math.atan2(p.z,p.x),p.y);
      const original=ray.intersectObject(mesh,false)[0],facing=ray.intersectObjects(panels,false)[0];
      assert.ok(original);
      if(name==='Apron panel edge')assert.ok(!facing||facing.distance>original.distance,'Bronze seam obscured');
      else assert.ok(facing&&facing.distance<original.distance,'Old panel intrudes beyond new casting');
    }
  }
  t.diagnostic(samples+' rib rays (min seat '+ribBack.toFixed(3)+'m, min visible relief '+ribFront.toFixed(3)+'m); all 50 seam centers and 50 old plate centers checked');
});

test('the detailed brow and collar keep their base alloys with separate cast finishes',()=>{
  for(const [part,key,gain] of [
    ['Recessed pedestal collar','dark',.36], ['Apron panel edge','bronze',.64], ['Apron inspection cap','bronze',.64],
  ]){
    const details=parts(root,part);
    assert.ok(details.length);
    for(const mesh of details){
      assert.notEqual(mesh.material,paints[key]);
      assert.ok(mesh.material.color.equals(paints[key].color.clone().multiplyScalar(gain)));
      assert.equal(mesh.material.roughness,.60);
    }
    for(const model of [base,preview]){
      assert.ok(parts(model,part).every(mesh=>mesh.material.color.equals(paints[key].color)));
    }
  }
});
