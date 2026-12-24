import * as T from 'three';
import {primary} from './primary-plan.js';

// Hinge fit in world metres at the zero port.
// The normal foot, rather than the fitted outer surface, is the mount.
export const hingeStudy=Object.freeze({
  bearing:0,side:1,verticalSign:-1,
  worldFoot:[689.8609117520198,-5.468429096648989,63.3694782728179],
  worldCenter:[690.5741624553525,-5.465035178975794,62.55812913993538],
  normal:[.6602403096260684,.0031416740914877207,-.7510478436349953],
  faceRadius:primary.face,centerY:1.92,
  diameter:4.28,normalRelief:1.08,footprintLap:.065,
  evidence:'Measured diameter and trunnion fit',
});

// axial height along the actual escutcheon normal, then footprint radius.
// Clip only the lower flange where it mates to the existing tie socket.
const fullProfile=[[-.16,2.10],[.18,2.14],[.34,2.02],[.44,1.46],[.665,1.46],
  [.74,1.66],[.94,1.56],[1.08,1.30],[1.00,1.04],[1.08,.76]];
const previewProfile=[[-.16,2.10],[.24,2.14],[.44,1.46],[.665,1.46],[.74,1.64],[1.08,1.30],[1.00,1.04],[1.08,.76]];
const fullFinishes=['dark','dark','hull','dark','hull','hull','hull','dark','hull','hull'];
const previewFinishes=['dark','hull','dark','hull','hull','dark','hull','hull'];

const near=(a,b,t)=>Math.abs(a-b)<t;
const v3=(...xyz)=>new T.Vector3(...xyz);
function studyPiece(root,name){
  const candidates=root.children.filter(o=>{
    if(o.name!==name||!o.isMesh)return false;
    const box=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position),center=box.getCenter(new T.Vector3());
    return center.y<0&&center.z>0;
  });
  if(candidates.length!==1)throw Error('Missing studied lower-left '+name);
  return candidates[0];
}

// Convex footprint of the existing tie socket when viewed along the actual
// shield normal. Its closest supporting line defines the keyed flange edge.
function hull2(points){
  const ordered=points.sort((a,b)=>a.x-b.x||a.y-b.y).filter((p,i,list)=>!i||p.distanceToSquared(list[i-1])>1e-12);
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const chain=list=>{
    const out=[];
    for(const p of list){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=1e-9)out.pop();out.push(p);}
    return out.slice(0,-1);
  };
  return [...chain(ordered),...chain([...ordered].reverse())];
}
function nearestLine(hull){
  if(hull.length<3)throw Error('Empty tie socket footprint');
  let nearest=null;
  for(let i=0;i<hull.length;i++){
    const a=hull[i],edge=hull[(i+1)%hull.length].clone().sub(a);
    const p=a.clone().addScaledVector(edge,T.MathUtils.clamp(-a.dot(edge)/edge.lengthSq(),0,1));
    if(!nearest||p.lengthSq()<nearest.lengthSq())nearest=p;
  }
  if(!nearest)throw Error('No key seat');
  const distance=nearest.length(),direction=nearest.normalize();
  if(hull.some(p=>p.dot(direction)<distance-.0001))throw Error('Socket surrounds hinge center');
  return {distance,direction};
}
function socketLine(socket,foot,u,v,normal){
  const pos=socket.geometry.attributes.position;
  const points=Array.from({length:pos.count},(_,i)=>{
    const p=new T.Vector3().fromBufferAttribute(pos,i).sub(foot);
    return v3(p.dot(u),p.dot(v),p.dot(normal));
  });
  const indices=socket.geometry.index?.array??points.map((_,i)=>i);
  const hull=hull2(points.map(p=>new T.Vector2(p.x,p.y)));
  const whole=nearestLine(hull);
  if(!near(whole.distance,1.55235,.006))throw Error('The studied tie socket moved');
  // The original casting's side wall is slanted. Slice its actual indexed
  // triangles at two heights and validate the resulting plane at others.
  const section=height=>{
    const edge=[];
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=points[indices[i+j]],b=points[indices[i+(j+1)%3]];
      if((a.z<height)===(b.z<height)||a.z===b.z)continue;
      const t=(height-a.z)/(b.z-a.z);
      const p=a.clone().lerp(b,t);edge.push(new T.Vector2(p.x,p.y));
    }
    return nearestLine(hull2(edge));
  };
  const referenceHeight=.1,reference=section(referenceHeight),upper=section(.55),
    slope=(upper.distance-reference.distance)/(.55-referenceHeight);
  const distanceAt=height=>reference.distance+slope*(height-referenceHeight);
  for(const h of [.05,.18,.34,.44,.62]){
    const check=section(h);
    if(check.direction.distanceTo(reference.direction)>.003||!near(check.distance,distanceAt(h),.003))
      throw Error('A nonplanar socket wall requires a new mating fit');
  }
  return {distance:whole.distance,direction:reference.direction,hull,referenceHeight,referenceDistance:reference.distance,slope,distanceAt};
}

