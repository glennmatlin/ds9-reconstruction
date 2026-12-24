import {group,box,slab} from './parts.js';
import {panel,face,strut,placard,stripe} from './promenade-parts.js';
import {approach,doorAxis,inner,mid,rear,rearHalf} from './wardroom-plan.js';

function offset(p,i){
  const tangent=(a,b)=>{
    const x=b[0]-a[0],z=b[1]-a[1];
    const s=Math.hypot(x,z);
    return [z/s,-x/s];
  };
  const a=tangent(approach[i-1]||p,approach[i-1]?p:approach[i+1]);
  const b=tangent(approach[i+1]?p:approach[i-1],approach[i+1]||p);
  const k=(i===0?1.947:1.42)/(1+a[0]*b[0]+a[1]*b[1]);
  const edge=s=>p.map((x,j)=>x+s*k*(a[j]+b[j]));
  return [edge(-1),edge(1)];
}

function seal(g,m,a,b,wall,kind){
  const [cap,span]=panel(g,'Service bulkhead',a,b);
  wall(...a,...b,.235);
  box(cap,m.bronze,0,1.89,0,span+.075,3.78,.17);
  const half=span/2-.13;
  face(cap,m.metal,[[-half,.25],[-half+.25,0],[half-.25,0],[half,.25],[half,2.34],[half-.54,2.91],[-half+.54,2.91],[-half,2.34]],.079,.082);
  for(const q of [-1,1]){
    stripe(cap,m.charcoal,q*.08,.116,q*.08,2.866,.17,.064);
    for(const y of [.18,1.67])stripe(cap,m.bronze,q*.12,y,q*(half-.12),y+.99,.165,.128);
  }
  placard(cap,m,kind,2.34,3.265,.123);
}

function cladding(g,m,a,b,wall,r=.156){
  wall(...a,...b,r);
  const [side,span]=panel(g,'Wardroom corridor panel',a,b);
  box(side,m.bronze,0,1.89,0,span+.06,3.78,.145);
  const count=Math.max(1,Math.round(span/1.89));
  for(let j=0;j<count;j++){
    const w=span/count,x=(j+.5-count/2)*w;
    box(side,m.wall,x,1.54,.068,w-.056,2.62,.057);
    box(side,m.metal,x,2.99,.072,w-.07,.208,.062);
    box(side,m.charcoal,x,.18,.083,w-.02,.212,.069);
    box(side,m.brass,x,.271,.114,w-.02,.022,.055);
    box(side,m.charcoal,x,1.08,.102,w-.076,.071,.036);
    if(w>.84)box(side,m.trim,x,2.714,.102,w-.122,.04,.022);
  }
}

function rib(g,m,a,b,cap=false){
  const [arch,span]=panel(g,'Tapered lintel',a,b),half=span*.5;
  box(arch,m.bronze,0,3.434,0,span+.09,.66,.156);
  for(const q of [-1,1]){
    const frame=group('Knee');arch.add(frame);frame.scale.x=q;
    box(frame,m.metal,half-.087,1.538,0,.185,3.09,.18);
    face(frame,m.charcoal,[[half-.15,2.16],[half-.775,3.1],[half,3.22],[half,2.23]],-.089,.178);
    for(const dir of [-1,1]){
      stripe(frame,m.brass,half-.148,2.23,half-.755,3.161,dir*.101,.062);
      box(frame,m.amber,half-.125,1.79,dir*.105,.048,.531,.034);
    }
  }
  box(arch,m.luminous,0,3.081,0,span-1.34,.053,.11);
  if(cap){
    for(const q of [-1,1]){
      const sign=group('Approach sign');sign.rotation.y=q===1?0:Math.PI;
      arch.add(sign);
      placard(sign,m,q===1?'LIFT B':'WARDROOM',2.25,3.44,.116);
    }
  }
}
export function wardPassage(g,m,wall){
  const path=approach.map(offset);
  const left=path.map(p=>p[0]),right=path.map(p=>p[1]);
  const hull=[...left,...right.toReversed()];
  slab(g,m.deck,hull,-.075,.15);
  slab(g,m.charcoal,hull,3.846,.132);
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i];
    cladding(g,m,c,a,wall,.222);
    cladding(g,m,b,d,wall,.222);
    const p=approach[i-1],q=approach[i];
    const lerp=(a,b,t)=>a.map((n,j)=>n+t*(b[j]-n));
    for(const [u,v] of [[a,c],[b,d]]){
      strut(g,m.ink,lerp(u,p,.246),lerp(v,q,.246),.003,.006,.086);
      strut(g,m.brass,lerp(u,p,.325),lerp(v,q,.325),.003,.006,.016);
      strut(g,m.luminous,lerp(u,p,.507),lerp(v,q,.507),3.705,.058,.185);
    }
    const count=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/2.58));
    for(let j=1;j<=count;j++){
      if(j===count&&[2,4,7].includes(i))continue;
      rib(g,m,lerp(a,c,j/count),lerp(b,d,j/count),i===path.length-1&&j===count);
    }
  }
  const stop=10.68,entryHalf=1.42,serviceRib=5.93;
  const xs=[-stop,-rearHalf,-serviceRib,-doorAxis,-entryHalf,
    entryHalf,doorAxis,serviceRib,rearHalf,stop];
  // Subdivide the deck and roof so their edges stay within the wall skins.
  const curve=xs.slice(1).flatMap((b,i)=>{
    const a=xs[i],count=Math.ceil((b-a)/.56);
    return Array.from({length:count},(_,j)=>a+(b-a)*j/count);
  });
  curve.push(stop);
  // Join the straight approach along its full chord. A curved inner edge
  // here leaves a 21 mm crescent open at the center of the threshold.
  const throat=curve.filter(x=>Math.abs(x)>=entryHalf);
  const strip=[...throat.map(x=>[x,inner(x)]),...curve.toReversed().map(x=>[x,rear(x)])];
  slab(g,m.deck,strip,-.075,.15);slab(g,m.charcoal,strip,3.846,.132);
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],u=[a,inner(a)],v=[b,inner(b)];
    if(a!==-entryHalf)cladding(g,m,u,v,wall);
    if(b<=-rearHalf||a>=rearHalf)cladding(g,m,[b,rear(b)],[a,rear(a)],wall);
    for(const q of [-1,1]){
      strut(g,m.ink,[a,mid(a)+q*.72],[b,mid(b)+q*.72],.003,.006,.096);
      strut(g,m.luminous,[a,mid(a)+q*.44],[b,mid(b)+q*.44],3.705,.052,.14);
    }
    if(Math.abs(b)===serviceRib||Math.abs(b)===entryHalf)rib(g,m,v,[b,rear(b)]);
  }
  for(const q of [-1,1]){
    const x=stop*q,p=[x,inner(x)],s=[x,rear(x)];
    seal(g,m,q>0?p:s,q>0?s:p,wall,'SERVICE');
  }
}
