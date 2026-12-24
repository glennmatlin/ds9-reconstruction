import {BufferGeometry,Float32BufferAttribute,MathUtils,ShapeUtils,Vector2} from 'three';
import {group,put} from './parts.js';

// Transverse trays sit between the twin ventral stringers. The modeled depth is an estimate.
// Keep this field inside the surveyed bridge edge, landing on the old cap
// short of the root fairing, and above the previous trim's lowest point.
const rows=[296,311,349,387,424,463,486];
export const keelBays=[
  {from:316,to:344,flank:.84},
  {from:354,to:382,flank:.85},
  {from:392,to:419,flank:.85},
  {from:429,to:458,flank:.80},
];
const capY=-16.68,bedY=-18.58;
function seat(x){
  if(x<rows[1])return (x-rows[0])/(rows[1]-rows[0]);
  if(x>rows.at(-2))return (rows.at(-1)-x)/(rows.at(-1)-rows.at(-2));
  return 1;
}
const skinY=x=>MathUtils.lerp(capY,bedY,seat(x));
const toVec=([x,z])=>new Vector2(x,z);
const span=(a,b,w)=>[[a,-w(a)],[b,-w(b)],[b,w(b)],[a,w(a)]];

function surface(g,m,name,vertices,indices){
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices.flat(),3));
  geo.setIndex(indices.flat());geo.computeVertexNormals();
  put(g,geo,m).name=name;
}

function face(g,m,name,outer,point,holes=[]){
  const triangles=ShapeUtils.triangulateShape(outer.map(toVec),holes.map(p=>p.map(toVec)));
  surface(g,m,name,[...outer,...holes.flat()].map(point),triangles);
}

function ribbon(g,m,name,a,b){
  const n=a.length,indices=[];
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    indices.push(i,j,n+j,i,n+j,n+i);
  }
  surface(g,m,name,[...a,...b],indices);
}

function chamfer(a,b,width,c){
  const w=width(a),v=width(b);
  return [[a+c,-w],[b-c,-v],[b,-v+c],[b,v-c],[b-c,v],[a+c,w],[a,w-c],[a,-w+c]];
}

function bed(g,m,a,b,width,cavity){
  const skin=([x,z])=>[x,skinY(x),z];
  if(!cavity){
    face(g,m.hull,'Ventral bed termination',span(a,b,width),skin);
    return;
  }
  const {from,to,flank}=cavity;
  const mouth=chamfer(from,to,x=>flank*width(x),2.3);
  const shelf=chamfer(from+1.26,to-1.26,x=>flank*width(x)-1.18,1.87);
  const floor=chamfer(from+1.59,to-1.59,x=>flank*width(x)-1.52,1.65);
  const well=group('Recessed crossover service tray');
  g.add(well);
  face(g,m.hull,'Cut armor around tray',span(a,b,width),skin,[mouth]);
  const step=([x,z])=>[x,bedY+.48,z],closed=([x,z])=>[x,bedY+1.04,z];
  ribbon(well,m.light,'Beveled tray rim',mouth.map(skin),shelf.map(step));
  ribbon(well,m.dark,'Recess returns',shelf.map(step),floor.map(closed));
  face(well,m.dark,'Inset pressure backing',floor,closed);
  for(const t of [.35,.68]){
    const x=MathUtils.lerp(from,to,t),half=flank*width(x)-2.58;
    const low=[x-.68,bedY+.79],high=[x+.68,bedY+.79];
    const points=[
      [x-.93,bedY+1.04,-half],[x+.93,bedY+1.04,-half],
      [x+.93,bedY+1.04,half],[x-.93,bedY+1.04,half],
    ];
    const raised=[[...low,-half],[...high,-half],[...high,half],[...low,half]];
    ribbon(well,m.hull,'Tray cross rib',points,raised);
    surface(well,m.hull,'Machined cross rib face',raised,[0,1,2,0,2,3]);
  }
}

function shoulder(parent,m,width,center,sign){
  const track=(x,i)=>{
    const w=width(x),f=seat(x);
    const z=[center(x),.545*w,.611*w,.659*w,.700*w,.748*w,.787*w][i];
    const y=[skinY(x),skinY(x)+.27*f,skinY(x)+.35*f,skinY(x)-.43*f,
      skinY(x)-.43*f,skinY(x)+.24*f,capY][i];
    return [x,y,sign*z];
  };
  const faces=[m.hull,m.dark,m.hull,m.light,m.hull,m.hull];
  for(const [n,material] of faces.entries()){
    const points=[],indices=[];
    for(const [i,x] of rows.entries()){
      points.push(track(x,n),track(x,n+1));
      if(!i)continue;
      const p=2*i;
      if(sign>0)indices.push(p-2,p,p+1,p-2,p+1,p-1);
      else indices.push(p-2,p+1,p,p-2,p-1,p+1);
    }
    surface(parent,material,'Rolled ventral stringer course',points,indices);
  }
}

export function crossoverKeel(g,m,width){
  const underside=group('Crossover ventral center structure');
  g.add(underside);
  const center=x=>width(x)*.451;
  for(let i=1;i<rows.length;i++)bed(underside,m,rows[i-1],rows[i],center,keelBays[i-2]);
  for(const side of [-1,1])shoulder(underside,m,width,center,side);
}
