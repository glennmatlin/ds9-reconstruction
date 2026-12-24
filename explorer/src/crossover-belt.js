import * as T from 'three';
import {put} from './parts.js';
import belt from '../blender/src/exterior-crossover-belt.json' with {type:'json'};

export const beltRows=[belt.span[0],...belt.widths.filter(([x])=>x>belt.span[0]&&x<belt.span[1]).map(([x])=>x),belt.span[1]];
// The compact roll retains the center lip and the main corners of the
// physical profile. The two intermediate points differ from their chord
// by about 0.13 and 0.08 m perpendicular to their chords.
export const outerProfile=belt.outer.filter(([height])=>height!==11.25&&height!==16.52);
const innerProfile=[belt.inner.at(-1),belt.inner[0]];
export const beltRadius=.86,beltPortSides=8;
const portOffset=belt.outer[1][1]+.006;

export function beltWidth(x){
  const i=belt.widths.findIndex(([end])=>end>=x);
  if(i<1)throw Error('Crossover flank outside measured width stations');
  const [a,w]=belt.widths[i-1],[b,v]=belt.widths[i];
  return w+(v-w)*(x-a)/(b-a);
}

export function beltSites(sign){
  const rows=sign>0?belt.top:belt.bottom;
  const centers=rows.flatMap(([x,count])=>Array.from({length:count},(_,i)=>x+(i-(count-1)/2)*belt.pitch));
  if(centers.length!==25||centers.some(x=>x-beltRadius<belt.span[0]||x+beltRadius>belt.span[1]))
    throw Error('Crossover flank must retain 25 apertures');
  return centers;
}

function point(x,[h,offset],sign,side){
  return [x,sign*h,side*(beltWidth(x)+offset)];
}

function surface(points,indices){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function strip(profile,sign,side){
  const points=beltRows.flatMap(x=>profile.map(p=>point(x,p,sign,side)));
  const faces=[],n=profile.length;
  for(let i=1;i<beltRows.length;i++)for(let j=1;j<n;j++){
    const a=(i-1)*n+j-1,b=i*n+j-1,c=b+1,d=a+1;
    if(sign*side>0)faces.push(a,b,c,a,c,d);
    else faces.push(a,c,b,a,d,c);
  }
  return surface(points,faces);
}

function endCap(profile,index,sign,side){
  const x=belt.span[index];
  const points=profile.map(p=>point(x,p,sign,side));
  const faces=T.ShapeUtils.triangulateShape(profile.map(([h,w])=>new T.Vector2(h,w)),[]);
  const ids=[];
  for(const [a,b,c] of faces){
    const p=new T.Vector3(...points[a]),q=new T.Vector3(...points[b]),r=new T.Vector3(...points[c]);
    const direction=q.sub(p).cross(r.sub(p)).x;
    if(direction*(index===0?-1:1)>0)ids.push(a,b,c);
    else ids.push(a,c,b);
  }
  return surface(points,ids);
}

// The simplified enclosed back follows the same stock width knots. Keeping
// separate roll and end-return vertices preserves a smooth outer highlight
// and the hard-edged joint at each termination.
export function beltSkin(sign,side){
  const full=[...outerProfile,...innerProfile];
  return {
    outer:strip(outerProfile,sign,side),
    closed:[
      strip([outerProfile.at(-1),innerProfile[0]],sign,side),
      strip(innerProfile,sign,side),
      strip([innerProfile.at(-1),outerProfile[0]],sign,side),
      endCap(full,0,sign,side),endCap(full,1,sign,side)
    ]
  };
}

function port(x,sign,side){
  const points=Array.from({length:beltPortSides},(_,i)=>{
    const angle=2*Math.PI*i/beltPortSides;
    const r=x+beltRadius*Math.cos(angle),y=sign*belt.height+beltRadius*Math.sin(angle);
    return [r,y,side*(beltWidth(r)+portOffset)];
  });
  const ids=[];
  for(let i=1;i<beltPortSides-1;i++){
    if(side>0)ids.push(0,i,i+1);
    else ids.push(0,i+1,i);
  }
  return surface(points,ids);
}

export function addCrossoverBelt(arm,materials,sign,side){
  const {outer,closed}=beltSkin(sign,side);
  put(arm,outer,materials.hull).name='Crossover rolled flank outer';
  for(const g of closed)put(arm,g,materials.hull).name='Crossover rolled flank return';
  for(const [i,x] of beltSites(sign).entries()){
    // Compact optical disk over the closed carrier. The editable Blender
    // model contains the actual stepped openings and recessed pressure glass.
    put(arm,port(x,sign,side),i%4===0?materials.glazing:materials.lamp).name='Crossover round viewport';
  }
}
