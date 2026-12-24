import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {Group} from 'three';
import {primaryCollar} from '../src/docking-collar.js';
import {primary} from '../src/primary-plan.js';
import {deck} from '../src/ring-layout.js';
import {materials} from '../src/station.js';

const sha=value=>createHash('sha256').update(value).digest('hex');
const S=15,EPS=.0002;
const near=(a,b,tol=EPS)=>assert.ok(Math.abs(a-b)<=tol,`${a} differs from ${b}`);

test('the stowed receiver changes only its 21 parts and leaves the 271 other meshes including the end caps fixed',()=>{
  const root=new Group(),gate=primaryCollar(root,materials(),0,primary.face,deck+1.36);
  root.updateMatrixWorld(true,true);
  const records=gate.children.filter(o=>!o.name.startsWith('Gate arch ')||o.name==='Gate arch end').map(o=>({
    name:o.name,material:o.material.name,position:Array.from(o.geometry.attributes.position.array),
    normal:Array.from(o.geometry.attributes.normal.array),indices:o.geometry.index?Array.from(o.geometry.index.array):null,
    matrix:o.matrixWorld.toArray(),
  }));
  assert.equal(records.length,292);
  // The baseline shares these 271 meshes, including the end caps and pressure panel.
  // Separate the stowed tube, bore, rib, two detents and twelve screws at fixed indices.
  const fixed=records.filter((_,i)=>!(i>=77&&i<=82||i===85||i===91||i===92||i>=100&&i<=111));
  assert.equal(fixed.length,271);
  assert.equal(sha(JSON.stringify(fixed)),'33859821cd87ae09c15cef99691a1d5899f3b94d61c9d6a5d6f1a18d14c0dcca');
  assert.equal(sha(JSON.stringify(records)),'b04c05f270cded41a4b93ef00ba4db212b4a7d9a752babd1479375a0ddba20b3');
});

test('the flight relief carries the same groove centers, tread width and return weights across all six bars',()=>{
  const root=new Group(),palette=materials(),finishes=new Set();
  const distance=[0,3.8162407825783333,8.854704279785745,16.3231042022719,22.535670846594684,29.27030574139714,35.42651435768711,41.38928200350789,47.35204964932866,53.508258265618636,60.24289316042109,66.45545980474387,73.92385972723002,78.96232322443744,82.77856400701577];
  const length=distance.at(-1);
  for(const a of [0,2*Math.PI/3,4*Math.PI/3]){
    const gate=primaryCollar(root,palette,a,primary.face,deck+1.36,true);
    const strips=gate.children.filter(o=>o.name.startsWith('Gate arch ')&&o.name!=='Gate arch end');
    const weights=new Map([[0,[0,0,1,1]],[1,[1,4/9]],[9,[0,1,1,0,0]]]);
    for(const [index,obj] of strips.entries()){
      const {position,uv}=obj.geometry.attributes;
      const expected=weights.get(index);
      if(!expected){
        assert.equal(obj.material.bumpMap,null);
        continue;
      }
      const finish=obj.material;
      assert.equal(finish.name,'Docking arch treads');
      assert.ok(finish.color.equals(palette.dark.color));
      assert.equal(finish.bumpScale,.36);
      assert.equal(uv.count,position.count);
      assert.equal(uv.count,expected.length*S);
      const {height}=finish.bumpMap.image;
      for(let i=0;i<uv.count;i++){
        near(uv.getX(i)*length,distance[i%S]);
        near((uv.getY(i)*height-.5)/(height-1),expected[Math.floor(i/S)]);
      }
      finishes.add(finish);
    }
  }
  assert.equal(finishes.size,1);
  const [{bumpMap}]=finishes,{data,width,height}=bumpMap.image;
  assert.equal(data.length,width*height);
  assert.ok(data.slice(0,width).every(v=>v===255));
  const row=data.slice(-width),troughs=[];
  for(let x=0;x<width;x++){
    if(row[x]>=128)continue;
    if(x===0||row[x-1]>=128)troughs.push([x,x]);
    else troughs.at(-1)[1]=x;
  }
  assert.equal(troughs.length,42);
  const pixel=length/width;
  for(const [i,[lo,hi]] of troughs.entries()){
    near((lo+hi+1)*pixel/2,length/2+(i-20.5)*1.88,pixel);
    near((hi-lo+1)*pixel,.66,pixel);
    assert.equal(row[Math.floor((lo+hi)/2)],0);
  }
  assert.equal(palette.dark.bumpMap,null);
});
