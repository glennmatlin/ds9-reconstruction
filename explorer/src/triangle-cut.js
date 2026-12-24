import {ShapeUtils,Vector2} from 'three';

const eps=1e-9;
const areaEps=1e-14;
const u=9,v=10;
const side=[
  point=>point[v],
  point=>1-point[u]-point[v],
  point=>point[u],
];
const along=[u,v,v];

function cross(a,b,c){
  return (b[u]-a[u])*(c[v]-a[v])-(b[v]-a[v])*(c[u]-a[u]);
}

export function polygonArea(polygon){
  let area=0;
  for(let i=2;i<polygon.length;i++)area+=cross(polygon[0],polygon[i-1],polygon[i]);
  return area;
}

function near(a,b){
  return Math.abs(a[u]-b[u])<=eps && Math.abs(a[v]-b[v])<=eps;
}

function differenceLoops(source,inside){
  const vertices=source.slice();
  const inner=inside.map(point=>{
    const existing=vertices.findIndex(p=>near(point,p));
    if(existing!==-1)return existing;
    return vertices.push(point)-1;
  });
  const next=new Map(),incoming=new Set();
  function edge(a,b){
    if(a===b)return true;
    if(next.has(a)||incoming.has(b))return false;
    next.set(a,b);
    incoming.add(b);
    return true;
  }

  // The clipped polygon is convex, so its contact with a triangle side
  // is a single interval. Keep the parts before and after that interval.
  for(let i=0;i<3;i++){
    const end=(i+1)%3;
    const contacts=inner.filter(id=>Math.abs(side[i](vertices[id]))<=eps);
    contacts.sort((a,b)=>(vertices[a][along[i]]-vertices[b][along[i]])*(i===2?-1:1));
    if(contacts.length){
      if(!edge(i,contacts[0])||!edge(contacts.at(-1),end))return null;
    }else if(!edge(i,end))return null;
  }

  // Reverse the remaining cut edges so the retained surface lies on the left.
  for(let i=0;i<inner.length;i++){
    const a=inner[i],b=inner[(i+1)%inner.length];
    if(side.some(s=>Math.abs(s(vertices[a]))<=eps && Math.abs(s(vertices[b]))<=eps))continue;
    if(!edge(b,a))return null;
  }

  const shapes=[],holes=[];
  while(next.size){
    const start=next.keys().next().value;
    const loop=[];
    let index=start;
    do{
      loop.push(index);
      const after=next.get(index);
      if(after===undefined)return null;
      next.delete(index);
      index=after;
    }while(index!==start);
    const area=polygonArea(loop.map(id=>vertices[id]));
    if(Math.abs(area)<=areaEps)return null;
    (area>0?shapes:holes).push(loop);
  }
  if(holes.length && (holes.length!==1 || shapes.length!==1))return null;
  return {vertices,shapes,holes};
}

// Positions and normals stay on the source triangle. The last two vertex
// fields are the weights of its second and third corner, so we can solve
// the planar difference in a unit triangle even on a rotated hull.
export function triangleDifference(source,inside,removed){
  if(!Number.isFinite(removed)||removed<0||removed>1+eps)return null;
  const loops=differenceLoops(source,inside);
  if(!loops)return null;
  const {vertices,shapes,holes}=loops;
  const points=loop=>loop.map(id=>new Vector2(vertices[id][u],vertices[id][v]));
  const faces=[];
  let remaining=0;
  for(const shape of shapes){
    const indices=shape.concat(holes.flat());
    const triangles=ShapeUtils.triangulateShape(points(shape),holes.map(points));
    for(const triangle of triangles){
      const [a,b,c]=triangle.map(index=>indices[index]);
      const area=cross(vertices[a],vertices[b],vertices[c]);
      if(!Number.isFinite(area)||area===0)return null;
      remaining+=Math.abs(area);
      if(area>0)faces.push(a,b,c);
      else faces.push(a,c,b);
    }
  }
  if(Math.abs(remaining-(1-removed))>eps)return null;
  return {vertices,faces};
}
