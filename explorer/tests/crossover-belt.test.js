import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import * as T from 'three';
import {beltPortSides,beltRadius,beltRows,beltSites,beltSkin,beltWidth,outerProfile} from '../src/crossover-belt.js';
import {assembledStation} from '../src/assembled-station.js';
import {buildBridges} from '../src/bridges.js';
import {materials} from '../src/station.js';
import belt from '../blender/src/exterior-crossover-belt.json' with {type:'json'};
import {crossoverBeltMap} from '../src/crossover-belt-map-data.js';

const point=(g,id)=>new T.Vector3().fromBufferAttribute(g.attributes.position,id);

function meshSignature(obj){
  const digest=createHash('sha256');
  for(const a of [obj.geometry.index,...Object.values(obj.geometry.attributes)])
    if(a)digest.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  return [obj.name,obj.material.name,obj.matrixWorld.toArray(),digest.digest('hex')].join('|');
}

function meshes(root){
  const result=[];
  root.updateWorldMatrix(true,true);
  root.traverse(obj=>{if(obj.isMesh)result.push(obj);});
  return result;
}

function census(root){
  const items=meshes(root);
  return {draws:items.length,triangles:items.reduce((sum,obj)=>sum+obj.geometry.index.count/3,0)};
}

test('all four compact side profiles retain the shared endpoints, knots, closed edges and outward roll',()=>{
  assert.deepEqual(beltRows,[295,324,348,372,411,429,455,485,493]);
  const stock=[...belt.outer];
  for(const [h,d] of stock){
    const i=outerProfile.findIndex(([z])=>z===h);
    if(i>=0){assert.equal(outerProfile[i][1],d);continue;}
    const hi=outerProfile.findIndex(([z])=>z>h);
    const [a,w]=outerProfile[hi-1],[b,v]=outerProfile[hi];
    assert.ok(Math.abs((h-a)*(v-w)-(d-w)*(b-a))/Math.hypot(b-a,v-w)<.15);
  }
  for(const sign of [-1,1])for(const side of [-1,1]){
    const {outer,closed}=beltSkin(sign,side);
    const edgeCounts=new Map(),positionKey=p=>p.toArray().map(n=>Math.round(n*1000)).join(',');
    let total=0;
    for(const g of [outer,...closed]){
      for(let i=0;i<g.index.count;i+=3){
        const [a,b,c]=[0,1,2].map(j=>point(g,g.index.getX(i+j)));
        assert.ok(new T.Triangle(a,b,c).getArea()>1e-6);
        if(g===outer&&Math.abs((a.y+b.y+c.y)/3)<9.3){
          const n=b.clone().sub(a).cross(c.clone().sub(a));
          assert.ok(n.z*side>0);
        }
        const points=[a,b,c].map(positionKey);
        for(let j=0;j<3;j++){
          const from=points[j],to=points[(j+1)%3],key=[from,to].sort().join('/');
          const count=edgeCounts.get(key)??[0,0];
          count[0]++;
          count[1]+=from<to?1:-1;
          edgeCounts.set(key,count);
        }
        total++;
      }
    }
    assert.ok([...edgeCounts.values()].every(([count,orientation])=>count===2&&orientation===0),
      'Unclosed or reversed skin edge');
    assert.equal(outer.index.count/3,144);
    assert.equal(total,212);
  }
});

