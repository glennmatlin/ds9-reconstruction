import {rad} from './parts.js';
import {arc} from './ring-layout.js';
import {branches,edgeOffset,throat,trunkAxes,trunkDatum,trunkEnd,trunkHatches,trunkHalf,trunkPoint,trunks} from './trunk-plan.js';

const deep='#0c141e',gold='#f3bc72',quiet='#a7bfce',cyan='#9ddedc';
const range=trunkHalf+.06,tile=20,tau=2*Math.PI;
const degrees=([x,z])=>(Math.atan2(-z,x)/rad+360)%360;
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const clamp=t=>Math.max(0,Math.min(1,t));
const key=(x,z)=>Math.floor(x/tile)+4096*Math.floor(z/tile);
const between=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];

function network(area){
  const nodes=[],bins=new Map(),annulus=[];
  const hatches=trunkHatches.filter(h=>h.level===area.level);
  function node(point,y){
    const result={point,y,edges:[],meters:Infinity};
    nodes.push(result);
    return result;
  }
  function link(a,b,kind,name,bearings){
    const meters=bearings?area.r*(bearings[1]-bearings[0])*rad:
      Math.hypot(distance(a.point,b.point),a.y-b.y);
    const edge={a,b,kind,name,meters,bearings};
    a.edges.push(edge);b.edges.push(edge);
    if(bearings)annulus.push(edge);
    else{
      const first=key(Math.min(a.point[0],b.point[0])-range,Math.min(a.point[1],b.point[1])-range);
      const columns=Math.floor((Math.max(a.point[0],b.point[0])+range)/tile)-
        Math.floor((Math.min(a.point[0],b.point[0])-range)/tile);
      const rows=Math.floor((Math.max(a.point[1],b.point[1])+range)/tile)-
        Math.floor((Math.min(a.point[1],b.point[1])-range)/tile);
      for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
        const bin=first+i+4096*j;
        if(!bins.has(bin))bins.set(bin,[]);
        bins.get(bin).push(edge);
      }
    }
    return edge;
  }
  const bearings=[...new Set([...trunkAxes,...area.feeds.map(feed=>feed.theta)])].sort((a,b)=>a-b);
  const ring=new Map(bearings.map(t=>[t,node(arc(t,area.r),area.loopY)]));
  for(const [i,t] of bearings.entries()){
    const next=bearings[i+1]??360;
    link(ring.get(t),ring.get(next%360),'ring','Service ring',[t,next]);
  }
  for(const {theta,id} of area.feeds){
    link(ring.get(theta),node(arc(theta,trunkEnd),area.loopY),'feed',id+' · Underfloor');
  }

  const bypasses=area.feeds.length>0;
  const stations=bypasses?branches:area.y===area.loopY?[]:[318,348];
  for(const hatch of hatches){
    const {theta}=hatch;
    const start=node(hatch.point,area.y);
    start.hatch=hatch;start.meters=0;
    const axis=stations.map(u=>node(trunkPoint(theta,u),trunkDatum(area,u)));
    const spine=[start,...axis,ring.get(theta)];
    for(let i=1;i<spine.length;i++)link(spine[i-1],spine[i],'arm','Crossover access');
    if(!bypasses)continue;
    for(const side of [-edgeOffset,edgeOffset]){
      let previous;
      for(const [i,u] of branches.entries()){
        const current=node(trunkPoint(theta,u,side),area.loopY);
        link(axis[i],current,'cross','Stores cross-passage');
        if(previous)link(previous,current,'edge','Stores bypass');
        previous=current;
      }
    }
  }
  // One search from all three hatches gives every junction its shortest
  // same-deck route. Tails are immutable and shared by arbitrary eye positions.
  const pending=new Set(nodes);
  while(pending.size){
    let current;
    for(const candidate of pending){
      if(!current||candidate.meters<current.meters)current=candidate;
    }
    pending.delete(current);
    for(const edge of current.edges){
      const next=edge.a===current?edge.b:edge.a,meters=current.meters+edge.meters;
      if(meters>=next.meters)continue;
      next.meters=meters;next.hatch=current.hatch;next.via=edge;next.next=current;
    }
  }

  function leg(edge,a,b){
    const q=t=>edge.bearings?
      arc(edge.bearings[0]+(edge.bearings[1]-edge.bearings[0])*t,area.r):
      between(edge.a.point,edge.b.point,t);
    const data={kind:edge.kind,from:q(a),to:q(b),meters:Math.abs(b-a)*edge.meters};
    if(edge.bearings){
      const [u,v]=edge.bearings;
      data.arc={radius:area.r,from:u+(v-u)*a,to:u+(v-u)*b};
    }
    return data;
  }
  for(const source of nodes){
    source.tail=[];
    for(let node=source;node.next;node=node.next){
      const fraction=node.via.a===node?0:1;
      source.tail.push(leg(node.via,fraction,1-fraction));
    }
  }

  function locate(point){
    if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return;
    const radius=Math.hypot(...point);
    if(radius<throat-.002||radius>(bypasses?trunkEnd:area.r)+range)return;
    let best;
    function consider(edge,t){
      const sample=leg(edge,t,t).from,offset=distance(point,sample);
      if(offset>range)return;
      for(const [node,to] of [[edge.a,0],[edge.b,1]]){
        const meters=offset+Math.abs(to-t)*edge.meters+node.meters;
        if(!best||meters<best.meters-1e-7||
          (Math.abs(meters-best.meters)<1e-7&&node.hatch.theta<best.node.hatch.theta)){
          best={edge,t,node,to,offset,meters,sample};
        }
      }
    }
    if(Math.abs(radius-area.r)<=range){
      const t=degrees(point);
      let lo=0,hi=bearings.length;
      while(hi-lo>1){
        const mid=(lo+hi)>>>1;
        if(bearings[mid]<=t)lo=mid;
        else hi=mid;
      }
      const edge=annulus[lo],[a,b]=edge.bearings;
      consider(edge,(t-a)/(b-a));
    }
    for(const edge of bins.get(key(...point))??[]){
      const [x,z]=edge.a.point,[u,v]=edge.b.point,dx=u-x,dz=v-z;
      const t=((point[0]-x)*dx+(point[1]-z)*dz)/(dx*dx+dz*dz);
      const confined=(t< -1e-7&&edge.a.point===edge.a.hatch?.point)||(t>1+1e-7&&edge.kind==='feed');
      if(!confined)consider(edge,clamp(t));
    }
    if(!best)return;
    const {edge,t,node,to,offset,meters,sample}=best,legs=[];
    if(offset>1e-6)legs.push({kind:'approach',from:point,to:sample,meters:offset});
    if(Math.abs(to-t)>1e-8)legs.push(leg(edge,t,to));
    legs.push(...node.tail);
    return {hatch:node.hatch,meters,legs,location:edge.name};
  }
  const links=trunkAxes.flatMap(theta=>[
    [trunkPoint(theta,throat),trunkPoint(theta,area.r)],
    ...(bypasses?[-edgeOffset,edgeOffset].map(side=>[
      trunkPoint(theta,branches[0],side),trunkPoint(theta,branches.at(-1),side),
    ]):[]),
  ]);
  return {area,hatches,links,locate};
}

