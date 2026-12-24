import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {studyPage} from '../enterprise/build.mjs';

const read = name => readFileSync(new URL('../enterprise/'+name,import.meta.url));
const views=JSON.parse(read('data/views.json'));
test('Enterprise sheets retain independent scales and all 75 measured landmarks',()=>{
  const expected=[.215548,.728235,.727166,.300163,.300163,.215066,.210269,.207226,.215971];
  assert.deepEqual(views.map(v=>v.points.length),[12,18,15,7,8,3,4,4,4]);
  assert.equal(new Set(views.map(v=>v.key)).size,9);
  views.forEach((v,i)=>{
    const [l,t,r,b]=v.box;
    assert.ok(0<=l && l<r && r<v.basis[0] && 0<=t && t<b && b<v.basis[1]);
    const ratio=v.vertical?(r-l)/(b-t):(b-t)/(r-l);
    assert.equal(Number(ratio.toFixed(6)),expected[i]);
    assert.equal(v.referenceMetres,[3,4].includes(i)?463.73:642.51);
    for(const [label,x,y] of v.points) {
      assert.ok(label && x>=l && x<=r && y>=t && y<=b,label);
    }
  });
});
test('deck numbering preserves both hulls on 8 through 16',()=>{
  const decks=JSON.parse(read('data/decks.json'));
  assert.equal(decks.length,42);
  decks.forEach(([n,s,h],i)=>{
    assert.equal(n,i+1);
    assert.equal(Boolean(s),n<=16);
    assert.equal(Boolean(h),n>=8);
  });
});
test('viewer reads the three self-contained GLBs with five materials each',()=>{
  const readShip=runInNewContext(read('src/orbit.js')+'\nreadShip',{atob,TextDecoder});
  for(const [name,n] of [['Shield',3332],['Arrowhead',3720],['Crescent',4572]]){
    const bytes=read(name+'.glb');
    const g=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.equal(g.nodes.length,1);
    assert.equal(g.nodes[0].mesh,0);
    assert.equal(g.buffers.length,1);
    assert.ok(!g.buffers[0].uri && !g.images && !g.cameras && !g.animations);
    const {parts,span}=readShip(bytes.toString('base64'));
    assert.equal(parts.length,5);
    assert.ok(span.every(x=>x>0 && Number.isFinite(x)));
    assert.equal(parts.reduce((s,p)=>s+p.indices.length/3,0),n);
    for(const p of parts){
      assert.equal(p.pos.length,p.norm.length);
      assert.ok(p.indices.every(x=>3*x<p.pos.length));
    }
  }
});
test('the standalone viewer rebuilds exactly and the plate has no text metadata',()=>{
  const page=studyPage();
  assert.equal(read('Study.html').toString(),page);
  assert.doesNotMatch(page,/<script[^>]+src=|<link[^>]+href=|fetch\(|\/Users\/|file:\/\//i);
  const png=read('Concepts.png');
  for(let i=8;i<png.length;i+=12+png.readUInt32BE(i)){
    assert.ok(['IHDR','IDAT','IEND','gAMA','sRGB','cHRM','pHYs'].includes(png.toString('ascii',i+4,i+8)));
  }
});
