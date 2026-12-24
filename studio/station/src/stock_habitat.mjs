// Bake the same numeric cladding used in Three.js for the editable film shader.
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {crc32,deflateSync} from 'node:zlib';
import {plateMap} from '../../../explorer/src/habitat-plate-map.js';
import {exteriorPlateMap} from '../../../explorer/src/exterior-plate-map.js';

function number(value){
  const b=Buffer.alloc(4);
  b.writeUInt32BE(value);
  return b;
}
function chunk(kind,bytes){
  const content=Buffer.concat([Buffer.from(kind,'ascii'),bytes]);
  return Buffer.concat([number(bytes.length),content,number(crc32(content))]);
}

export function channelPNG({width,height,tone,heightField,lensMask}){
  if(lensMask&&lensMask.length!==width*height)throw Error('Lens field size mismatch');
  const stride=width*3+1;
  const image=Buffer.alloc(height*stride);
  // PNG starts at the top. Three's raw texture and Blender UVs start at the bottom.
  for(let j=0;j<height;j++){
    for(let i=0;i<width;i++){
      const index=(height-1-j)*width+i;
      const k=j*stride+1+3*i;
      image[k]=tone[index];
      image[k+1]=heightField[index];
      image[k+2]=lensMask?.[index]??0;
    }
  }
  const header=Buffer.concat([number(width),number(height),Buffer.from([8,2,0,0,0])]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(image,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}

export function claddingPNG(){
  return channelPNG(plateMap());
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const exterior=process.argv[2]==='--exterior';
  if(process.argv.length!==(exterior?4:3))throw Error('Choose a new PNG path for the cladding');
  writeFileSync(process.argv.at(-1),exterior?channelPNG(exteriorPlateMap()):claddingPNG(),{flag:'wx'});
}
