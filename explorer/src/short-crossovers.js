import {BufferGeometry,Float32BufferAttribute,MathUtils} from 'three';
import {put} from './parts.js';

// Median full widths from the three registered dorsal cuts, halved after
// converting the image scale. Both covered ends and the height are fitted.
const trace=[
  [90,10.6],[121,10.4],[142,9.7],[149.630,9.099],[161.763,10.110],
  [173.895,11.121],[181.983,13.143],[194.115,16.176],[202.203,19.209],
  [210.291,26.286],[214.335,30.330],[221,35.3],[228,39.0],[234.23,41.5],
];
const last=trace.at(-1)[0];
const slopes=trace.slice(1).map(([x,w],i)=>(w-trace[i][1])/(x-trace[i][0]));
const tangents=trace.map((_,i)=>{
  const a=slopes[i-1],b=slopes[i];
  if(i===0)return b;
  if(i===slopes.length)return a;
  return a*b>0?2*a*b/(a+b):0;
});

function halfWidth(x){
  const i=Math.max(1,trace.findIndex(([r])=>r>=x))-1;
  const [a,h]=trace[i],[b,k]=trace[i+1],d=b-a;
  const t=(x-a)/d,u=1-t;
  return u*u*((1+2*t)*h+t*d*tangents[i])+t*t*((3-2*t)*k-u*d*tangents[i+1]);
}

const stations=trace.flatMap(([x],i)=>{
  const before=trace[i-1]?.[0];
  if(before===undefined)return [x];
  const steps=Math.ceil((x-before)/7);
  return Array.from({length:steps},(_,j)=>MathUtils.lerp(before,x,(j+1)/steps));
});
// Center decks, angled outer cheeks, equatorial course and a lower keel.
function tracks(inner,side,rim){
  const bevel=[inner,[.76,MathUtils.lerp(inner[1],side[1],(.76-inner[0])/(side[0]-inner[0]))],side];
  const half=[[.38,1],...bevel,[1,rim]];
  return [...half.toReversed().map(([t,y])=>[-t,y]),...half];
}
const upper=tracks([.65,.93],[.88,.79],.42);
const lower=tracks([.63,.84],[.88,.66],.34);

function sample(x,t,h,sign,relief=0){
  const z=halfWidth(x)*t,blend=MathUtils.smoothstep(x,217,last);
  // The last section is buried just inside the inner pressure skin and
  // follows its plan curve, clear of the deeper residential rooms.
  const r=x+blend*(Math.sqrt(last*last-z*z)-last);
  const rise=MathUtils.smoothstep(x,189,last);
  const crown=sign>0?6.78+3.65*rise:6.94+3.57*rise;
  // Wide ends span past the first windows in plan. Roll the shoulders
  // between the deck rows where they reach the residential pressure skin.
  const roll=MathUtils.smoothstep(x,209,221)*MathUtils.smoothstep(Math.abs(z),24.65,26.20);
  const limit=sign>0?.72:4.76;
  const height=MathUtils.lerp(h*crown,Math.min(h*crown,limit),roll);
  return [r,sign*(height+relief),z];
}

function skin(g,m,name,rows,tracks,at){
  const vertices=[],ids=[],n=tracks.length;
  for(const [j,x] of rows.entries())for(const [i,t] of tracks.entries()){
    vertices.push(...at(x,t));
    if(i&&j){
      const b=n*j+i,a=b-n;
      ids.push(a-1,a,b-1,a,b,b-1);
    }
  }
  mesh(g,m,name,vertices,ids);
}
function mesh(g,m,name,vertices,ids){
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(ids);
  geometry.computeVertexNormals();
  put(g,geometry,m).name=name;
}

function shortShell(g,m){
  skin(g,m.hull,'Dorsal casing',stations,upper,(x,[t,h])=>sample(x,t,h,1));
  skin(g,m.hull,'Ventral casing',stations,lower.toReversed(),(x,[t,h])=>sample(x,t,h,-1));
  for(const side of [-1,1]){
    const run=side===1?stations.toReversed():stations;
    skin(g,m.dark,'Equatorial return',run,[-1,1],(x,sign)=>
      sample(x,side,sign>0?upper[0][1]:lower[0][1],sign));
  }
  for(const [x,flip] of [[trace[0][0],-1],[last,1]]){
    const outline=[...upper.map(([t,h])=>sample(x,t,h,1)),
      ...lower.toReversed().map(([t,h])=>sample(x,t,h,-1))];
    const vertices=[x,0,0,...outline.flat()],ids=[];
    for(let i=0;i<outline.length;i++){
      const next=(i+1)%outline.length;
      ids.push(0,1+(flip===1?i:next),1+(flip===1?next:i));
    }
    mesh(g,m.dark,'End bulkhead',vertices,ids);
  }
}

function trim(g,m){
  const rows=(a,b)=>[a,...stations.filter(x=>x>a&&x<b),b];
  for(const sign of [-1,1]){
    const direction=sign===1?1:-1;
    const patch=(material,name,a,b,tracks,lift)=>skin(g,material,name,rows(a,b),
      direction===1?tracks:tracks.toReversed(),(x,t)=>sample(x,t,1,sign,lift));
    patch(m.dark,'Recessed center course',123,232,[-.32,.32],.045);
    for(const side of [-1,1]){
      patch(m.bronze,'Casing seam',119,231,[side*.325,side*.367].sort((a,b)=>a-b),.053);
      for(const [i,x] of [143,155,167,179,191,201,211,220].entries()){
        patch(i%3===1?m.light:m.hull,'Center armour panel',x,x+8.4,
          [side*.034,side*.291].sort((a,b)=>a-b),.107);
      }
      const outer=sign===1?upper:lower;
      // Follow the linearly bevelled cheek between its two adjacent tracks.
      const [a,b]=outer.slice(-4,-1).filter(([t])=>t!==.76);
      const seam=[.68,.707].map(t=>[side*t,MathUtils.lerp(a[1],b[1],(t-a[0])/(b[0]-a[0]))]);
      skin(g,m.dark,'Cheek joint',rows(178,231),seam.toSorted((a,b)=>sign*(a[0]-b[0])),
        (x,[t,h])=>sample(x,t,h,sign,.071));
    }
  }
}

export function buildShortLink(g,m,{paint=false}={}){
  shortShell(g,m);
  if(!paint)trim(g,m);
}
