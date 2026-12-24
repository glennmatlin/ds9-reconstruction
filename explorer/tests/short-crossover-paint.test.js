import assert from 'node:assert/strict';
import test from 'node:test';
import {inflateSync} from 'node:zlib';
import {buildShortLink} from '../src/short-crossovers.js';
import {shortPaintCoordinates,finishShortLinks} from '../src/short-crossover-paint.js';
import {shortPaintPNG} from '../src/short-crossover-paint-data.js';
import {batch,group} from '../src/parts.js';
import {MeshStandardMaterial} from 'three';

const palette={
  hull:new MeshStandardMaterial({name:'Titanium',color:0x998e84}),
  dark:new MeshStandardMaterial({name:'Oxidized metal',color:0x544f50}),
  light:new MeshStandardMaterial({name:'Pale alloy',color:0xbfb7a7}),
  bronze:new MeshStandardMaterial({name:'Bronze',color:0x8f6847}),
};

test('each short station link has its original pressure shell and no separate paint faces',()=>{
  const root=group('Crossovers');
  for(let i=1;i<=3;i++){
    const original=group('Control');
    buildShortLink(original,palette);
    const source=group('Core link '+i);
    buildShortLink(source,palette,{paint:true});
    assert.equal(source.children.length,6);
    assert.equal(original.children.length,48);
    for(const [j,part] of source.children.entries()){
      const control=original.children[j];
      assert.equal(part.name,control.name);
      assert.deepEqual(part.geometry.index.array,control.geometry.index.array);
      assert.deepEqual(part.geometry.attributes.position.array,control.geometry.attributes.position.array);
      assert.deepEqual(part.geometry.attributes.normal.array,control.geometry.attributes.normal.array);
    }
    root.add(batch(source));
  }
  finishShortLinks(root,palette);
  for(let i=1;i<=3;i++){
    const children=root.getObjectByName('Core link '+i).children;
    assert.equal(children.length,2);
    assert.ok(children.find(mesh=>mesh.material.userData.shortCrossoverPaint));
  }
});

test('paired paint coordinates carry the existing plate sequence and casing cross section',()=>{
  const source=Buffer.from(shortPaintPNG,'base64');
  let offset=8,width,height,chunks=[];
  while(offset<source.length){
    const size=source.readUInt32BE(offset),tag=source.toString('ascii',offset+4,offset+8);
    if(tag==='IHDR'){width=source.readUInt32BE(offset+8);height=source.readUInt32BE(offset+12);}
    if(tag==='IDAT')chunks.push(source.subarray(offset+8,offset+8+size));
    offset+=12+size;
  }
  assert.deepEqual([width,height],[2048,1024]);
  const pixels=inflateSync(Buffer.concat(chunks)),stride=width*3+1;
  function color(x,z){
    const [u,v]=shortPaintCoordinates(x,z);
    const row=Math.floor((1-v)*height),col=Math.floor(u*width);
    assert.equal(pixels[row*stride],0);
    return [...pixels.subarray(row*stride+1+3*col,row*stride+4+3*col)];
  }
  for(const sign of [-1,1]){
    assert.deepEqual(color(158,1.5*sign),[0,255,0]); // Pale alloy armor plate
    assert.deepEqual(color(150,1.5*sign),[0,0,0]); // Ordinary titanium plate
    assert.deepEqual(color(158,0),[255,0,0]); // Dark center joint
    assert.deepEqual(color(158,3.35*sign),[0,0,255]); // Bronze seam
  }
});
