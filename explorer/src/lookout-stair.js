import {BufferGeometry,ExtrudeGeometry,Float32BufferAttribute,Shape,Vector2} from 'three';
import {batch,box,group,put,slab} from './parts.js';

export const stairLow=53.40,stairHigh=55.80,stairRadius=61.80,stairRise=11.88;
export const stairTread=.269;
const entry=2.40,firstStep=3.40,tread=stairTread,treads=16,landing=1.32,flightCount=4;
const run=treads*tread,rise=stairRise/(flightCount*treads),deckThickness=.15;
const wallThickness=.14,soffit=3.02,roofThickness=.14;

const flights=Array.from({length:flightCount},(_,i)=>{
  const a=firstStep+i*(run+landing),base=i*treads*rise;
  return {a,b:a+run,base,top:(i+1)*treads*rise};
});
const grade=[[entry,0],...flights.flatMap(({a,b,base,top})=>[[a,base],[b,top]])];
const topStart=grade.at(-1)[0];

const lowEnd=Math.sqrt(stairRadius**2-stairLow**2);
const highEnd=Math.sqrt(stairRadius**2-stairHigh**2);
const endAt=z=>lowEnd+(z-stairLow)*(highEnd-lowEnd)/(stairHigh-stairLow);

// The walker interpolates over the treads and holds height across landings.
export function stairHeight(x){
  x=Math.abs(x);
  for(const {a,b,base,top} of flights){
    if(x<=a)return base;
    if(x<b)return base+(x-a)*(top-base)/run;
  }
  return stairRise;
}

function deck(g,m){
  const profile=[[entry,0]],inlay=[];
  for(const {a,base} of flights){
    for(let i=0;i<treads;i++){
      const x=a+i*tread;
      const y=base+(i+1)*rise;
      profile.push([x,base+i*rise],[x,y]);
      const near=stairLow+.08,far=stairHigh-.08;
      const p=[x,y+.002,near],q=[x,y+.002,far];
      const r=[x+.016,y+.002,far],s=[x+.016,y+.002,near];
      inlay.push(...p,...q,...r,...p,...r,...s);
    }
  }
  profile.push([topStart,stairRise],...grade.toReversed().map(([x,y])=>[x,y-deckThickness]));
  const strips=new BufferGeometry();
  strips.setAttribute('position',new Float32BufferAttribute(inlay,3));
  strips.computeVertexNormals();
  put(g,strips,m.metal);
  const shape=new Shape(profile.map(([x,y])=>new Vector2(x,y)));
  put(g,new ExtrudeGeometry(shape,{depth:stairHigh-stairLow,bevelEnabled:false}),m.deck,0,0,stairLow);
  slab(g,m.deck,[[topStart,stairLow],[lowEnd,stairLow],[highEnd,stairHigh],[topStart,stairHigh]],
    stairRise-deckThickness/2,deckThickness);
}

// Vertical faces keep the wall and roof sections joined where the slope
// changes. The last section terminates on the gallery threshold chord.
function span(g,m,[a,y0],[b,y1],low,high,bottom,top){
  const corners=[
    [a,y0+bottom,low],[b??endAt(low),y1+bottom,low],
    [b??endAt(high),y1+bottom,high],[a,y0+bottom,high],
    [a,y0+top,low],[b??endAt(low),y1+top,low],
    [b??endAt(high),y1+top,high],[a,y0+top,high]
  ];
  const faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[2,6,7,3]];
  // Neighboring spans meet flush. Cap the two ends of the full flight.
  if(a===entry)faces.push([3,7,4,0]);
  if(b===null)faces.push([1,5,6,2]);
  const positions=[],index=[];
  for(const face of faces){
    const i=positions.length/3;
    positions.push(...face.flatMap(j=>corners[j]));
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  put(g,geo,m);
}

const points=[...grade,[null,stairRise]];
export const stairLamps=points.slice(1).map(([b,y1],i)=>{
  const [a,y0]=points[i],side=i%2===0?-1:1,z=side<0?stairLow:stairHigh;
  return {x:(a+(b??endAt(z)))/2,y:(y0+y1)/2+2.47,z,side};
});

function enclosure(g,m){
  for(let i=1;i<points.length;i++){
    const from=points[i-1],to=points[i],[a,y0]=from,[b,y1]=to,y=(y0+y1)/2;
    span(g,m.charcoal,from,to,stairLow-wallThickness,stairHigh+wallThickness,
      soffit,soffit+roofThickness);
    for(const side of [-1,1]){
      const z=side<0?stairLow:stairHigh,outer=z+side*wallThickness;
      const low=Math.min(z,outer),high=Math.max(z,outer);
      span(g,m.wall,from,to,low,high,-deckThickness,.82);
      span(g,m.wall,from,to,low,high,1.16,soffit);
      // The grip and brackets sit in a recess so they preserve the clear width.
      span(g,m.charcoal,from,to,side<0?low:high-.04,side<0?low+.04:high,.82,1.16);
      const start=a===entry?a+.12:a,railZ=z+side*.04;
      const end=b??endAt(railZ)-.18;
      const grip=box(g,m.bronze,(start+end)/2,y+.99,railZ,Math.hypot(end-start,y1-y0)+.012,.058,.064);
      grip.rotation.z=Math.atan2(y1-y0,end-start);
      box(g,m.metal,(start+end)/2,y+.99,z+side*.080,.082,.071,.080);
    }
  }
  for(const {x,y,z,side} of stairLamps){
    box(g,m.charcoal,x,y+.02,z-side*.025,.72,.19,.10);
    box(g,m.luminous,x,y,z-side*.081,.60,.07,.026);
  }
}

export function lookoutStair(g,m,wall,sign){
  const stair=group(sign<0?'West observation stair':'East observation stair');
  deck(stair,m);
  enclosure(stair,m);
  const mesh=batch(stair);
  mesh.scale.x=sign;
  g.add(mesh);
  for(const z of [stairLow-wallThickness/2,stairHigh+wallThickness/2]){
    wall(sign*entry,z,sign*endAt(z),z,wallThickness/2);
  }
}