const routes=new Map(trunks.map(area=>[area.level,network(area)]));
export const trunkReturn=(level,point)=>routes.get(level)?.locate(point);

export function traceTrunkReturn(ctx,route,X,Y,scale){
  if(!route.legs.length)return;
  ctx.beginPath();
  const {from}=route.legs[0];
  ctx.moveTo(X(from[0]),Y(from[1]));
  for(const leg of route.legs){
    if(leg.arc){
      const {radius,from,to}=leg.arc;
      ctx.arc(X(0),Y(0),radius*scale,-from*rad,-to*rad,to>from);
    }else ctx.lineTo(X(leg.to[0]),Y(leg.to[1]));
  }
  ctx.stroke();
}

export function drawTrunkLocator(ctx,level,point,route){
  const {area,hatches,links}=routes.get(level);
  const cx=50,cy=196,scale=.045;
  const X=x=>cx+x*scale,Y=z=>cy+z*scale;
  function dot([x,z],r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(X(x),Y(z),r,0,tau);ctx.fill();
  }
  ctx.save();
  ctx.fillStyle=deep;ctx.fillRect(0,160,370,72);
  ctx.fillStyle='#536471';ctx.fillRect(0,160,370,.9);
  ctx.strokeStyle='#607b8d';ctx.lineWidth=.9;
  ctx.beginPath();ctx.arc(cx,cy,throat*scale,0,tau);ctx.stroke();
  ctx.strokeStyle='#a5bac6';ctx.lineWidth=1.15;
  ctx.beginPath();ctx.arc(cx,cy,area.r*scale,0,tau);
  for(const [[a,b],[c,d]] of links){ctx.moveTo(X(a),Y(b));ctx.lineTo(X(c),Y(d));}
  ctx.stroke();
  ctx.strokeStyle=gold;ctx.lineWidth=1.7;traceTrunkReturn(ctx,route,X,Y,scale);
  for(const hatch of hatches)dot(hatch.point,1.8,cyan);
  dot(route.hatch.point,2.5,gold);
  dot(point,3.8,deep);dot(point,2.3,'#f7e4c4');
  ctx.textAlign='left';ctx.textBaseline='middle';ctx.font='600 12px system-ui';
  ctx.fillStyle='#eeeae4';ctx.fillText('Service circuit · Habitat Level '+area.number,101,174,261);
  ctx.font='11px system-ui';ctx.fillStyle=quiet;
  ctx.fillText(route.location+'   ·   R '+Math.hypot(...point).toFixed(1)+' m',101,191,261);
  const length=Math.round(route.meters).toLocaleString('en-US');
  ctx.fillStyle=gold;ctx.fillText('Return via hatch '+route.hatch.theta+'°   ·   '+length+' m',101,208,261);
  ctx.fillStyle=quiet;ctx.fillText('Gold line follows the tunnel route',101,223,261);
  ctx.restore();
}
