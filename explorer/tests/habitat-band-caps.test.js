import test from 'node:test';
import assert from 'node:assert/strict';
import {assembledStation} from '../src/assembled-station.js';
import {Color,Raycaster,ShaderLib,Triangle,Vector3} from 'three';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import {capBandName} from '../src/habitat-band-caps.js';
import source from '../blender/src/exterior-habitat-repositioned-bands.json' with {type:'json'};

const names=['Habitat ring / Service band','Habitat ring / Bronze'];
const wallNames=[...names,'Habitat ring / Habitat residential cladding'];
test('twenty-four relocated bands are closed and share the surveyed wall seam',()=>{
  for(const p of source.parts){
    const edges=new Set();
    for(const f of p.triangles){
      for(const [i,a] of f.entries()){
        const b=f[(i+1)%3],key=a+'/'+b;
        assert.ok(a!==b&&!edges.has(key));edges.add(key);
      }
    }
    for(const edge of edges)assert.ok(edges.has(edge.split('/').reverse().join('/')));
    assert.equal(p.triangles.length,104);
    assert.ok(p.volume>500);
    const angles=p.vertices.map(([x,y])=>Math.atan2(y,x)*180/Math.PI);
    assert.ok(angles.every(a=>Math.abs(((a-p.center+540)%360)-180)<=.80001));
  }
  assert.equal(source.parts.length,24);
  assert.deepEqual(source.parts.filter(p=>p.material==='Service band').map(p=>p.center),
    [45,45,75,75,165,165,195,195,285,285,315,315]);
});
test('old cap faces alone are removed and relocated ribbons add one compact draw',()=>{
  const old=assembledStation({relocateHabitatBands:false}),next=assembledStation();
  const list=root=>{const a=[];root.traverse(m=>{if(m.isMesh)a.push(m)});return a};
  const a=list(old),b=list(next),inserted=next.getObjectByName(capBandName);
  assert.ok(inserted);
  const unchanged=b.filter(m=>m!==inserted);
  assert.deepEqual(a.map(m=>m.name),unchanged.map(m=>m.name));
  let difference=0;
  for(const [i,m] of a.entries()){
    const n=unchanged[i],g=m.geometry,h=n.geometry;
    if(!wallNames.includes(m.name)){
      for(const [tag,attr] of Object.entries(g.attributes))assert.deepEqual(h.attributes[tag].array,attr.array);
      assert.deepEqual(g.index.array,h.index.array);
      continue;
    }
    let remain=Array.from(g.index.array);
    if(names.includes(m.name)){
      const uv=g.attributes[m.material.map.channel===1?'uv1':'uv'],p=g.attributes.position;
      remain=[];let removed=0;
      for(let j=0;j<g.index.count;j+=3){
        const face=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
        if(face.every(v=>uv.getX(v)>.08)&&face.some(v=>Math.abs(p.getY(v))>13.2))removed++;
        else remain.push(...face);
      }
      assert.equal(removed,m.name.endsWith('Bronze')?543:504);
      difference-=removed;
    }
    // The new face tags and unwrapped coordinates may duplicate vertices.
    // Compare every retained indexed attribute in its original order.
    assert.equal(h.index.count,remain.length);
    for(const [tag,attr] of Object.entries(g.attributes)){
      const next=h.attributes[tag],size=attr.itemSize;
      assert.deepEqual(next.array.subarray(0,attr.array.length),attr.array);
      const prior=new attr.array.constructor(remain.length*size),current=new attr.array.constructor(prior.length);
      for(const [j,oldId] of remain.entries()){
        const id=h.index.getX(j);
        prior.set(attr.array.subarray(oldId*size,(oldId+1)*size),j*size);
        current.set(next.array.subarray(id*size,(id+1)*size),j*size);
      }
      assert.deepEqual(current,prior);
    }
    assert.equal(n.material.roughness,m.material.roughness);
    assert.equal(n.material.metalness,m.material.metalness);
  }
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  inserted.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/roughnessFactor \*= mix\(0\.61,0\.46,strapGoldColor\)/);
  assert.match(shader.fragmentShader,/metalnessFactor \*= mix\(0\.28,0\.39,strapGoldColor\)/);
  const g=inserted.geometry;
  assert.equal(g.index.count/3,2496);
  difference+=g.index.count/3;
  let i=0;
  const gold=new Color(0xd8b665),pale=new Color(0xbfb7a7);
  for(const p of source.parts)for(const f of p.triangles)for(const v of f){
    const [x,y,z]=p.vertices[v];
    assert.ok(Math.abs(g.attributes.position.getX(i)-x)<2e-5);
    assert.ok(Math.abs(g.attributes.position.getY(i)-z)<2e-5);
    assert.ok(Math.abs(g.attributes.position.getZ(i)+y)<2e-5);
    const isGold=p.material==='Service band',color=isGold?gold:pale;
    assert.equal(g.attributes.strapGold.getX(i),Number(isGold));
    assert.deepEqual([g.attributes.color.getX(i),g.attributes.color.getY(i),g.attributes.color.getZ(i)],color.toArray().map(Math.fround));
    if(i%3!==0)assert.deepEqual(new Vector3().fromBufferAttribute(g.attributes.normal,i).toArray(),new Vector3().fromBufferAttribute(g.attributes.normal,i-i%3).toArray());
    i++;
  }
  const triangles=b.reduce((s,m)=>s+m.geometry.index.count/3,0);
  assert.equal(difference,1449);
  assert.equal(b.length,compactDraws);
  assert.equal(triangles,compactTriangles);
  assert.ok(triangles<500000);
  console.log({draws:b.length,triangles,deltaTriangles:difference});
});