test('all 300 window disks replace only old rectangular openings and remain first hits',()=>{
  const control=buildBridges(materials(),{omitSeatedFaces:true,exteriorShoulder:true,exteriorRoof:true});
  const candidate=buildBridges(materials(),{omitSeatedFaces:true,exteriorShoulder:true,exteriorRoof:true,exteriorBelt:true});
  control.updateMatrixWorld(true);candidate.updateMatrixWorld(true);
  const legacyLamp=o=>o.geometry?.type==='BoxGeometry'&&o.scale.x===3.4&&o.scale.y===1.5&&o.scale.z===1
    &&['Window light','Glazing'].includes(o.material?.name);
  const commonOld=meshes(control).filter(o=>!legacyLamp(o)).map(meshSignature).sort();
  const commonNew=meshes(candidate).filter(o=>!o.name.startsWith('Crossover rolled flank')&&o.name!=='Crossover round viewport').map(meshSignature).sort();
  assert.deepEqual(commonNew,commonOld);
  assert.equal(meshes(control).filter(legacyLamp).length,300);
  const ray=new T.Raycaster();
  let dark=0,lit=0;
  for(const arm of candidate.children.filter(o=>o.name.startsWith('Crossover '))){
    const disks=arm.children.filter(o=>o.name==='Crossover round viewport');
    assert.equal(disks.length,100);
    const local=new T.Group();
    for(const child of arm.children)local.add(child.clone());
    local.updateMatrixWorld(true);
    for(const sign of [-1,1])for(const side of [-1,1]){
      const sites=beltSites(sign);
      assert.equal(sites.length,25);
      for(const [i,x] of sites.entries()){
        const z=side*(beltWidth(x)+5);
        ray.set(new T.Vector3(x,sign*belt.height,z),new T.Vector3(0,0,-side));
        ray.far=5;
        const hit=ray.intersectObject(local,true)[0];
        assert.equal(hit?.object.name,'Crossover round viewport','Port first hit '+[x,sign,side]);
        assert.equal(hit.object.geometry.index.count/3,beltPortSides-2);
        const expected=i%4===0?'Glazing':'Window light';
        assert.equal(hit.object.material.name,expected);
        const radius=hit.object.geometry.attributes.position;
        for(let j=0;j<radius.count;j++){
          assert.ok(Math.abs(Math.hypot(radius.getX(j)-x,radius.getY(j)-sign*belt.height)-beltRadius)<.0001);
          assert.ok(Math.abs(Math.abs(radius.getZ(j))-beltWidth(radius.getX(j))-2.386)<.0001);
        }
        if(expected==='Glazing')dark++;else lit++;
        const testX=x+1.5;
        ray.set(new T.Vector3(testX,sign*belt.height,side*(beltWidth(testX)+5)),new T.Vector3(0,0,-side));
        assert.equal(ray.intersectObject(local,true)[0]?.object.name,'Crossover rolled flank outer');
      }
    }
  }
  assert.deepEqual([dark,lit],[84,216]);
});

test('default full station keeps stock non-flank geometry and compact atlas composition',t=>{
  const control=assembledStation({finishCrossoverBelt:false}),candidate=assembledStation();
  const old=census(control),next=census(candidate);
  assert.equal(old.draws,next.draws);
  assert.ok(next.draws<180&&next.triangles<500000);
  assert.ok(next.triangles-old.triangles<=1500);
  const before=meshes(control),after=meshes(candidate);
  let selected=0;
  for(const [i,obj] of after.entries()){
    const previous=before[i];
    assert.equal(obj.name,previous.name);
    if(!/^Crossover [123] \/ (Titanium|Glazing|Window light)$/.test(obj.name))
      assert.equal(meshSignature(obj),meshSignature(previous),obj.name);
    if(!obj.geometry.attributes.crossoverBeltCoord)continue;
    const {geometry:g}=obj,{crossoverBeltCoord:field,crossoverCoord}=g.attributes;
    for(let j=0;j<g.index.count;j+=3){
      const ids=[0,1,2].map(k=>g.index.getX(j+k));
      assert.ok(ids.every(id=>field.getZ(id)===field.getZ(ids[0])));
      if(field.getZ(ids[0])===0)continue;
      selected++;
      for(const id of ids){
        assert.equal(crossoverCoord.getZ(id),0);
        assert.ok(field.getX(id)>=0&&field.getX(id)<=1&&field.getY(id)>0&&field.getY(id)<1);
      }
    }
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    obj.material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.crossoverAtlas.value);
    assert.equal(shader.uniforms.crossoverBeltAtlas.value.name,'Crossover flank pigment and rolled metal');
    assert.match(shader.fragmentShader,/crossoverBeltField.z>\.5/);
    assert.match(shader.fragmentShader,/beltTexel.r\*\(255.0\/224.0\)\*beltTexel.b/);
  }
  assert.equal(selected,1728);
  t.diagnostic(JSON.stringify({old,next,selected}));
});

test('the parent map is available as the original 2048 by 384 PNG',()=>{
  const bytes=Buffer.from(crossoverBeltMap.split(',')[1],'base64');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],belt.size);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'1cc81ccf586b4e4ae25a1000dd7ccc565a93bf041574d8d8a551b21492e6ac94');
});