function axisAngles(profile,sides,line){
  const angle=Math.atan2(line.direction.y,line.direction.x),tau=2*Math.PI;
  const wrap=x=>(x%tau+tau)%tau;
  const list=Array.from({length:sides},(_,i)=>i*tau/sides);
  for(const [height,radius] of profile){
    const limit=line.distanceAt(height)+hingeStudy.footprintLap;
    if(height>.65||radius<=limit)continue;
    const d=Math.acos(limit/radius);
    list.push(wrap(angle-d),wrap(angle+d));
  }
  return list.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>1e-7);
}
function makeBoss(foot,normal,u,v,m,line,preview){
  const profile=preview?previewProfile:fullProfile,finishes=preview?previewFinishes:fullFinishes;
  const angles=axisAngles(profile,preview?8:20,line),n=angles.length;
  const verts=[],indices=[],groups=[];
  for(const [height,radius] of profile){
    const limit=line.distanceAt(height)+hingeStudy.footprintLap;
    for(const theta of angles){
      const direction=new T.Vector2(Math.cos(theta),Math.sin(theta));
      const toward=direction.dot(line.direction);
      const reach=height<=.65&&toward>0?Math.min(radius,limit/toward):radius;
      const p=foot.clone().addScaledVector(normal,height).addScaledVector(u,direction.x*reach).addScaledVector(v,direction.y*reach);
      verts.push(...p.toArray());
    }
  }
  // Cap both ends. All profile rings remain physically connected, including
  // the keyed base. A narrow inset seam surrounds the solid center cap.
  const center=(height)=>{const i=verts.length/3;verts.push(...foot.clone().addScaledVector(normal,height).toArray());return i;};
  const base=center(profile[0][0]);
  const cap=center(profile.at(-1)[0]);
  const addGroup=(start,material)=>groups.push({start,count:indices.length-start,materialIndex:material});
  const materialIndex=name=>['dark','hull','light'].indexOf(name);
  let start=indices.length;
  for(let i=0;i<n;i++)indices.push(base,(i+1)%n,i);
  addGroup(start,materialIndex('dark'));
  for(let row=0;row<profile.length-1;row++){
    start=indices.length;
    for(let i=0;i<n;i++){
      const a=row*n+i,b=row*n+(i+1)%n,c=a+n,d=b+n;
      indices.push(a,b,d,a,d,c);
    }
    addGroup(start,materialIndex(finishes[row]));
  }
  start=indices.length;
  for(let i=0;i<n;i++)indices.push(cap,(profile.length-1)*n+i,(profile.length-1)*n+(i+1)%n);
  addGroup(start,materialIndex(finishes.at(-1)));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);
  for(const group of groups)geo.addGroup(group.start,group.count,group.materialIndex);
  geo.computeVertexNormals();
  const part=new T.Mesh(geo,[m.dark,m.hull,m.light]);
  part.name='Measured lower-left shoulder hinge';
  part.userData.hinge={profile:profile.map(row=>row.slice()),segments:n,normalProtrusion:1.08,
    originalSocketLineDistance:line.distance,lap:hingeStudy.footprintLap,wallReferenceHeight:line.referenceHeight,wallReferenceDistance:line.referenceDistance,wallSlope:line.slope,keyDirection:line.direction.toArray(),keyPolygon:line.hull.map(p=>p.toArray()),
    foot:foot.toArray(),normal:normal.toArray(),u:u.toArray(),v:v.toArray(),preview};
  return part;
}

// Call after the shared collar's existing wrap, before the root's rotation
// and translation. The seat is chosen from its actual triangulated shield.
export function addShoulderHinge(root,m,preview=false){
  const seat=studyPiece(root,'Raised shoulder escutcheon'),socket=studyPiece(root,'Shield tie socket');
  const [x,y,z]=hingeStudy.worldFoot;
  const local=v3(x-hingeStudy.faceRadius,y-hingeStudy.centerY,z);
  root.updateMatrixWorld(true);
  const ray=new T.Raycaster(local.clone().add(v3(15,0,0)),v3(-1,0,0));
  const hit=ray.intersectObject(seat)[0];
  if(!hit||!hit.face||hit.point.distanceTo(local)>.003)throw Error('The measured lower-left escutcheon seat moved');
  const foot=hit.point.clone(),normal=hit.face.normal.clone().normalize();
  if(normal.x<0)normal.negate();
  if(normal.distanceTo(v3(...hingeStudy.normal))>.002)throw Error('The measured escutcheon normal changed');
  const u=normal.clone().cross(v3(0,1,0)).normalize(),v=normal.clone().cross(u).normalize();
  const line=socketLine(socket,foot,u,v,normal);
  const body=makeBoss(foot,normal,u,v,m,line,preview);
  root.add(body);
  return body;
}
