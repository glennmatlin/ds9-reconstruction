import {MathUtils,Float32BufferAttribute,Raycaster,Vector3} from 'three';

// Shared radial fit from the native s1_pylon_pressure operation. The native
// exporter keeps its original geometry and applies that operation in Blender.
const profile = [[0,703],[17,703],[40,699],[65,679],[102,663],[147,644],[199,620]];
const target = [[18.5,672.28],[25,672.28],[36.1,670.3],[48.6,667],[61.9,664.3],
  [73.1,662],[86,659.1],[97.5,656.3],[109.8,653.1],[121.1,649.8],
  [133,646.3],[144.2,642.7],[156.2,638.4],[169,633.4],[181,631.2]];

function slopes(rows){
  const segments=rows.slice(1).map(([h,x],i)=>(x-rows[i][1])/(h-rows[i][0]));
  return rows.map((_,i)=>{
    const a=segments[i-1],b=segments[i];
    if(a===undefined)return b;
    if(b===undefined)return a;
    return a*b>0?2/(1/a+1/b):0;
  });
}

function curve(rows){
  const gradients=slopes(rows);
  return y=>{
    if(y<=rows[0][0])return rows[0][1];
    if(y>=rows.at(-1)[0])return rows.at(-1)[1];
    const j=rows.findIndex(([h])=>h>=y),i=j-1;
    const [a,x]=rows[i],[b,z]=rows[j],step=b-a,t=(y-a)/step;
    return MathUtils.lerp(x,z,t*t*(3-2*t))+step*(t*(1-t)**2*gradients[i]+(t-1)*t*t*gradients[j]);
  };
}
const original=curve(profile),fitted=curve(target);

export function fittedRadius(x,y){
  if(y<18.5||y>175||x<=652)return x;
  const outer=MathUtils.lerp(672.28,original(y),MathUtils.smoothstep(y,22.75,50));
  const amount=Math.max(0,outer-fitted(y))*MathUtils.smoothstep(y,18.5,26.5)
    *(1-MathUtils.smoothstep(y,156,175));
  const position=Math.min(1,(x-652)/Math.max(1,outer-652));
  const weight=(position<.24?position**2/.48:position-.12)/.88;
  return x-amount*weight;
}

export function fitPressureMesh(mesh){
  const geometry=mesh.geometry,position=geometry.attributes.position;
  let changed=false;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),fitted=fittedRadius(x,position.getY(i));
    if(fitted===x)continue;
    position.setX(i,fitted);
    changed=true;
  }
  if(!changed)return;
  position.needsUpdate=true;
  geometry.computeVertexNormals();
  geometry.boundingBox=null;
  geometry.boundingSphere=null;
}

