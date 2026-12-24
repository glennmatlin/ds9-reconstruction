import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ShaderLib,Vector3} from 'three';
import {assembledStages} from '../src/assembled-station.js';
import {heightAt,hullGrade} from '../src/elevations.js';
import {attachCrossoverFlanks} from '../src/crossover-flank116.js';
import {crossoverFlank116PNG} from '../src/crossover-flank116-map-data.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<.000002,`${a} != ${b}`);
const localWidth=[[121,29.718338],[150.868454,30.596823],[214,39.170242],[231.824402,41.590839]];
function crossovers(options){
  for(const {root,name} of assembledStages(options))if(name==='Crossovers')return root;
  throw Error('Missing crossovers');
}

test('only the exact 54 exposed inboard crossover wall triangles carry the measured chart',t=>{
  const png=Buffer.from(crossoverFlank116PNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1920,768]);
  assert.equal(createHash('sha256').update(png).digest('hex'),'9e00086a9f5af66f33be777c323012915cfaab43f7daaabd48803cb5076b6c27');
  const root=crossovers(),atlases=new Set(),counts={};
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry,uv=g.attributes.crossoverFlankCoord;
    if(!/^Crossover [123] \/ Oxidized metal$/.test(mesh.name)){
      assert.equal(uv,undefined);
      return;
    }
    assert.ok(uv);
    const {position:p}=g.attributes,ids=g.index.array;
    const sides={[-1]:0,1:0};
    let marked=0;
    for(let i=0;i<ids.length;i+=3){
      const tri=Array.from(ids.slice(i,i+3)),pts=tri.map(id=>new Vector3().fromBufferAttribute(p,id));
      const flags=tri.map(id=>uv.getZ(id));
      assert.ok(flags.every(x=>x===flags[0]));
      if(!flags[0])continue;
      marked++;
      const side=Math.sign(pts[0].z);
      const normal=pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
      assert.ok(Math.abs(normal.y)<.0001&&Math.abs(normal.z)>.97);
      sides[side]++;
      for(const [j,{x,y,z}] of pts.entries()){
        const h=y-heightAt(hullGrade,x);
        assert.ok(x>=121-.001&&x<=231.825&&Math.abs(h)<=9.5001);
        assert.ok(Math.abs(Math.abs(z)-heightAt(localWidth,x))<.001);
        close(uv.getX(tri[j]),(x-117)/120);
        close(uv.getY(tri[j]),(z>0?.25:.75)+h/48);
      }
    }
    assert.deepEqual(sides,{[-1]:9,1:9});assert.equal(marked,18);
    counts[mesh.name]=marked;
    const copy=g.clone();copy.deleteAttribute('crossoverFlankCoord');
    const prior=Object.fromEntries(Object.entries(copy.attributes).map(([name,a])=>[name,a.array.slice()]));
    const indices=copy.index.array.slice();
    attachCrossoverFlanks(copy);
    for(const [name,values] of Object.entries(prior))assert.deepEqual(copy.attributes[name].array,values,name);
    assert.deepEqual(copy.index.array,indices);
    assert.deepEqual(copy.attributes.crossoverFlankCoord.array,uv.array);
    copy.dispose();
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/crossoverFlankField.z>.5/);
    assert.match(shader.fragmentShader,/255.0\/224.0/);
    assert.match(shader.fragmentShader,/flankGradient=.19/);
    assert.match(shader.fragmentShader,/crossoverPlate/);
    const atlas=shader.uniforms.crossoverFlankAtlas.value;
    assert.deepEqual([...atlas.image.data],[224,128,0,255]);atlases.add(atlas);
  });
  assert.equal(atlases.size,1);assert.equal(Object.keys(counts).length,3);
  t.diagnostic(JSON.stringify(counts));
});

test('the full-detail model bypasses the compact inboard crossover flank field',()=>{
  const root=crossovers({fullDetail:true,fitCoreCastings:false,finishReceivers:false});
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    assert.equal(mesh.geometry.attributes.crossoverFlankCoord,undefined);
    assert.equal(mesh.material.userData.crossoverFlankFinish,undefined);
  });
});