// Check the integrated wall masks, the azimuth wrap and the actual cap profile.
test('shifted wall masking has the same 15-degree phase as the paired cap ribbons and leaves all optical faces untouched',()=>{
  const root=assembledStation(),ring=root.getObjectByName('Habitat ring');
  const expected=[[0,1704],[3420,1704],[26902,0]];
  const mod=(a,n)=>((a%n)+n)%n;
  const classes=[...source.parts.filter(p=>p.side>0)];
  assert.equal(classes.length,12);
  for(const part of classes){
    const u=part.center/30;
    assert.equal(mod(u,1),.5);
    assert.equal(mod(Math.floor(u),4)===1||mod(Math.floor(u),4)===2,part.material==='Service band');
  }
  for(const [i,name] of wallNames.entries()){
    const mesh=ring.getObjectByName(name),g=mesh.geometry;
    const {position:p,shiftedWallUV:uv,shiftedWallKind:kind}=g.attributes;
    const totals=[0,0,0];
    for(let j=0;j<g.index.count;j+=3){
      const ids=Array.from(g.index.array.slice(j,j+3)),tag=kind.getX(ids[0]);
      assert.ok(ids.every(id=>kind.getX(id)===tag));
      totals[tag]++;
      if(!tag)continue;
      const sector=ids.map(id=>uv.getX(id));
      assert.ok((Math.max(...sector)-Math.min(...sector))*30<1.5011);
      for(const id of ids){
        const x=p.getX(id),y=p.getY(id),z=p.getZ(id);
        const bearing=Math.atan2(-z,x)*180/Math.PI;
        const delta=mod(30*uv.getX(id)-bearing+180,360)-180;
        assert.ok(Math.abs(delta)<.00003);
        assert.ok(Math.abs(y)<=13.2001);
      }
    }
    assert.deepEqual(totals.slice(1),expected[i]);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/fract\(shiftedWallCoord.x\)/);
    assert.match(shader.fragmentShader,/shiftedWallTag==1.0&&abs\(shiftedWallDelta\)<.8/);
    assert.match(shader.fragmentShader,/shiftedWallTag==2.0\)normal=shiftedWallBeforeMaps/);
    assert.match(shader.fragmentShader,/shiftedWallSector==1.0\|\|shiftedWallSector==2.0/);
    assert.match(shader.fragmentShader,/shiftedGold\?shiftedWallGold:diffuseColor.rgb\*shiftedWallPale/);
    assert.match(shader.fragmentShader,/shiftedSilverWall=shiftedWallActive&&shiftedWallSolid&&!shiftedGold/);
    assert.match(shader.fragmentShader,/if\(shiftedSilverWall\)diffuseColor.rgb=shiftedRib.r\*shiftedWallPaleBase/);
    assert.match(shader.fragmentShader,/if\(shiftedGold\|\|shiftedSilverWall\)normal=shiftedWallBeforeMaps/);
    assert.equal(shader.uniforms.shiftedWallSolid.value,mesh.material.name==='Habitat residential cladding');
    assert.deepEqual(shader.uniforms.shiftedWallPaleBase.value,new Color(0xbfb7a7));
    assert.deepEqual(shader.uniforms.shiftedWallGold.value,new Color(0xd8b665));
    assert.equal(shader.uniforms.shiftedWallAtlas.value.image.data.length,512*128*4);
  }
  const glazing=ring.getObjectByName('Habitat ring / Habitat residential glazing');
  assert.equal(glazing.geometry.index.count/3,9560);
  assert.equal(glazing.geometry.attributes.shiftedWallKind,undefined);
  assert.equal(glazing.material.userData.shiftedHabitatWallBands,undefined);
});