// The native slot is a 10 mm relief. Keep the original compact conduit
// outside the tooth run, but let the actual pressure face carry its 1.20 m
// dark finish within the run. This avoids competing depth samples between
// two almost coincident sheets and preserves both solid metal rack rows.
export function trimRackSlot(mesh,pressure){
  const geometry=mesh.geometry,old=geometry.attributes.position;
  const rows=new Map();
  for(const id of new Set(geometry.index.array)){
    const y=old.getY(id),row=rows.get(y)??[];
    row.push([old.getX(id),y,old.getZ(id)]);rows.set(y,row);
  }
  const start=46.5,end=146.1;
  const stock=[...rows].sort(([a],[b])=>a-b);
  const ray=new Raycaster(),inward=new Vector3(-1,0,0);
  const seat=(y,z,depth=.025)=>{
    ray.set(new Vector3(740,y,z),inward);
    const hit=ray.intersectObject(pressure,false)[0];
    if(!hit)throw Error('Missing pressure behind rack slot at '+[y,z]);
    return [hit.point.x+depth,y,z];
  };
  const before=stock.filter(([y])=>y<start).map(([,row])=>row.sort((a,b)=>a[2]-b[2]));
  const after=stock.filter(([y])=>y>end).map(([,row])=>row.sort((a,b)=>a[2]-b[2]));
  before.push([-.60,.60].map(z=>seat(start,z)));
  after.unshift([-.60,.60].map(z=>seat(end,z)));
  const positions=[],index=[];
  for(const group of [before,after]){
    for(const [i,row] of group.entries()){
      if(row.length!==2)throw Error('Unexpected compact conduit row');
      const b=positions.length/3;
      positions.push(...row.flat());
      if(i===0)continue;
      const a=b-2;
      index.push(a,b,a+1,a+1,b,b+1);
    }
  }
  // Both original conduit ends fold back through the same pressure surface.
  for(const [row,y] of [[2*(before.length-1),start],[2*before.length,end]]){
    const i=positions.length/3;
    positions.push(...seat(y,0,-.20));
    index.push(row,row+1,i);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setIndex(index);
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
  geometry.boundingBox=null;
  geometry.boundingSphere=null;
}

// Seat the outside lip of each compact rack shoulder on the actual pressure
// surface. At the lower terminal the narrow opening reaches the measured
// 1.20 m slot just below the first tooth valley.
export function fitRackShoulders(meshes,pressure){
  const ray=new Raycaster(),inward=new Vector3(-1,0,0);
  for(const mesh of meshes.filter(o=>o.name==='Rack shoulder')){
    const g=mesh.geometry,p=g.attributes.position;
    for(let i=0;i<p.count;i+=2){
      const outer=Math.abs(p.getZ(i))>Math.abs(p.getZ(i+1))?i:i+1;
      const inner=outer===i?i+1:i;
      const y=p.getY(outer),z=p.getZ(outer);
      ray.set(new Vector3(740,y,z),inward);
      const hit=ray.intersectObject(pressure,false)[0];
      if(!hit)throw Error('Missing pressure behind rack shoulder at '+[y,z]);
      p.setX(outer,hit.point.x-.075);
      if(y===45)p.setZ(inner,Math.sign(z)*.54);
      if(y===46.5){
        p.setZ(inner,Math.sign(z)*.60);
        p.setY(inner,46.45);
      }
    }
    p.needsUpdate=true;
    g.computeVertexNormals();
    g.boundingBox=null;g.boundingSphere=null;
  }
}

// Five measured rows replace the sharp reversal where the earlier radial
// retreat reached its fixed 652 m boundary. Both ends and the outer shoulder
// retain their existing pressure stations.
const grooveRows=[
  [113.25,1.207212,1.931539,.14],
  [118.875,1.182339,1.891742,.18],
  [124.5,1.160206,1.856330,.24],
  [130.125,1.140861,1.825377,.38],
  [135.75,1.124347,1.798956,.80]
];
export function fairPressureGroove(pressure){
  const g=pressure.geometry,p=g.attributes.position;
  let edits=0;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),z=Math.abs(p.getZ(i));
    if(p.getX(i)<=635)continue;
    const row=grooveRows.find(r=>r[0]===y);
    if(!row)continue;
    const [,center,shoulder,rise]=row;
    const x=MathUtils.lerp(653.559326,645.102905,(y-107.625)/33.75);
    if(Math.abs(z-center)<.0001)p.setX(i,x);
    else if(Math.abs(z-shoulder)<.0001)p.setX(i,x+rise);
    else continue;
    edits++;
  }
  if(edits!==20)throw Error('Changed compact pressure groove stations');
  p.needsUpdate=true;g.computeVertexNormals();g.boundingBox=null;g.boundingSphere=null;
}

export function fairPressureGuides(meshes,pressure){
  const ray=new Raycaster(),inward=new Vector3(-1,0,0);
  const channels=meshes.filter(o=>o.name==='Conduit shoulder channel');
  const guides=meshes.filter(o=>o.name==='Raised conduit guide');
  const seat=(mesh,carrier,cut,inner,outer)=>{
    const g=mesh.geometry,p=g.attributes.position;
    let count=0;
    for(const i of new Set(g.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(x<=635||Math.abs(z)>=5.1||Math.abs(y-112.66666412353516)>.0001&&Math.abs(y-130)>.0001)continue;
      ray.set(new Vector3(740,y,z),inward);
      const hit=ray.intersectObject(carrier,false)[0];
      if(!hit)throw Error('Missing guide carrier at '+[y,z]);
      p.setX(i,hit.point.x+(Math.abs(z)<cut?inner:outer));
      count++;
    }
    if(count){p.needsUpdate=true;g.computeVertexNormals();g.boundingBox=null;g.boundingSphere=null;}
    return count;
  };
  const outboard=channels.filter(mesh=>seat(mesh,pressure,3.6,.16,-.16)>0);
  if(outboard.length!==2)throw Error('Expected both outboard channels');
  let count=0;
  for(const guide of guides){
    const z=guide.geometry.attributes.position.getZ(0);
    const carrier=outboard.find(o=>Math.sign(o.geometry.attributes.position.getZ(0))===Math.sign(z));
    if(carrier)count+=seat(guide,carrier,2.9,.19,-.05);
  }
  if(count!==8)throw Error('Changed compact pressure guide stations');
}
