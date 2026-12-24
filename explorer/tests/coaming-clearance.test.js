import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {landings,top} from '../src/hangar-layout.js';
import {collar,coverTop,slideRoof} from '../src/launch-roof.js';
import {materials,station} from '../src/station.js';

const throat=18.02,scale=(coverTop-throat)/(top-throat);
const height=y=>throat+(y-throat)*scale;
const close=(a,b)=>Math.abs(a-b)<.0001;

function fixedBoxes(frame){
  const result=[];
  for(const mesh of frame.children.filter(o=>o.isMesh)){
    const {index,attributes:{position}}=mesh.geometry;
    assert.equal(index.count%36,0);
    for(let i=0;i<index.count;i+=36){
      const box=new Box3();
      for(let j=0;j<36;j++)box.expandByPoint(new Vector3().fromBufferAttribute(position,index.getX(i+j)));
      result.push({material:mesh.material.name,box,center:box.getCenter(new Vector3())});
    }
  }
  return result;
}

function directlySeated(lamp,carrier){
  return lamp.min.y<carrier.max.y && lamp.max.y>carrier.max.y &&
    Math.min(lamp.max.x,carrier.max.x)>Math.max(lamp.min.x,carrier.min.x) &&
    Math.min(lamp.max.z,carrier.max.z)>Math.max(lamp.min.z,carrier.min.z);
}

function expectedRadial(z){
  return Math.abs(z)<=11.25?z:Math.sign(z)*(11.25+(Math.abs(z)-11.25)*3.25/10.93);
}

test('all 144 coaming lamps retain their original lower height and contact their transported individual support',()=>{
  const palette=materials();
  for(const {letter,pose} of landings){
    const source=fixedBoxes(collar(palette,pose,letter,true,true,false,false));
    const parts=fixedBoxes(collar(palette,pose,letter,true,true,false,true));
    assert.equal(source.length,176);
    assert.equal(parts.length,source.length);
    const lamps=source.filter(({material})=>['Guide light','Beacon'].includes(material));
    assert.equal(lamps.length,24);
    assert.equal(lamps.filter(({material})=>material==='Guide light').length,20);
    for(const [i,part] of source.entries()){
      const actual=parts[i];
      assert.equal(part.material,actual.material);
      for(const end of ['min','max']){
        assert.equal(actual.box[end].x,part.box[end].x);
        const y=part.box[end].y;
        const raised=part.material==='Oxidized metal'&&close(y,height(22))?20.733:
          part.material==='Recess'&&close(y,height(22.192))?20.764:y;
        assert.ok(close(actual.box[end].y,raised));
        assert.ok(close(actual.box[end].z,expectedRadial(part.box[end].z)));
      }
    }
    for(const lamp of lamps){
      const {box,center:{x,y,z}}=lamp;
      const radial=close(Math.abs(z),11.788);
      if(radial)assert.ok(close(y,height(24.4275)));
      else assert.ok(close(Math.abs(x),22.51)&&close(y,height(24.547)));
      const carriers=source.filter(({material,center:p})=>radial?
        material==='Titanium'&&close(p.x,0)&&close(p.z,Math.sign(z)*16.565):
        material==='Oxidized metal'&&close(p.x,Math.sign(x)*19.96)&&close(p.z,z));
      assert.equal(carriers.length,1,letter+' lamp '+[x,z]);
      assert.ok(directlySeated(box,carriers[0].box));
      const movedLamp=parts[source.indexOf(lamp)].box;
      const movedSeat=parts[source.indexOf(carriers[0])].box;
      assert.ok(directlySeated(movedLamp,movedSeat),letter+' transported lamp seat '+[x,z]);
      assert.ok(!directlySeated(movedLamp.clone().translate(new Vector3(0,.2,0)),movedSeat));
    }
  }
});

function nearbyStock(meshes,pose){
  const inverse=new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,0,pose.z).invert();
  const region=new Box3(new Vector3(-25,20.5,-12),new Vector3(25,24.9,12));
  const near=[];
  for(const mesh of meshes){
    const geometry=mesh.geometry,positions=geometry.attributes.position;
    const matrix=inverse.clone().multiply(mesh.matrixWorld);
    const points=Array.from({length:positions.count},(_,i)=>new Vector3().fromBufferAttribute(positions,i).applyMatrix4(matrix));
    const ids=geometry.index.array;
    for(let i=0;i<ids.length;i+=3){
      const face=new Triangle(points[ids[i]],points[ids[i+1]],points[ids[i+2]]);
      if(region.intersectsTriangle(face))near.push(face);
    }
  }
  return near;
}

test('all six lower coaming roofs retain a conservative swept clearance against actual ring and band triangles',t=>{
  const model=station(),ring=model.getObjectByName('Habitat ring');
  model.updateMatrixWorld(true);
  const stock=ring.children.filter(o=>o.isMesh&&o.name.startsWith('Habitat ring / '));
  const palette=materials(),stats={};
  for(const {letter,pose} of landings){
    const nearby=nearbyStock(stock,pose);
    assert.ok(nearby.length>0);
    const frame=collar(palette,pose,letter,true);
    const roof=frame.getObjectByName('Bay '+letter+' pressure covers');
    frame.position.set(0,0,0);frame.rotation.set(0,0,0);
    for(let i=0;i<=100;i++){
      slideRoof(roof,i/100);roof.updateMatrixWorld(true);
      for(const leaf of roof.children){
        const swept=new Box3().setFromObject(leaf,true);
        assert.ok(!nearby.some(face=>swept.intersectsTriangle(face)),letter+' leaf collision at '+i/100);
      }
    }
    stats[letter]=nearby.length;
  }
  t.diagnostic(JSON.stringify({statesPerBay:101,leavesPerBay:4,nearbyTriangles:stats}));
});
