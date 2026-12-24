import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,ShaderLib,Vector3} from 'three';
import {createHash} from 'node:crypto';
import {hoodPNG} from '../src/grille-hood115-map-data.js';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';
import {assembledStation} from '../src/assembled-station.js';
import {housingField,collectHousingFaces} from '../src/grille-housing-faces.js';
import {collectJawGuides} from '../src/jaw-guide115-finish.js';

const V=(...p)=>new Vector3(...p);
const near=(a,b,e=.0003)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
function pods(model){const result=[];model.traverse(o=>{if(o.name.startsWith('Rim housing '))result.push(o);});return result;}
function points(geometry){return Array.from({length:geometry.attributes.position.count},(_,i)=>V().fromBufferAttribute(geometry.attributes.position,i));}
const crest=[-23.33,-20.93,-19.73,-17.33,-16.13,-13.73];
function ribs(pod){
  const p=points(pod.getObjectByName('Grille casting / Oxidized metal').geometry),out=[];
  for(let i=0;i<p.length;i+=4){
    const quad=p.slice(i,i+4),heights=quad.map(v=>Math.abs(v.y));
    if(quad.length===4&&Math.abs(Math.min(...heights)-2.75)<.0001&&Math.abs(Math.max(...heights)-2.86)<.0001)
      out.push(quad);
  }
  return out;
}
const stockFloor=pod=>points(pod.getObjectByName('Grille casting / Oxidized metal').geometry)
  .filter(p=>Math.abs(Math.abs(p.y)-2.484)<.0001);

function expectedRib(x,d,h,side,scale,kind){
  const swing=Math.max(0,Math.min(1,(x+24.6)/.64,(-12.57-x)/.64))*.41;
  const a=x+(4.1-d)/5.3*swing;
  let inset=1.23-.018*Math.max(0,Math.abs(a)-12);
  if(kind===2)inset*=Math.min(1,Math.max(0,-a/12.5));
  const depth=kind===-1||d<=4.65?d:d-inset*(d-4.65)/(7.47-4.65);
  return V(-depth,side*(2.75+h),-a*scale);
}

test('all 108 compact lids carry the registered hood profile, physical ridge seats and unchanged grille castings',t=>{
  const options={previewArches:true,previewHinge:true,previewGrilles:true};
  const control=buildDocking(materials(),{...options,mirrorLids:false});
  const next=buildDocking(materials(),options);
  control.updateMatrixWorld(true);next.updateMatrixWorld(true);
  const a=pods(control),b=pods(next),ray=new Raycaster();
  assert.equal(a.length,54);assert.equal(b.length,54);
  let count=0,seats=0,negative=0,berth=0,untouched=0;
  const variants={[-1]:0,1:0,2:0};
  for(const [i,pod] of b.entries()){
    const old=a[i],w=pod.userData.faceWidth/2,scale=w/25.14;
    assert.equal(old.userData.mirrorLids,false);assert.equal(pod.userData.mirrorLids,true);
    if(pod.userData.upperHoodKind===2)berth++;
    variants[-1]++;variants[pod.userData.upperHoodKind]++;
    const target=ribs(pod);
    assert.equal(target.length,12);
    const carrier=pod.getObjectByName('Grille casting / Titanium');
    for(const [j,quad] of target.entries()){
      const s=Math.sign(quad[0].y),x=crest[j%6],kind=s===-1?-1:pod.userData.upperHoodKind;
      const expected=[expectedRib(x-.48,6.76,0,s,scale,kind),expectedRib(x-.48,1.51,0,s,scale,kind),
        expectedRib(x-.18,1.51,.11,s,scale,kind),expectedRib(x-.18,6.76,.11,s,scale,kind)];
      for(const [k,p] of quad.entries()){
        const q=expected[k];near(p.x,q.x);near(p.y,q.y);near(p.z,q.z);
        assert.ok(p.z>.51*w);
      }
      for(const f of [.15,.5,.85]){
        const point=quad[0].clone().lerp(quad[1],f);
        const start=pod.localToWorld(point.clone().add(V(0,s*.20,0))),out=V(0,-s,0);
        ray.set(start,out);ray.far=.22;
        const first=ray.intersectObject(carrier)[0];assert.ok(first);
        near(first.distance,.20);
        ray.set(start.clone().add(V(0,s*.45,0)),out);
        assert.equal(ray.intersectObject(carrier).length,0);
        seats++;negative++;
      }
      count++;
    }
    const floor=stockFloor(pod);
    assert.equal(floor.length,8);
    for(const p of floor){
      assert.ok(Math.abs(p.x+4.24)<.0001||Math.abs(p.x+2.15)<.0001);
      assert.ok(Math.abs(p.z+8.58*scale)<.0001||Math.abs(p.z-11.84*scale)<.0001);
    }
    const screen=pod.getObjectByName('Grille perforated face').geometry,oldScreen=old.getObjectByName('Grille perforated face').geometry;
    assert.deepEqual(screen.index.array,oldScreen.index.array);
    for(const [name,a] of Object.entries(oldScreen.attributes))assert.deepEqual(screen.attributes[name].array,a.array);
    for(const name of ['Titanium','Pale alloy','Oxidized metal','Recess']){
      const label='Grille casting / '+name;
      const before=points(old.getObjectByName(label).geometry),after=points(pod.getObjectByName(label).geometry);
      assert.equal(before.length,after.length);
      for(let i=0;i<before.length;i+=4){
        const quad=before.slice(i,i+4),next=after.slice(i,i+4);
        if(quad.every(p=>Math.abs(p.y)>=2.31&&p.x<=-.48+.0001&&p.x>=-7.90-.0001&&Math.abs(p.z)<=w+.001)
           &&next.every(p=>Math.abs(p.y)>=2.31))continue;
        assert.deepEqual(quad.map(p=>p.toArray()),next.map(p=>p.toArray()));
        untouched++;
      }
    }
    for(const side of [-1,1]){
      const kind=side===-1?-1:pod.userData.upperHoodKind;
      for(const x of [14.28,17.98]){
        const z=-x*scale;
        const quality=housingField([[-3.86,side*2.75,z],[-3.85,side*2.75,z],[-3.86,side*2.75,z+.01]],2*w,true,kind);
        near(quality.uv[0][0],(3+(.5+x/50.28)*1017+.5)/1024);
        assert.equal(quality.uv[0][2],2);
      }
    }
    const cheek=[[-4,.0,w],[-4,1,w],[-3,0,w]];
    const previous=housingField(cheek,2*w,false),current=housingField(cheek,2*w,true,1);
    for(let j=0;j<3;j++){
      near(previous.uv[j][0],current.uv[j][0]);
      near(current.uv[j][1],.5+.5*previous.uv[j][1]);
    }
  }
  assert.equal(count,648);assert.equal(seats,1944);assert.equal(negative,1944);assert.equal(berth,3);
  assert.deepEqual(variants,{1:51,2:3,[-1]:54});
  const fields=collectHousingFaces(next);
  assert.deepEqual([...fields].map(([name,faces])=>[name,faces.size]),[['Titanium',1512],['Pale alloy',1296],['Oxidized metal',1512]]);
  const png=Buffer.from(hoodPNG,'base64');
  assert.equal(png.readUInt32BE(16),1024);assert.equal(png.readUInt32BE(20),1024);
  assert.equal(createHash('sha256').update(png).digest('hex'),'5d9fddc110676f7586036483b5ddacae353d8695e3073fe2756e0096359b207e');
  t.diagnostic(JSON.stringify({lids:108,ribs:count,seats,negative,untouched,variants}));
});