// Probe both ordinary wall courses at each physical ribbon's inner and outer
// foot, including the exact angular centerline that lies on a stock seam.
test('all relocated cap feet reach the actual ordinary wall and registered stripe',()=>{
  const root=assembledStation(),ring=root.getObjectByName('Habitat ring');
  root.updateMatrixWorld(true);
  const carriers=ring.children.filter(mesh=>mesh.isMesh&&[...wallNames,
    'Habitat ring / Titanium','Habitat ring / Oxidized metal','Habitat ring / Recess'].includes(mesh.name));
  const counts={seats:0,masks:0};
  for(const part of source.parts)for(const offset of [-.6,0,.6]){
    const angle=(part.center+offset)*Math.PI/180;
    const polar=(r,y)=>new Vector3(r*Math.cos(angle),y,-r*Math.sin(angle));
    for(const [endpoint,facing] of [[0,1],[source.outer_profile.length-1,-1]]){
      const [radius,height]=source.outer_profile[endpoint];
      for(const below of [0,.005]){
        const y=ring.position.y+part.side*(height-below);
        const ray=new Raycaster(polar(radius+facing*.5,y),polar(-facing,0),0,1.2);
        const hit=ray.intersectObjects(carriers)[0];
        assert.ok(hit,'Missing ordinary wall at '+part.center+'/'+offset+'/'+part.side+'/'+facing);
        const gap=(radius-Math.hypot(hit.point.x,hit.point.z))*facing;
        assert.ok(Math.abs(gap)<.05,'Cap foot differs from wall radius by '+gap);
        if(!below){counts.seats++;continue;}
        const {position,shiftedWallKind:kind,shiftedWallUV:uv}=hit.object.geometry.attributes;
        const ids=[hit.face.a,hit.face.b,hit.face.c];
        assert.ok(ids.every(id=>kind.getX(id)===1));
        const points=ids.map(id=>new Vector3().fromBufferAttribute(position,id));
        const weights=Triangle.getBarycoord(hit.object.worldToLocal(hit.point.clone()),...points,new Vector3());
        const u=ids.reduce((sum,id,i)=>sum+weights.getComponent(i)*uv.getX(id),0);
        const phase=(u-Math.floor(u)-.5)*30;
        assert.ok(Math.abs(phase-offset)<.001,'Wall stripe differs from ribbon bearing: '+phase);
        assert.equal(((Math.floor(u)%4)+4)%4===1||((Math.floor(u)%4)+4)%4===2,part.material==='Service band');
        counts.masks++;
      }
    }
  }
  assert.deepEqual(counts,{seats:144,masks:144});
});
