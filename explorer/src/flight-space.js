import * as T from 'three';
import {coverName,landings,top} from './hangar-layout.js';
import {relative} from './ring-layout.js';

// A 14.6 m sphere encloses the full runabout, including its projecting pods.
// Test the real station triangles near the swept path. The array is built
// only when the visitor first boards. The roof moves only before free flight.
export function flightSpace(station,{pose:bay,letter}=landings[0]){
  station.updateWorldMatrix(true,true);
  const buckets=[],pt=new T.Vector3();
  const roof=station.getObjectByName(coverName(letter));
  const padTop=top+(station.userData.elevation?.habitat??0);
  station.traverse(mesh=>{
    if(!mesh.isMesh||mesh.parent?.parent===roof)return;
    const p=mesh.geometry.getAttribute('position'),index=mesh.geometry.index?.array;
    const length=index?.length??p.count;
    const coords=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)pt.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).toArray(coords,3*i);
    for(let start=0;start<length;start+=192){
      const stop=Math.min(start+192,length);
      const box=new T.Box3();
      for(let i=start;i<stop;i++)box.expandByPoint(pt.fromArray(coords,(index?index[i]:i)*3));
      buckets.push({box,coords,index,start,stop});
    }
  });
  const tri=new T.Triangle(),probe=new T.Vector3(),segment=new T.Box3(),ray=new T.Ray(),end=new T.Vector3();
  function check(center,radius,axis=null){
    const r2=radius*radius;
    let first=Infinity;
    if(axis){
      ray.set(center,axis);
      end.copy(center).addScaledVector(axis,radius);
      segment.makeEmpty().expandByPoint(center).expandByPoint(end);
    }else{
      segment.min.copy(center).addScalar(-radius);
      segment.max.copy(center).addScalar(radius);
    }
    for(const bucket of buckets){
      if(!segment.intersectsBox(bucket.box))continue;
      const {coords,index,start,stop}=bucket;
      for(let i=start;i<stop;i+=3){
        tri.a.fromArray(coords,3*(index?index[i]:i));
        tri.b.fromArray(coords,3*(index?index[i+1]:i+1));
        tri.c.fromArray(coords,3*(index?index[i+2]:i+2));
        if(axis){
          if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,probe))first=Math.min(first,probe.distanceToSquared(center));
        }else{
          tri.closestPointToPoint(center,probe);
          if(probe.distanceToSquared(center)<=r2)return 0;
        }
      }
    }
    return Math.sqrt(first);
  }
  function move(position,displacement){
    const parts=Math.ceil(displacement.length()/1.5);
    for(let i=0;i<parts;i++){
      pt.copy(position).addScaledVector(displacement,1/parts);
      // The pressure covers have retracted by handover. Reserve the
      // raised landing surface in their place during manual flight.
      const [u,d]=relative(bay,[pt.x,pt.z]);
      const toPad=Math.hypot(Math.max(0,Math.abs(u)-15),Math.max(0,Math.abs(d)-10.9),pt.y-padTop);
      if(pt.lengthSq()>5200**2||toPad<14.6||check(pt,14.6)===0)return false;
      position.copy(pt);
    }
    return true;
  }
  function behind(position,offset,out){
    const axis=offset.clone().normalize();
    const length=offset.length();
    const hit=check(position,length,axis);
    return out.copy(position).addScaledVector(axis,Math.min(length,hit-1.27));
  }
  return {move,behind,clear:(position,radius=14.6)=>check(position,radius)!==0};
}
