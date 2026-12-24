import * as T from 'three';
import {fieldTexture} from './habitat-cladding.js';
import {activeSpan,activeU,neutralU,pitch,reliefDepth,strapMap} from './habitat-strap-map.js';

const tags=['Service band','Bronze'];
const prefix='Habitat ring / ';
const bearing=x=>((x-25+15)%30+30)%30-15;
const parameters=(x,y,z)=>[bearing(T.MathUtils.radToDeg(Math.atan2(-z,x))),y];
const neutral=[neutralU,0];
function onStrap([angle,y]){
  return Math.abs(angle)<=.801 && Math.abs(y)<=13.2001;
}
export function strapUV([angle,y]){
  const slope=Math.hypot(1,12.5/10.95);
  const arc=Math.sign(y)*(Math.min(11,Math.abs(y))+slope*Math.max(0,Math.abs(y)-11));
  return [activeU+activeSpan*T.MathUtils.clamp((angle+.8)/1.6,0,1),arc/pitch];
}

// Assign a second UV set if needed and split only the vertices shared by an
// affected strap face and another, unchanged face of the same stock mesh.
export function decorateHabitatStraps(mesh){
  const tag=tags.find(t=>mesh.name===prefix+t);
  if(!tag)return false;
  const {geometry,material}=mesh,{position}=geometry.attributes;
  if(material.name!==tag || material.map || material.bumpMap || !geometry.index ||
      geometry.groups.length>1 || geometry.attributes.uv1){
    throw Error('Unexpected Habitat strap stock: '+mesh.name);
  }
  const points=Array.from({length:position.count},(_,i)=>parameters(position.getX(i),position.getY(i),position.getZ(i)));
  const oldIds=geometry.index.array;
  const selected=new Uint8Array(oldIds.length/3);
  const use=new Uint8Array(position.count);
  const counts=Array.from({length:12},()=>[0,0]);
  for(let i=0,j=0;i<oldIds.length;i+=3,j++){
    const face=[oldIds[i],oldIds[i+1],oldIds[i+2]];
    const hit=face.every(id=>onStrap(points[id]));
    selected[j]=hit;
    for(const id of face)use[id]|=hit?1:2;
    if(hit){
      const id=face[0],x=position.getX(id),z=position.getZ(id);
      const center=Math.round((T.MathUtils.radToDeg(Math.atan2(-z,x))-25)/30);
      counts[(center%12+12)%12][Number(Math.hypot(x,z)>260.56)]++;
    }
  }
  for(const [i,count] of counts.entries()){
    const expected=i%2===Number(tag==='Service band')?142:0;
    if(count[0]!==expected||count[1]!==expected)throw Error('Habitat strap wall count changed: '+tag+' '+count);
  }
  const copies=new Map();
  for(let i=0;i<use.length;i++)if(use[i]===3)copies.set(i,position.count+copies.size);
  if(copies.size){
    for(const [name,attribute] of Object.entries(geometry.attributes)){
      const size=attribute.itemSize;
      const array=new attribute.array.constructor((position.count+copies.size)*size);
      array.set(attribute.array);
      for(const [oldId,newId] of copies){
        array.set(attribute.array.subarray(oldId*size,(oldId+1)*size),newId*size);
      }
      geometry.setAttribute(name,new T.BufferAttribute(array,size,attribute.normalized));
    }
    const ids=oldIds.slice();
    for(let i=0;i<ids.length;i++)if(selected[Math.floor(i/3)])ids[i]=copies.get(ids[i])??ids[i];
    geometry.setIndex(new T.BufferAttribute(ids,1));
  }
  const uv=new Float32Array((position.count+copies.size)*2);
  for(let i=0;i<position.count;i++){
    uv.set(use[i]===1?strapUV(points[i]):neutral,2*i);
    if(copies.has(i))uv.set(strapUV(points[i]),2*copies.get(i));
  }
  const channel=geometry.attributes.uv?1:0;
  geometry.setAttribute(channel?'uv1':'uv',new T.BufferAttribute(uv,2));
  const finish=material.clone();
  const {width,height,tone,heightField}=strapMap();
  finish.map=fieldTexture(tone,width,height,'Habitat strap pigment',true,true,channel);
  finish.bumpMap=fieldTexture(heightField,width,height,'Habitat strap relief',false,true,channel);
  finish.bumpScale=reliefDepth;
  mesh.material=finish;
  return true;
}