test('the slotted compact jaw relief is restricted to the existing triangular seats and guide rails with the pin untouched',t=>{
  const dock=buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true});
  dock.updateMatrixWorld(true);
  const source=collectJawGuides(dock),collars=[],shoulders=[];
  dock.traverse(o=>{
    if(o.name==='Primary recessed oval docking collar')collars.push(o);
    if(o.name==='Recessed triangular jaw shoulder')shoulders.push(o);
  });
  assert.equal(shoulders.length,6);
  for(const shoulder of shoulders){
    assert.equal(shoulder.material.name,'Oxidized metal');
    assert.equal((shoulder.geometry.index?.count??shoulder.geometry.attributes.position.count)/3,24);
  }
  assert.equal(source.get('Oxidized metal').size,312);
  assert.equal(source.get('Bronze').size,168);
  assert.equal(source.get('Recess').size,0);
  assert.equal(collars.length,3);
  const ray=new Raycaster(),names=new Set(['Recessed triangular jaw shoulder','Jaw guide rail','Jaw seat frame']);
  let carriers=0,other=0;
  for(const collar of collars){
    for(const sign of [-1,1])for(const side of [-1,1]){
      for(const u of [26,26.75,27.8,28.25,29.4,30]){
        const h=side*(33.55-u)*.402;
        const point=collar.localToWorld(V(8,h,sign*u));
        const direction=V(-1,0,0).transformDirection(collar.matrixWorld);
        ray.set(point,direction);ray.far=20;
        const hit=ray.intersectObject(collar,true)[0];
        assert.ok(hit);
        if(names.has(hit.object.name))carriers++;
        else other++;
      }
    }
  }
  assert.ok(carriers>other,'Other fittings cover the projected guide field');
  const model=assembledStation(),counts={};
  model.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.attributes.jawGuideCoord)return;
    const uv=mesh.geometry.attributes.jawGuideCoord,ids=mesh.geometry.index.array;
    let count=0;
    for(let i=0;i<ids.length;i+=3){
      const flags=[0,1,2].map(j=>uv.getZ(ids[i+j])>.5);
      assert.ok(flags.every(f=>f===flags[0]));
      if(flags[0])count++;
    }
    const name=mesh.material.name;
    assert.equal(count,source.get(name).size);
    counts[name]=count;
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/guideSlotEdge\(guideU,guideH,26.12,27.37\)/);
    assert.match(shader.fragmentShader,/guideMask=guideBody\*step\(.5,jawGuideField.z\)/);
    assert.ok(mesh.material.userData.jawGuideFinish);
  });
  assert.equal(Object.keys(counts).length,3);
  t.diagnostic(JSON.stringify({carriers,other,tagged:counts}));
});
