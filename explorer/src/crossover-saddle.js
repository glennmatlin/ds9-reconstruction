import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three';
import {group} from './parts.js';

// Radial station, underside, upper deck and half-width. The low end sits
// over the bridge roof. The nose projects past the last bearing surface.
export const saddleProfile=[
  [181.0,16.16,17.84,7.35],
  [192.0,16.16,20.72,9.04],
  [204.5,16.16,26.46,10.76],
  [216.0,16.16,29.38,11.84],
  [229.5,16.16,30.60,12.02],
  [266.0,16.16,35.00,12.18],
  [269.5,16.16,35.25,12.18],
  [275.9,16.16,35.25,9.84],
  [284.1,16.16,31.52,9.68],
  [289.5,16.16,31.52,9.55],
  [293.0,16.16,31.40,9.45],
  [297.3,16.16,31.40,9.38],
  [303.2,18.31,29.5337,9.38],
  [308.8,21.98,27.7623,9.38],
  [323.7,21.53,23.05,9.38],
  [324.6,21.56,22.74,9.28],
];
const seat=1.28;
const bevel=.84;
export const saddleSteps=[
  {start:276.95,end:283.32,half:7.04,count:6},
  {start:298.65,end:322.45,half:7.11,count:19},
];

export function saddleAt(x){
  if(x<saddleProfile[0][0]||x>saddleProfile.at(-1)[0])throw Error('Outside dorsal crossover cover');
  const i=saddleProfile.findIndex((row,k)=>k>0&&row[0]>=x);
  const a=saddleProfile[i-1],b=saddleProfile[i],t=(x-a[0])/(b[0]-a[0]);
  const [,bottom,top,width]=a.map((u,k)=>u+(b[k]-u)*t);
  return {bottom,top,width};
}

function skin(g,name,mat,points,indices){
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(points.flat(),3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const part=new Mesh(geo,mat);part.name=name;g.add(part);
}

function cover(g,m){
  const rows=saddleProfile.map(([x,lo,hi,w])=>{
    const b=Math.min(.59,(hi-lo)/3);
    return [[x,lo,-w+bevel],[x,lo+b,-w],[x,hi-b,-w],[x,hi,-w+bevel],
      [x,hi,w-bevel],[x,hi-b,w],[x,lo+b,w],[x,lo,w-bevel]];
  });
  const points=rows.flat(),indices=[];
  for(let i=1;i<rows.length;i++)for(let j=0;j<8;j++){
    const a=(i-1)*8+j,b=(i-1)*8+(j+1)%8;
    indices.push(a,b,b+8,a,b+8,a+8);
  }
  const end=points.length-8;
  for(let j=1;j<7;j++)indices.push(0,j+1,j,end,end+j,end+j+1);
  skin(g,'Stepped dorsal casting',m.hull,points,indices);
}

function strip(g,name,m,edges,folded=false){
  const points=[],tri=[];
  for(const [x,left,right,lift] of edges){
    const y=saddleAt(x).top+lift;
    const n=points.length;
    points.push([x,y,left],[x,y,right]);
    if(n)tri.push(n-2,n-1,n+1,n-2,n+1,n);
  }
  if(folded){
    // Each fold terminates in the recessed bed. Close both exposed ends
    // against the underlying metal and leave the shared backing buried.
    for(let i=0;i<edges.length-1;i+=3){
      const a=2*i,b=a+1;
      tri.push(a,a+2,a+4,a,a+4,a+6,b,b+4,b+2,b,b+6,b+4);
    }
  }else{
    const base=points.length;
    for(const [x,left,right] of edges){
      const y=saddleAt(x).top-.09,n=points.length;
      points.push([x,y,left],[x,y,right]);
      if(n===base)continue;
      const i=n-base;
      tri.push(i-2,i,n,i-2,n,n-2,i+1,i-1,n-1,i+1,n-1,n+1);
    }
  }
  skin(g,name,m,points,tri);
}

// A folded panel returns to its bed at each crease. The darker arris at
// either end lies below the alternating faces of the projecting slats.
function grooves(g,m,{start,end,half,count}){
  const edge=half+.42,p=(end-start)/count;
  const margins=[start-.42,start-.28,end+.27,end+.42];
  strip(g,'Recess around the slats',m.dark,margins.map((x,i)=>[x,-edge,edge,i===0||i===3?-.024:.18]));
  const rows=[];
  for(let i=0;i<count;i++){
    const x=start+i*p;
    rows.push([x,-half,half,.174],[x+p*.25,-half,half,.378],[x+p*.85,-half,half,.356]);
  }
  rows.push([end,-half,half,.174]);
  strip(g,'Slatted crossover ramp',m.gold,rows,true);
  for(const sign of [-1,1]){
    const center=sign*(edge+.15);
    strip(g,'Rolled margin',m.light,margins.map((x,i)=>[x,center-.155,center+.155,i===0||i===3?-.02:.26]));
  }
}

export function buildSaddle(root,m){
  const g=group('Habitat crossover saddle');root.add(g);
  cover(g,m);
  for(const step of saddleSteps)grooves(g,m,step);
  const course=[192.3,204.5,216,229.5,266,269.5,275.4];
  for(const sign of [-1,1]){
    strip(g,'Edge of raised crossover deck',m.light,course.map(x=>{
      const z=sign*(saddleAt(x).width-seat);
      return [x,z-.34,z+.34,.084];
    }));
  }
  for(const x of [216.15,229.75,265.65,288.5,294]){
    const w=saddleAt(x).width-seat;
    strip(g,'Dorsal cover joint',m.dark,[[x-.082,-w,w,.045],[x+.082,-w,w,.045]]);
  }
}
