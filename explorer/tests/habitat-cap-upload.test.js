import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {capAtlasTexture} from '../src/habitat-cap-finish.js';
import {capsPNG} from '../src/habitat-cap-map-data.js';

test('the browser reserves immutable atlas dimensions before delayed PNG decode',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'document');
  const fills=[],callbacks=new Map();
  const context={
    fillStyle:'',
    fillRect(...rectangle){fills.push([this.fillStyle,...rectangle]);},
  };
  const canvas={
    width:0,height:0,
    getContext(type){assert.equal(type,'2d');return context;},
  };
  const image={
    width:0,height:0,
    addEventListener(type,fn){callbacks.set(type,fn);},
    removeEventListener(type,fn){assert.equal(callbacks.get(type),fn);callbacks.delete(type);},
  };
  globalThis.document={
    createElement(name){assert.equal(name,'canvas');return canvas;},
    createElementNS(ns,name){
      assert.equal(ns,'http://www.w3.org/1999/xhtml');
      assert.equal(name,'img');
      return image;
    },
  };

  try{
    const texture=capAtlasTexture();
    const png=Buffer.from(capsPNG,'base64');
    const dimensions=[png.readUInt32BE(16),png.readUInt32BE(20)];
    assert.deepEqual(dimensions,[4096,1024]);
    assert.equal(texture.image,canvas);
    assert.deepEqual([canvas.width,canvas.height],dimensions);
    assert.deepEqual(fills,[['rgb(224,128,0)',0,0,...dimensions]]);
    assert.equal(texture.userData.habitatCapImageReady,false);
    assert.equal(image.src,'data:image/png;base64,'+capsPNG);
    const storage=[texture.format,texture.type,texture.colorSpace,texture.flipY,texture.generateMipmaps];
    assert.deepEqual(storage,[T.RGBAFormat,T.UnsignedByteType,T.NoColorSpace,true,true]);
    const version=texture.version;
    const sourceVersion=texture.source.version;

    [image.width,image.height]=dimensions;
    callbacks.get('load').call(image);
    assert.equal(texture.image,image);
    assert.deepEqual([image.width,image.height],[canvas.width,canvas.height]);
    assert.equal(texture.userData.habitatCapImageReady,true);
    assert.deepEqual([texture.format,texture.type,texture.colorSpace,texture.flipY,texture.generateMipmaps],storage);
    assert.ok(texture.version>version);
    assert.ok(texture.source.version>sourceVersion);
    assert.equal(callbacks.size,0);
    texture.dispose();
  }finally{
    if(original)Object.defineProperty(globalThis,'document',original);
    else delete globalThis.document;
  }
});
