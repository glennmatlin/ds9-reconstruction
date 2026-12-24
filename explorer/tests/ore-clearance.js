import {Box3,Line3,MathUtils,Ray,Triangle,Vector3} from 'three';
import {feedRadius,feedRim} from '../src/ore-manifold.js';
import {oreRadius,oreRim} from '../src/ore-line-plan.js';
import {relative} from '../src/ring-layout.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const point=p=>V(...p);
const cell=15;
function cells({min,max},visit){
  const bin=v=>Math.floor(v/cell);
  for(let i=bin(min.x);i<=bin(max.x);i++){
    for(let j=bin(min.y);j<=bin(max.y);j++){
      for(let k=bin(min.z);k<=bin(max.z);k++)visit(i+257*(j+257*k));
    }
  }
}

const d1=V(),d2=V(),r=V(),c1=V(),c2=V();
const clamp=v=>MathUtils.clamp(v,0,1);
function edgeGap(p1,q1,p2,q2){
  d1.subVectors(q1,p1);d2.subVectors(q2,p2);r.subVectors(p1,p2);
  const a=d1.lengthSq(),e=d2.lengthSq(),b=d1.dot(d2),f=d2.dot(r),c=d1.dot(r);
  let s=0,t=0;
  if(a<1e-13){t=e<1e-13?0:clamp(f/e);}
  else if(e<1e-13){s=clamp(-c/a);}
  else{
    const denom=a*e-b*b;
    if(denom>1e-13)s=clamp((b*f-c*e)/denom);
    t=(b*s+f)/e;
    if(t<0){t=0;s=clamp(-c/a);}
    else if(t>1){t=1;s=clamp((b-c)/a);}
  }
  return c1.copy(p1).addScaledVector(d1,s).distanceToSquared(c2.copy(p2).addScaledVector(d2,t));
}

const temp=V(),ray=new Ray(),target=V();
function collision({seg,limit},face){
  const {start,end}=seg;
  seg.delta(temp).normalize();
  ray.set(start,temp);
  if(ray.intersectTriangle(face.a,face.b,face.c,false,target)&&start.distanceToSquared(target)<=seg.distanceSq())return true;
  if(face.closestPointToPoint(start,target).distanceToSquared(start)<limit||
     face.closestPointToPoint(end,target).distanceToSquared(end)<limit)return true;
  return edgeGap(start,end,face.a,face.b)<limit||edgeGap(start,end,face.b,face.c)<limit||
    edgeGap(start,end,face.c,face.a)<limit;
}

const stationLocal=(line,p)=>{const [x,z]=relative(line.tip.axis,[p.x,p.z]);return [x,p.y,z].map(n=>+n.toFixed(3));};
const direction=new Vector3(), clipped=new Triangle();
const showName=(mesh,root)=>{
  const names=[];
  for(let o=mesh;o&&o!==root;o=o.parent)if(o.name)names.unshift(o.name);
  return names.join(' / ');
};

// Bound the exact straight tube at the coupling plane. The long-run
// capsule is conservative between joints. Its rounded end would extend
// through the conveyor plate or into the intentionally fitted old casting.
function cap(p,face){
  if(!p.capped&&!p.tap)return collision(p,face);
  const {seg}=p;
  seg.delta(direction).normalize();
  const plane=p.tap??seg.start;
  if(p.tap)direction.negate();
  const output=[];
  const corners=[face.a,face.b,face.c];
  for(let i=0;i<3;i++){
    const a=corners[i],b=corners[(i+1)%3];
    const da=temp.subVectors(a,plane).dot(direction)-.00025;
    const db=temp.subVectors(b,plane).dot(direction)-.00025;
    if(da>=0)output.push(a);
    if((da>=0)!==(db>=0))output.push(a.clone().lerp(b,da/(da-db)));
  }
  for(let i=2;i<output.length;i++){
    clipped.set(output[0],output[i-1],output[i]);
    if(collision(p,clipped))return true;
  }
  return false;
}

