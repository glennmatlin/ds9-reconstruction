import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {habitatStamps,plateMap} from '../src/habitat-plate-map.js';
import {exteriorPlateMap} from '../src/exterior-plate-map.js';

const {width,height}=plateMap();

test('all 57 exterior glass apertures retain their lens mask',()=>{
  const map=exteriorPlateMap();
  const sites=habitatStamps();
  assert.equal(sites.length,57);
  assert.equal(new Set(sites.map(s=>s.row)).size,3);
  assert.equal(map.lensMask.filter(Boolean).length,6269);
  for(const {x,y} of sites){
    const i=Math.floor(x*width/150),j=Math.floor((13.2+y)*height/26.4);
    assert.equal(map.lensMask[j*width+i],255);
  }
});

test('all 57 pressed surrounds change while the glazing and untooled metal stay intact',()=>{
  const before=exteriorPlateMap({raised:false}),after=exteriorPlateMap();
  // Check channel values directly so compression changes do not invalidate the previous finish.
  const original=createHash('sha256').update(before.tone).update(before.heightField)
    .update(before.lensMask).digest('hex');
  assert.equal(original,'8dba5c633e5b6a372f5b5ad35782e8b302598ef5a5ad908f772bcbe722998971');
  assert.deepEqual(after.lensMask,before.lensMask);
  const footprint=new Uint8Array(width*height);
  const dx=150/width,dy=26.4/height;
  for(const {x,y,halfHeight} of habitatStamps()){
    let changed=0;
    for(let j=0;j<height;j++){
      if(Math.abs((j+.5)*dy-13.2-y)>halfHeight-.085)continue;
      for(let i=Math.floor((x-2.04)/dx);i<Math.ceil((x+2.04)/dx);i++){
        if(Math.abs((i+.5)*dx-x)>2.04)continue;
        const k=j*width+i;
        if(after.lensMask[k])continue;
        footprint[k]=1;
        if(before.tone[k]!==after.tone[k]&&before.heightField[k]!==after.heightField[k])changed++;
      }
    }
    assert.ok(changed>2000,'Missing rolled edge or pigment at '+x+', '+y);
  }
  for(let k=0;k<footprint.length;k++){
    if(!footprint[k]&&(after.tone[k]!==before.tone[k]||after.heightField[k]!==before.heightField[k])){
      assert.fail('Change outside opaque surrounds at '+k%width+', '+Math.floor(k/width));
    }
  }
});

test('the metal under all fourteen light patches on the two wall materials remains unbroken',()=>{
  // The fifteenth service light is on the separate bronze strap.
  const positions=[[32.24,2.99],[35.92,2.66],[9.26,2.89],[13.51,3.02],[20.82,2.76],
    [34.26,-2.26],[39.85,-2.02],[17.08,-2.86],[50.69,-3.50],[132.80,3.14],
    [137.70,3.09],[29.65,2.14],[127.1,-1.68],[23.45,-2.29]];
  for(const map of [plateMap(),exteriorPlateMap()])for(const [x,y] of positions){
    const samples=new Set();
    for(let j=-6;j<=6;j++)for(let i=-12;i<=12;i++){
      const ix=Math.floor((x+i*.05)*width/150);
      const iy=Math.floor((y+j*.05+13.2)*height/26.4);
      const k=iy*width+ix;
      samples.add(map.tone[k]*256+map.heightField[k]);
    }
    assert.equal(samples.size,1,'A seam crosses a service lamp at '+x+', '+y);
  }
});
