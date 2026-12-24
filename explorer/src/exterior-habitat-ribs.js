import * as T from 'three';
import {fieldTexture} from './habitat-cladding.js';
import {strapUV} from './habitat-straps.js';
import {exteriorRibMap,laneU,neutralU,capPitch,reliefDepth} from './exterior-rib-map.js';

const tags=['Service band','Bronze'];
const prefix='Habitat ring / ';
const shoulder=13.165;
const profile=[
  [289.56-(shoulder-11)*12.5/10.95,shoulder],
  [277.06,21.95],[244.06,21.95],[226.2,18.28],[221.91,16.29],
  [222.38,15.4],[231.83,14.36],[231.56+(shoulder-11)*12.5/10.95,shoulder]
];

function crossSection(rise,radius){
  return profile.slice(0,-1).map(([r,z],i)=>{
    const dr=profile[i+1][0]-r,dz=profile[i+1][1]-z;
    const t=T.MathUtils.clamp(((radius-r)*dr+(rise-z)*dz)/(dr*dr+dz*dz),0,1);
    return {t,distance:Math.hypot(radius-r-t*dr,rise-z-t*dz)};
  });
}
function parameters(x,y,z){
  const angle=T.MathUtils.radToDeg(Math.atan2(-z,x));
  const delta=((angle-25+15)%30+30)%30-15;
  const rise=Math.abs(y),radius=Math.hypot(x,z);
  return {delta,y,rise,radius,profile:crossSection(rise,radius)};
}
function selector(points){
  if(points.some(p=>Math.abs(p.delta)>.801))return 'neutral';
  if(points.every(p=>p.rise<=13.2001))return 'wall';
  if(points.some(p=>p.rise>13.2)&&points.every(p=>p.y*points[0].y>0)){
    const segment=points[0].profile.findIndex((_,i)=>points.every(p=>p.profile[i].distance<.002));
    if(segment<0)throw Error('Unexpected Habitat strap cap profile');
    return 'segment'+segment;
  }
  return 'neutral';
}
function lane(section){
  return section.startsWith('segment')?(section==='segment1'?'cap':'knee'):section;
}
function coordinates(point,course){
  if(course==='neutral')return [neutralU,0];
  const u=laneU(course,(point.delta+.8)/1.6);
  const v=course==='wall'?strapUV([point.delta,point.y])[1]:
    course==='cap'?point.profile[1].t*(profile[1][0]-profile[2][0])/capPitch:0;
  return [u,v];
}

// The neutral lane retains exactly the existing material. Duplicate only a
// vertex shared between distinct atlas lanes, retaining all original triangles.
export function decorateExteriorHabitatRibs(mesh){
  const tag=tags.find(t=>mesh.name===prefix+t);
  if(!tag)return false;
  const {geometry,material}=mesh,{position}=geometry.attributes;
  if(material.name!==tag||material.map||material.bumpMap||!geometry.index||
      geometry.groups.length>1||geometry.attributes.uv1){
    throw Error('Unexpected exterior Habitat rib stock: '+mesh.name);
  }
  const points=Array.from({length:position.count},(_,i)=>parameters(position.getX(i),position.getY(i),position.getZ(i)));
  const ids=geometry.index.array.slice();
  const assigned=new Map(),uv=[],copies=[];
  const counts={neutral:0,wall:0,cap:0,knee:0};
  const segments=Array(7).fill(0);
  for(let i=0;i<ids.length;i+=3){
    const face=Array.from(ids.slice(i,i+3));
    const section=selector(face.map(id=>points[id])),course=lane(section);
    counts[course]++;
    if(section.startsWith('segment'))segments[Number(section.slice(7))]++;
    for(let j=0;j<3;j++){
      const id=face[j];
      if(!assigned.has(id))assigned.set(id,new Map());
      const variants=assigned.get(id);
      if(!variants.has(course)){
        const newId=variants.size===0?id:position.count+copies.length;
        if(newId!==id)copies.push(id);
        variants.set(course,newId);
        uv[newId]=coordinates(points[id],course);
      }
      ids[i+j]=variants.get(course);
    }
  }
  const expected=[72,tag==='Service band'?72:111,72,72,72,72,72];
  if(counts.wall!==1704||segments.some((n,i)=>n!==expected[i])){
    throw Error('Unexpected Habitat rib coverage: '+tag+' '+JSON.stringify({counts,segments}));
  }
  const vertexCount=position.count+copies.length;
  if(copies.length){
    for(const [name,attribute] of Object.entries(geometry.attributes)){
      const size=attribute.itemSize;
      const array=new attribute.array.constructor(vertexCount*size);
      array.set(attribute.array);
      for(const [i,old] of copies.entries()){
        array.set(attribute.array.subarray(old*size,(old+1)*size),(position.count+i)*size);
      }
      geometry.setAttribute(name,new T.BufferAttribute(array,size,attribute.normalized));
    }
    geometry.setIndex(new T.BufferAttribute(ids,1));
  }
  const channel=geometry.attributes.uv?1:0;
  const mapped=new Float32Array(vertexCount*2);
  for(let i=0;i<vertexCount;i++)mapped.set(uv[i]??[neutralU,0],2*i);
  geometry.setAttribute(channel?'uv1':'uv',new T.BufferAttribute(mapped,2));
  const finish=material.clone();
  const {width,height,tone,heightField}=exteriorRibMap();
  finish.map=fieldTexture(tone,width,height,'Exterior Habitat rib pigment',true,true,channel);
  finish.bumpMap=fieldTexture(heightField,width,height,'Exterior Habitat rib relief',false,true,channel);
  finish.bumpScale=reliefDepth;
  mesh.material=finish;
  return true;
}
