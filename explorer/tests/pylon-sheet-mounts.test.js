import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';

const families=new Set(['Covered pylon rib edge','Pylon rib armor','Pallet base cover',
  'Pallet base step','Vent return under pallet']);

function face(mesh,k,offset=new Vector3()){
  const {index,attributes:{position}}=mesh.geometry;
  const points=[0,1,2].map(i=>new Vector3().fromBufferAttribute(position,index.getX(k+i))
    .add(offset).applyMatrix4(mesh.matrixWorld));
  return {points,box:new Box3().setFromPoints(points),triangle:new Triangle(...points)};
}

function faces(mesh,offset=new Vector3()){
  return Array.from({length:mesh.geometry.index.count/3},(_,k)=>face(mesh,k*3,offset));
}

const ray=new Ray(),vector=new Vector3(),intersection=new Vector3();
function crosses(a,b){
  for(let i=0;i<3;i++){
    const p=a.points[i],q=a.points[(i+1)%3],length=vector.subVectors(q,p).length();
    if(length<1e-8)continue;
    ray.set(p,vector.divideScalar(length));
    const hit=ray.intersectTriangle(...b.points,false,intersection);
    if(hit&&hit.distanceTo(p)<=length+1e-6)return true;
  }
  return false;
}

function touches(tab,carrier){
  return carrier.some(triangle=>tab.box.intersectsBox(triangle.box)&&
    (crosses(tab,triangle)||crosses(triangle,tab)));
}

test('all compact blade-sheet mounts directly enter their named carriers and retain their original face buffers',t=>{
  const palette=materials();
  const full=buildPylons(palette,{pocketDetail:'detail'});
  const preview=buildPylons(palette,{pocketDetail:'preview',fitRootCladding:true});
  full.updateMatrixWorld(true);preview.updateMatrixWorld(true);
  const result={sheets:0,returns:0,negative:0,fifth:0,fifthAlreadySeated:0,byFamily:{}};
  for(const axis of preview.children)for(const blade of axis.children){
    const stock=full.getObjectByName(blade.name);
    const old=stock.children.filter(obj=>families.has(obj.name));
    assert.equal(old.filter(o=>o.name==='Vent return under pallet').length,8);
    const retained=old.filter(o=>o.name!=='Vent return under pallet');
    const next=blade.children.filter(obj=>families.has(obj.name));
    const pressure=blade.getObjectByName('Tapered curved hull');
    const pressureFaces=faces(pressure);
    let bed,base,step;
    assert.equal(old.length,52);
    assert.equal(next.length,retained.length);
    assert.equal(next.filter(o=>o.name==='Vent return under pallet').length,0);
    for(const [i,part] of next.entries()){
      const previous=retained[i],a=previous.geometry,b=part.geometry;
      assert.equal(part.name,previous.name);
      const name=part.name;
      const p=a.attributes.position,minY=Math.min(...Array.from({length:p.count},(_,j)=>p.getY(j)));
      assert.deepEqual(b.index.array.slice(0,a.index.count),a.index.array);
      for(const attr of ['position','normal']){
        assert.deepEqual(b.attributes[attr].array.slice(0,a.attributes[attr].array.length),a.attributes[attr].array);
      }
      let carrier,expected;
      if(name==='Covered pylon rib edge'){
        bed=part;
        carrier=pressureFaces;expected=2;
      }else if(name==='Pylon rib armor'){
        carrier=faces(bed);expected=2;
      }else if(name==='Pallet base cover'){
        base=part;carrier=pressureFaces;expected=2;
      }else if(name==='Pallet base step'){
        step=part;carrier=faces(base);expected=2;
      }else{
        carrier=faces(step);expected=1;
      }
      if(minY>=430){
        result.fifth++;
        // The outboard tips miss their carrier. Inboard tips already make
        // contact on the cusp where the pressure profile bends sharply.
        if(a.attributes.normal.getX(0)>0){
          expected=1;
        }else{
          assert.equal(b.index.count,a.index.count);
          assert.ok(faces(part).some(tri=>touches(tri,carrier)),blade.name+' '+name+' inboard tip unseated');
          assert.ok(!faces(part,new Vector3(-5,0,0)).some(tri=>touches(tri,carrier)));
          result.fifthAlreadySeated++;
          result.sheets++;
          continue;
        }
      }
      assert.equal(b.index.count-a.index.count,expected*3);
      result.sheets++;
      const original=new Set(Array.from({length:p.count},(_,j)=>
        new Vector3().fromBufferAttribute(p,j).toArray().join(',')));
      for(let k=a.index.count;k<b.index.count;k+=3){
        const tab=face(part,k);
        assert.ok(tab.triangle.getArea()>0.0001);
        for(const j of [0,1]){
          const v=new Vector3().fromBufferAttribute(b.attributes.position,b.index.getX(k+j));
          assert.ok(original.has(v.toArray().join(',')),'Lost the original folded edge');
        }
        assert.ok(touches(tab,carrier),blade.name+' '+name+' return disconnected');
        const [outerA,outerB,seat]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(b.attributes.position,b.index.getX(k+j)));
        const out=outerA.lerp(outerB,.5).sub(seat).normalize().multiplyScalar(300);
        assert.ok(!touches(face(part,k,out),carrier),blade.name+' '+name+' detached negative contacts its support');
        result.returns++;result.negative++;
      }
      result.byFamily[name]=(result.byFamily[name]??0)+expected;
    }
  }
  assert.equal(result.sheets,264);
  // Per blade: two pallet bases and two steps get two supports each,
  // the painted service grille replaces the eight old vent returns. Four
  // groups of four radial sheets in the two faces get two supports, and
  // four outboard fifth-tip sheets get one.
  const expectedPerBlade=2*2+2*2+4*8*2+4;
  assert.equal(result.returns,6*expectedPerBlade);
  assert.equal(result.fifth,48);
  assert.equal(result.fifthAlreadySeated,24);
  assert.equal(result.negative,result.returns);
  t.diagnostic(JSON.stringify(result));
});
