import * as T from 'three';

// Retain all visible skin vertices. A folded return shares an exposed
// boundary edge and penetrates the actual carrier instead of ending in air.
function boundaryEdges(geometry){
  const {index,attributes:{position}}=geometry,edges=new Map();
  const point=id=>new T.Vector3().fromBufferAttribute(position,id);
  for(let i=0;i<index.count;i+=3){
    for(let j=0;j<3;j++){
      const a=point(index.getX(i+j)),b=point(index.getX(i+(j+1)%3));
      if(a.distanceToSquared(b)<1e-9)continue;
      const key=[a.toArray().join(','),b.toArray().join(',')].sort().join('/');
      if(edges.has(key))edges.delete(key);
      else edges.set(key,[a,b]);
    }
  }
  return [...edges.values()];
}

function supportEdges(edges,mode){
  const points=edges.flat(),low=Math.min(...points.map(p=>p.y)),high=Math.max(...points.map(p=>p.y));
  const ends=[low,high].map(y=>{
    const atEnd=edges.filter(([a,b])=>Math.abs(a.y-y)<1e-6&&Math.abs(b.y-y)<1e-6);
    const candidates=atEnd.length?atEnd:edges.filter(([a,b])=>Math.abs(a.y-y)<1e-6||Math.abs(b.y-y)<1e-6);
    return candidates.sort(([a,b],[c,d])=>c.distanceToSquared(d)-a.distanceToSquared(b))[0];
  });
  if(mode==='ends')return ends;
  if(mode==='start')return [ends[0]];
  const mid=(low+high)/2;
  // Select the two outer sides at the halfway height of the pallet or vent.
  const across=edges.filter(([a,b])=>Math.min(a.y,b.y)<=mid&&Math.max(a.y,b.y)>=mid&&a.y!==b.y)
    .sort(([a,b],[c,d])=>(a.x+b.x)-(c.x+d.x));
  return [across[0]];
}

export function mountSheet(mesh,carrier,direction,mode='ends'){
  const geometry=mesh.geometry,positions=[],normals=[],indices=[];
  const {index,attributes:{position,normal}}=geometry;
  const ray=new T.Raycaster();
  for(const edge of supportEdges(boundaryEdges(geometry),mode)){
    if(!edge)throw Error('No boundary edge for '+mesh.name);
    const [a,b]=edge,mid=a.clone().lerp(b,.5);
    ray.set(mid,direction);
    const hit=ray.intersectObject(carrier,false)[0];
    if(!hit)throw Error('No actual carrier for '+mesh.name+' at '+mid.toArray());
    const seat=hit.point.clone().addScaledVector(direction,.28);
    const n=a.clone().sub(b).cross(seat.clone().sub(b)).normalize();
    const start=position.count+positions.length/3;
    for(const p of [b,a,seat]){
      positions.push(...p.toArray());
      normals.push(...n.toArray());
    }
    indices.push(start,start+1,start+2);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute([...position.array,...positions],3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute([...normal.array,...normals],3));
  geometry.setIndex([...index.array,...indices]);
  geometry.boundingBox=null;
  geometry.boundingSphere=null;
}
