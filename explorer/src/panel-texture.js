import * as T from 'three';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';

const signature=[137,80,78,71,13,10,26,10];
const channels=new Map([[0,1],[2,3],[4,2],[6,4]]);

function paeth(left,up,diagonal){
  const p=left+up-diagonal;
  const a=Math.abs(p-left),b=Math.abs(p-up),c=Math.abs(p-diagonal);
  if(a<=b&&a<=c)return left;
  return b<=c?up:diagonal;
}

function predictor(filter,left,up,diagonal){
  switch(filter){
    case 0:return 0;
    case 1:return left;
    case 2:return up;
    case 3:return (left+up)>>1;
    case 4:return paeth(left,up,diagonal);
    default:throw Error('Unknown panel PNG filter');
  }
}

// The panel export supplies non-interlaced 8-bit PNGs. Decode their raw
// samples synchronously so the first registered frame is fully textured.
// Avoid canvas/image color management for the normal and roughness maps.
export function panelPixels(text,width,height){
  const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(!signature.every((value,i)=>bytes[i]===value))throw Error('Expected panel PNG');
  const blocks=[];
  let stride=0,colorType=-1,ended=false;
  for(let offset=8;offset+12<=bytes.length;){
    const length=view.getUint32(offset);
    const tag=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
    const start=offset+8,end=start+length,chunk=bytes.subarray(start,end);
    if(end+4>bytes.length)throw Error('Truncated panel PNG');
    if(tag==='IHDR'){
      if(offset!==8||length!==13||view.getUint32(start)!==width||view.getUint32(start+4)!==height)
        throw Error('Panel PNG dimensions differ');
      colorType=chunk[9];
      if(chunk[8]!==8||!channels.has(colorType)||chunk[10]||chunk[11]||chunk[12])
        throw Error('Expected non-interlaced 8-bit grayscale, RGB or RGBA panel PNG');
      stride=channels.get(colorType);
    }else if(tag==='IDAT'){
      blocks.push(chunk);
    }else if(tag==='IEND'){
      ended=true;
      break;
    }
    offset=end+4;
  }
  if(!stride||!blocks.length||!ended||!width||!height)throw Error('Incomplete panel PNG');
  const compressed=new Uint8Array(blocks.reduce((n,block)=>n+block.length,0));
  let offset=0;
  for(const block of blocks){
    compressed.set(block,offset);
    offset+=block.length;
  }
  const rowLength=stride*width,scanlines=unzlibSync(compressed);
  if(scanlines.length!==height*(rowLength+1))throw Error('Bad panel PNG scanline count');
  const pixels=new Uint8Array(width*height*4);
  let previous=new Uint8Array(rowLength),row=new Uint8Array(rowLength);
  offset=0;
  for(let y=0;y<height;y++){
    const filter=scanlines[offset++];
    for(let i=0;i<rowLength;i++){
      const left=i>=stride?row[i-stride]:0,up=previous[i],diagonal=i>=stride?previous[i-stride]:0;
      row[i]=scanlines[offset++]+predictor(filter,left,up,diagonal);
    }
    // PNG scanlines start at the top, but DataTexture starts at the bottom.
    // Preserve the +Y (OpenGL) tangent normal channel when reversing rows.
    for(let x=0;x<width;x++){
      const src=x*stride,dst=((height-1-y)*width+x)*4;
      if(colorType===0||colorType===4)pixels.fill(row[src],dst,dst+3);
      else pixels.set(row.subarray(src,src+3),dst);
      pixels[dst+3]=colorType===4||colorType===6?row[src+stride-1]:255;
    }
    [row,previous]=[previous,row];
  }
  return pixels;
}

function panelTexture(text,panel,colorSpace){
  const {width,height}=panel;
  const texture=new T.DataTexture(panelPixels(text,width,height),width,height,T.RGBAFormat);
  texture.colorSpace=colorSpace;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

export function applyPanel(material,def){
  if(def.paint)throw Error('Panel and stencil paint cannot share one material');
  const panel=def.panel;
  if(!Number.isInteger(panel.width)||!Number.isInteger(panel.height)||panel.width<1||panel.height<1)
    throw Error('Invalid panel dimensions');
  material.map=panelTexture(panel.color,panel,T.SRGBColorSpace);
  material.normalMap=panelTexture(panel.normal,panel,T.NoColorSpace);
  material.normalMapType=T.TangentSpaceNormalMap;
  material.normalScale.set(1,1);
  material.roughnessMap=panelTexture(panel.roughness,panel,T.NoColorSpace);
  material.color.setScalar(1);
  material.roughness=1;
  material.userData.batchAttributes=['uv'];
}
