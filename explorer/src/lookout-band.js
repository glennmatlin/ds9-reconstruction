import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';

// View 6 fixes the width and local rhythm more tightly than the level.
// Leave the commercial deck ceilings below the new seated arches.
export const lookout={radius:70.4,eye:67.62,pitch:.1174,bays:10,low:64.07,high:71.20};
export const lookoutStep=2*Math.PI/lookout.bays;
export const apertureRadius=y=>lookout.radius-.52*(y-lookout.eye);
export const sightAngles=Array.from({length:lookout.bays},(_,bay)=>
  Array.from({length:5},(_,slot)=>(bay+.5)*lookoutStep+(slot-2)*lookout.pitch));
const point=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
const rim=(a,y)=>point(apertureRadius(y),y,a);
const outline=[
  [0,-2.79],[.91,-2.04],[1.47,-.93],[1.64,0],[1.38,1.10],[.77,2.09],
  [0,2.76],[-.77,2.09],[-1.38,1.10],[-1.64,0],[-1.47,-.93],[-.91,-2.04]
];

function shoulder(a,inset,relief){
  return outline.map(([x,z])=>{
    const y=lookout.eye+z*inset;
    return point(apertureRadius(y)+relief,y,a+Math.asin(x*inset/lookout.radius));
  });
}

function surface(){
  const positions=[],indices=[];
  function triangle(a,b,c){
    const i=positions.length/3;
    positions.push(...a,...b,...c);
    indices.push(i,i+1,i+2);
  }
  const quad=(a,b,c,d)=>{triangle(a,b,c);triangle(a,c,d);};
  const finish=()=>{
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setIndex(indices);g.computeVertexNormals();
    return g;
  };
  return {triangle,quad,finish};
}

// The solid lathe defines the nominal pressure profile for sections.
// Replace only the faces at pane height. The new facets share every
// three-degree vertex with the lathe immediately above and below.
function openCourse(geo){
  const {points,segments}=geo.parameters;
  const row=points.findIndex(p=>p.y===lookout.low);
  if(row<0||points[row+1].y!==lookout.high||segments!==120)throw Error('Unexpected gallery section');
  const ids=geo.index.array,keep=[];
  for(let j=0;j<ids.length;j+=3){
    const a=ids[j],b=ids[j+1],c=ids[j+2],n=points.length;
    if(Math.min(a%n,b%n,c%n)!==row)keep.push(a,b,c);
  }
  if(ids.length-keep.length!==6*segments)throw Error('Incomplete gallery course');
  geo.setIndex(keep);
}

function surround(face,bevel,angle,bay,slot){
  const hole=shoulder(angle,1,0),inside=shoulder(angle,.88,-.52);
  const step=lookoutStep/12,breaks=[0,3,5,7,9,12];
  const l=breaks[slot],r=breaks[slot+1];
  const at=(i,y)=>rim(bay*lookoutStep+i*step,y);
  const lower=i=>at(i,lookout.low),upper=i=>at(i,lookout.high);
  const corners=[lower(r),upper(r),upper(l),lower(l)];
  for(let i=0;i<hole.length;i++){
    const j=(i+1)%hole.length;
    face.triangle(hole[i],hole[j],corners[Math.floor(i/3)]);
    bevel.quad(hole[j],hole[i],inside[i],inside[j]);
  }
  for(let k=l;k<r;k++){
    face.triangle(hole[0],lower(k+1),lower(k));
    face.triangle(hole[6],upper(k),upper(k+1));
  }
  face.triangle(hole[3],upper(r),lower(r));
  face.triangle(hole[9],lower(l),upper(l));
}

function scallop(recess,trim,angle){
  const arc=(i,f,lip)=>{
    const t=Math.PI*i/8;
    const y=61.56+1.54*f*Math.sin(t);
    const r=75.43-(y-61.45)*1.67/1.81+lip;
    return point(r,y,angle+f*3.42*Math.cos(t)/75);
  };
  const base=arc(0,0,.10);
  for(let i=0;i<8;i++){
    const a=arc(i,1,.54),b=arc(i+1,1,.54);
    const c=arc(i+1,.79,.10),d=arc(i,.79,.10);
    trim.quad(b,a,d,c);
    recess.triangle(base,c,d);
  }
}

export function seatLookout(deck,pressure,mat){
  openCourse(pressure.geometry);
  const face=surface(),bevel=surface(),recess=surface(),trim=surface();
  for(const [bay,row] of sightAngles.entries())for(const [slot,a] of row.entries()){
    surround(face,bevel,a,bay,slot);
    scallop(recess,trim,a);
  }
  for(const [name,s,m] of [
    ['Observation gallery facets',face,mat.hull],['Tapered gallery reveals',bevel,mat.dark],
    ['Gallery arch pockets',recess,mat.dark],['Gallery arch bevels',trim,mat.light]
  ]){
    const mesh=new Mesh(s.finish(),m);
    mesh.name=name;deck.add(mesh);
  }
}

export function lookoutGlass(){
  const panes=surface();
  for(const a of sightAngles.flat()){
    const circle=shoulder(a,.88,-.52);
    const center=point(lookout.radius-.52,lookout.eye,a);
    for(let i=0;i<circle.length;i++)panes.triangle(center,circle[(i+1)%circle.length],circle[i]);
  }
  return panes.finish();
}