function collisions(root,lines){
  const bins=new Map(), region=new Box3(), hull=new Box3(), face=new Triangle();
  const regions=[];
  for(const l of lines){
    const extent=new Box3();
    if(l.kind){
      for(let i=1;i<l.points.length;i++){
        const a=point(l.points[i-1]),b=point(l.points[i]);
        const tap=i===l.points.length-1?b:null;
        // The sleeve stops 0.124 m before the nozzle plane. Only the
        // narrower pipe jacket enters the last 0.100 m of the socket.
        if(tap){
          const shoulder=b.clone().lerp(a,.100/a.distanceTo(b));
          add(l,a,shoulder,i,feedRim+.003,false,shoulder,extent);
          add(l,shoulder,b,i,feedRadius+.003,false,tap,extent);
        }else add(l,a,b,i,feedRim+.003,false,null,extent);
      }
      regions.push(extent);
      continue;
    }
    const end=point(l.points.at(-1)),before=point(l.points.at(-2));
    const tap=end.clone().lerp(before,.145/end.distanceTo(before));
    for(let i=1;i<l.points.length;i++){
      const a=point(l.points[i-1]),b=point(l.points[i]),last=i===l.points.length-1;
      if(i===1){
        const neck=a.clone().lerp(b,.26/a.distanceTo(b));
        add(l,a,neck,i,oreRadius+.004,true,false,extent);
        add(l,neck,b,i,oreRim+.004,true,false,extent);
        continue;
      }
      // The old pipe end sits inside the separator casting. The final
      // 0.145 m of this jacket nests into the same occupied sleeve.
      if(last)b.copy(tap);
      // Reserve another 160 mm around every clamp beside the recessed
      // sensor banks. The adjoining deck walls and shell both bound the run.
      const height=Math.abs((a.y+b.y)/2);
      const reserve=height>230&&height<456?.16:0;
      add(l,a,b,i,(last?oreRadius:oreRim)+.004+reserve,false,i>=l.points.length-2?tap:null,extent);
    }
    regions.push(extent);
  }
  function add(l,a,b,i,radius,capped,tap,extent){
    const box=new Box3().setFromPoints([a,b]).expandByScalar(radius);
    const item={l,seg:new Line3(a,b),box,i,limit:radius*radius,capped,tap,stamp:-1};
    cells(box,k=>{
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(item);
    });
    region.union(box);
    extent.union(box);
  }
  const hits=new Map();
  let stamp=0;
  root.updateMatrixWorld(true);
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh||['Pylon ore conduits','Ore branch connections'].includes(mesh.parent.name))return;
    const {geometry,matrixWorld}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    hull.copy(geometry.boundingBox).applyMatrix4(matrixWorld);
    if(!regions.some(box=>box.intersectsBox(hull)))return;
    const {index,attributes:{position}}=geometry, ids=index?.array;
    for(let i=0;i<(ids?.length??position.count);i+=3){
      const a=face.a.fromBufferAttribute(position,ids?ids[i]:i).applyMatrix4(matrixWorld);
      const b=face.b.fromBufferAttribute(position,ids?ids[i+1]:i+1).applyMatrix4(matrixWorld);
      const c=face.c.fromBufferAttribute(position,ids?ids[i+2]:i+2).applyMatrix4(matrixWorld);
      hull.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      if(!region.intersectsBox(hull))continue;
      stamp++;
      cells(hull,k=>{
        for(const p of bins.get(k)??[]){
          if(p.stamp===stamp)continue;
          p.stamp=stamp;
          if(!p.box.intersectsBox(hull)||!cap(p,face))continue;
          const part=showName(mesh,root),where=stationLocal(p.l,p.seg.getCenter(V()));
          const key=p.l.id+' / '+part+' / '+Math.floor(where[1]/10);
          if(!hits.has(key))hits.set(key,{line:p.l.id,part,segment:p.i,where,
            triangle:[a,b,c].map(q=>stationLocal(p.l,q))});
        }
      });
    }
  });
  return [...hits.values()];
}

export {V,point,collisions,edgeGap};
