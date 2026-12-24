import * as T from 'three';

// Continue the pale upper plate to the fitted grille roof. This applies
// only to the original crest corners and leaves every indexed face in place.
const oldRadius=715.45,oldHeight=9.45;
const newRadius=718,newHeight=5.8;
const smooth=t=>T.MathUtils.smoothstep(t,0,1);
function weight(degrees){
  const cargo=Math.abs((degrees-265.4+540)%360-180);
  const primary=Math.abs((degrees+60)%120-60);
  return smooth((cargo-2.25)/1)*smooth((primary-9.2)/2);
}
function spanPoint(point){
  const radius=Math.hypot(point.x,point.z);
  if(Math.abs(radius-oldRadius)>=.004||Math.abs(point.y-oldHeight)>=.004)return null;
  const bearing=(T.MathUtils.radToDeg(Math.atan2(point.z,point.x))+360)%360;
  const amount=weight(bearing);
  if(amount===0)return null;
  const scale=1+(newRadius-oldRadius)*amount/oldRadius;
  return new T.Vector3(point.x*scale,point.y+(newHeight-oldHeight)*amount,point.z*scale);
}
function shoulderPoint(point){
  const bearing=T.MathUtils.radToDeg(Math.atan2(point.z,point.x));
  const angle=Math.abs((bearing+420)%120-60);
  if(angle<=7.16||angle>=11.2)return null;
  const span=smooth((angle-9.2)/2);
  const radius=710+5.45*smooth((angle-6.6)/2.6)+2.55*span;
  if(Math.abs(Math.hypot(point.x,point.z)-radius)>=.004||Math.abs(point.y-(9.45-3.65*span))>=.004)return null;
  return new T.Vector3(point.x,9.45-3.65*smooth((angle-7.16)/1.7),point.z);
}
export function beltPoint(point){
  const span=spanPoint(point);
  return shoulderPoint(span??point)??span;
}
function faceVector(position,ids){
  const [a,b,c]=ids.map(i=>new T.Vector3().fromBufferAttribute(position,i));
  return b.sub(a).cross(c.sub(a)).normalize();
}
function fitCourse(part,transform){
  const mesh=part.getObjectByName('Docking ring / Titanium');
  if(!mesh?.isMesh)throw Error('Missing sloping belt carrier');
  const g=mesh.geometry.clone(),p=g.attributes.position,n=g.attributes.normal;
  const old=p.clone(),changed=new Set(),v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const point=transform(v.fromBufferAttribute(old,i));
    if(point){
      p.setXYZ(i,point.x,point.y,point.z);changed.add(i);
    }
  }
  if(changed.size===0)throw Error('Empty sloping belt course');
  const oldNormals=new Map(),newNormals=new Map(),ids=g.index.array;
  const key=id=>[
    old.getX(id),old.getY(id),old.getZ(id),n.getX(id),n.getY(id),n.getZ(id)
  ].join('/');
  const accumulate=(map,i,normal)=>{
    if(map.has(i))map.get(i).add(normal);
    else map.set(i,normal.clone());
  };
  for(let i=0;i<ids.length;i+=3){
    const corners=Array.from(ids.slice(i,i+3));
    if(!corners.some(id=>changed.has(id)))continue;
    const before=faceVector(old,corners),after=faceVector(p,corners);
    for(const id of corners){
      accumulate(oldNormals,key(id),before);
      accumulate(newNormals,key(id),after);
    }
  }
  const q=new T.Quaternion(),normal=new T.Vector3();
  for(let id=0;id<n.count;id++){
    const signature=key(id),before=oldNormals.get(signature);
    if(!before)continue;
    const after=newNormals.get(signature);
    q.setFromUnitVectors(before.clone().normalize(),after.clone().normalize());
    normal.fromBufferAttribute(n,id).applyQuaternion(q);
    n.setXYZ(id,normal.x,normal.y,normal.z);
  }
  g.boundingBox=null;g.boundingSphere=null;
  p.needsUpdate=true;n.needsUpdate=true;
  mesh.geometry=g;
  return changed;
}

export function fitOuterBelt(part){
  const span=fitCourse(part,spanPoint);
  const shoulders=fitCourse(part,shoulderPoint);
  return new Set([...span,...shoulders]).size;
}
