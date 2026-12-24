import * as T from 'three';
import {coverPlate116PNG,footPlate116PNG} from './pylon-plate116-map-data.js';

const neutral=new Uint8Array([128,128,128,255]);
const fields={
  cover:{name:'Pylon / upper engraved plate pigment 116',size:[1024,1664],png:coverPlate116PNG},
  foot:{name:'Pylon / upper foot plate pigment 116',size:[1920,1024],png:footPlate116PNG}
};
const maps=new Map();

export function platePigment116(kind){
  if(maps.has(kind))return maps.get(kind);
  const {name,size,png}=fields[kind];
  let texture;
  if(typeof document==='undefined')texture=new T.DataTexture(neutral.slice(),1,1,T.RGBAFormat);
  else{
    const canvas=document.createElement('canvas');
    [canvas.width,canvas.height]=size;
    const context=canvas.getContext('2d');
    context.fillStyle='rgb(128,128,128)';context.fillRect(0,0,...size);
    texture=new T.Texture(canvas);
    texture.userData.pylonPlate116Ready=false;
    new T.ImageLoader().load('data:image/png;base64,'+png,image=>{
      if(image.width!==size[0]||image.height!==size[1])throw Error('Changed upper pylon plate pigment dimensions');
      texture.image=image;texture.userData.pylonPlate116Ready=true;texture.needsUpdate=true;
    });
  }
  texture.name=name;
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;texture.premultiplyAlpha=false;
  texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  maps.set(kind,texture);
  return texture;
}
