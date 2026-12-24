import * as T from 'three';
import {plateMap} from './habitat-plate-map.js';

export function fieldTexture(bytes,width,height,name,grayscale,repeatHeight=false,channel=0){
  let data=bytes;
  let format=T.RedFormat;
  if(grayscale){
    // The standard color-map shader reads RGB; a red-only texture would tint it.
    data=new Uint8Array(bytes.length*4);
    for(let i=0;i<bytes.length;i++){
      const offset=i*4;
      data[offset]=data[offset+1]=data[offset+2]=bytes[i];
      data[offset+3]=255;
    }
    format=T.RGBAFormat;
  }
  const texture=new T.DataTexture(data,width,height,format);
  texture.name=name;
  texture.channel=channel;
  texture.wrapS=repeatHeight?T.ClampToEdgeWrapping:T.RepeatWrapping;
  texture.wrapT=repeatHeight?T.RepeatWrapping:T.ClampToEdgeWrapping;
  texture.flipY=false;
  texture.colorSpace=T.NoColorSpace;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

export function habitatCladding(hull,{bump=true}={}){
  const {width,height,tone,heightField}=plateMap();
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||
      !(tone instanceof Uint8Array)||!(heightField instanceof Uint8Array)||
      tone.length!==width*height||heightField.length!==width*height){
    throw Error('Invalid Habitat cladding map');
  }
  const finish=hull.clone();
  finish.name='Habitat residential cladding';
  finish.color.multiplyScalar(1.14);
  finish.map=fieldTexture(tone,width,height,'Habitat cladding tone',true);
  if(bump){
    finish.bumpMap=fieldTexture(heightField,width,height,'Habitat cladding relief',false);
    finish.bumpScale=.10;
  }
  finish.userData.batchAttributes=['uv'];
  finish.userData.plateSeams={};
  return finish;
}

// Use the actual skin position and its continuous bearing within the mesh's
// chosen open meridian. The coincident seam vertices need UVs twelve repeats apart.
export function habitatPlateUV(x,y,z,nearBearing){
  const principal=T.MathUtils.radToDeg(Math.atan2(-z,x));
  const bearing=principal+360*Math.round((nearBearing-principal)/360);
  return [(bearing+5)/30,T.MathUtils.clamp((y+13.2)/26.4,0,1)];
}

// Passage cutters operate on position and normal only. Reproject the metric
// coordinates after all cuts, including the new vertices on their apertures.
export function restoreHabitatPlateUV(mesh){
  const seams=mesh.material.userData.plateSeams;
  if(!seams)return;
  const {geometry}=mesh;
  const {position}=geometry.attributes;
  const count=position.count;
  const phase=new Float64Array(count);
  const bearing=new Float64Array(count);
  const onSeam=new Uint8Array(count);
  const branch=new Int8Array(count);
  for(let i=0;i<count;i++){
    const x=position.getX(i),z=position.getZ(i);
    const seam=seams[Math.hypot(x,z)>260.56?1:-1];
    const angle=T.MathUtils.radToDeg(Math.atan2(-z,x));
    phase[i]=((angle-seam)%360+360)%360;
    bearing[i]=seam+phase[i];
    onSeam[i]=Math.min(phase[i],360-phase[i])<.0001;
  }
  const ids=geometry.index.array;
  // Coincident seam copies survived the cutters as distinct vertices.
  // Their incident face chooses which end of the unwrapped strip to use.
  for(let j=0;j<ids.length;j+=3){
    const triangle=[ids[j],ids[j+1],ids[j+2]];
    const neighbor=triangle.find(i=>!onSeam[i]);
    if(neighbor===undefined)throw Error('Habitat seam face has no bearing span');
    const end=phase[neighbor]>180?1:-1;
    for(const id of triangle){
      if(!onSeam[id])continue;
      if(branch[id]&&branch[id]!==end)throw Error('Habitat plate UV seam is welded');
      branch[id]=end;
    }
  }
  const uv=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    let near=bearing[i];
    if(onSeam[i]&&branch[i]){
      const seam=seams[Math.hypot(x,z)>260.56?1:-1];
      near=seam+(branch[i]>0?360:0);
    }
    uv.set(habitatPlateUV(x,y,z,near),2*i);
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
}
