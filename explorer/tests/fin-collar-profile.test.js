import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {finAngles,roundel} from '../src/habitat-fins.js';
import {buildHabitat} from '../src/habitat.js';
import {materials} from '../src/station.js';
import {rad} from '../src/parts.js';

const shape=buildHabitat(materials());
shape.updateMatrixWorld(true);
const expected=[[8.42,5.1],[8.42,6.69],[7.69,7.2],[6.3,6.9],[5.36,7.58],[2.33,7.8],[1.46,7.72],[1.24,6.73]];
const finishes=new Set(['Stepped circular cheek','Cheek reveal','Cheek lip']);
const tolerance=.00003;

test('each of the twelve fin faces has the same eight rings and a seated edge',t=>{
  const axis=new Vector3(0,1,0);
  const ray=new Raycaster();
  let minDepth=Infinity,quiet=0,faces=0;

  for(const angle of finAngles){
    const pair=shape.getObjectByName('Vane '+angle);
    for(const sign of [-1,1]){
      const blade=pair.getObjectByName((sign>0?'Upper':'Lower')+' Habitat fin');
      const casing=blade.getObjectByName('Tapered fin casing');
      const roundels=blade.children.filter(node=>finishes.has(node.name));
      assert.equal(roundels.length,6);
      for(const side of [-1,1]){
        const face=roundels.filter(mesh=>Math.sign(mesh.geometry.attributes.position.getZ(0))===side);
        assert.equal(face.length,3);
        const visits=expected.map(()=>new Set());
        let triangles=0;
        for(const mesh of face){
          triangles+=mesh.geometry.index.count/3;
          const pos=mesh.geometry.attributes.position;
          for(let i=0;i<pos.count;i++){
            const x=pos.getX(i)-roundel[0],y=pos.getY(i)-roundel[1],z=pos.getZ(i)*side;
            const radius=Math.hypot(x,y);
            const band=expected.findIndex(([r,d])=>Math.abs(r-radius)<tolerance&&Math.abs(d-z)<tolerance);
            assert.notEqual(band,-1,JSON.stringify({angle,sign,side,radius,z}));
            const step=Math.round(Math.atan2(y,x)*8/Math.PI);
            visits[band].add((step+16)%16);
          }
        }
        assert.deepEqual(visits.map(v=>v.size),Array(8).fill(16));
        assert.equal(triangles,238);
        faces++;

        const [outer,seat]=expected[0];
        for(let i=0;i<16;i++){
          for(const fraction of [0,.5]){
            const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
            const x=roundel[0]+outer*((1-fraction)*Math.cos(a)+fraction*Math.cos(b));
            const y=roundel[1]+outer*((1-fraction)*Math.sin(a)+fraction*Math.sin(b));
            const origin=new Vector3(x,sign*y,sign*side*13).applyAxisAngle(axis,-angle*rad);
            const dir=new Vector3(0,0,-sign*side).applyAxisAngle(axis,-angle*rad);
            ray.set(origin,dir);
            const first=ray.intersectObject(casing,false)[0];
            assert.ok(first,JSON.stringify({angle,sign,side,i,fraction}));
            minDepth=Math.min(minDepth,13-first.distance-seat);
            quiet++;
          }
        }
      }
    }
  }
  assert.equal(faces,12);
  assert.equal(quiet,384);
  assert.ok(minDepth>.117, 'minimum support '+minDepth);
  t.diagnostic('Minimum seating depth '+minDepth.toFixed(6)+' m across '+quiet+' actual casing rays.');
});
