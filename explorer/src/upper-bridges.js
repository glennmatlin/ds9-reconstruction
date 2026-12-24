import * as T from 'three';
import {batch,box,compact,group,put,rad,slab} from './parts.js';
import {placard,strut} from './promenade-parts.js';
import {halls,insideEdge,mallPoint,outsideEdge,topStep} from './promenade-plan.js';
import {locate,relative} from './ring-layout.js';
import {frame,galleryHeight} from './transport.js';
import {galleryDoors,bridgeDeck,bridgeHead,passageHalf} from './gallery-layout.js';

// Technical Manual p. 112 places the public window views on Level 6.
// The bridge angles, ramps and viewing-hall doors are fitted to the model.
const loopRadius=83,loopEdge=85.4;
const floor=3.50,ceiling=6.70,half=1.10,sideLining=.145;
const rampEnd=topStep,rampStart=rampEnd-2.10;
export const hallDoorD=2.80,hallDoorHalf=half;
const firstDoor=hallDoorD-half,lastDoor=hallDoorD+half;
const cutPlanes=[0,1,2,3,4,5];
const depthAt=(r,u)=>Math.sqrt(r*r-u*u)-frame.radius;
const levelAt=d=>floor-(floor-galleryHeight)*T.MathUtils.clamp((d-rampStart)/(rampEnd-rampStart),0,1);

export const bridgeSites=halls.map(hall=>{
  const u=hall.half+1.35;
  const bearing=hall.bearing-Math.asin(u/loopEdge)/rad;
  const [x,z]=mallPoint(bearing,loopEdge),pose={x,z,angle:-bearing*rad};
  const lead=depthAt(loopEdge,u)+5.10;
  const door=[locate(hall,hall.half,firstDoor),locate(hall,hall.half,lastDoor)];
  const path=[
    mallPoint(bearing,loopRadius),[x,z],locate(pose,0,1.75),locate(hall,u,lead),
    locate(hall,u,-3.3),locate(hall,u,rampStart),locate(hall,u,rampEnd),
    locate(hall,u,hallDoorD),locate(hall,hall.half,hallDoorD),
    locate(hall,hall.half-1.38,hallDoorD)
  ];
  return {hall,pose,half,path,bearing,u,lead,door};
});

export function bridgeHeight(point){
  for(const {hall,u} of bridgeSites){
    const [x,d]=relative(hall,point);
    if(Math.abs(x-u)<=half+.06&&d>rampStart&&d<=lastDoor+.06)return levelAt(d);
    if(x>=hall.half-.06&&x<u&&d>=firstDoor-.03&&d<=lastDoor+.03)return galleryHeight;
  }
  return floor;
}

// Retain the outside pieces of a triangle at each plane of an opening. The
// triangles and normals outside the opening keep their original coordinates.
function carve(mesh,toCut,bounds){
  const section=mesh.geometry;
  if(!section.boundingBox)section.computeBoundingBox();
  const transform=toCut.clone().multiply(mesh.matrixWorld);
  if(!section.boundingBox.clone().applyMatrix4(transform).intersectsBox(bounds))return;
  const {index,attributes:{position,normal}}=section;
  const points=position.clone().applyMatrix4(transform);
  const lo=bounds.min.toArray(),hi=bounds.max.toArray();
  const planeDistance=(p,plane)=>{
    const k=plane>>1;
    return plane%2?p[k]-hi[k]:lo[k]-p[k];
  };
  const read=k=>[
    points.getX(k),points.getY(k),points.getZ(k),
    position.getX(k),position.getY(k),position.getZ(k),
    normal.getX(k),normal.getY(k),normal.getZ(k)
  ];
  const vertices=[],normals=[],indices=[];
  const count=index?.count??position.count;
  const get=k=>index?index.getX(k):k;
  const emit=poly=>{
    if(poly.length<3)return;
    const offset=position.count+vertices.length/3;
    for(const p of poly){
      vertices.push(...p.slice(3,6));
      const n=Math.hypot(...p.slice(6))||1;
      normals.push(p[6]/n,p[7]/n,p[8]/n);
    }
    for(let j=2;j<poly.length;j++)indices.push(offset,offset+j-1,offset+j);
  };
  let changed=false;
  for(let i=0;i<count;i+=3){
    const ids=[get(i),get(i+1),get(i+2)];
    let poly=ids.map(read);
    if(cutPlanes.some(k=>poly.every(p=>planeDistance(p,k)>=0))){
      indices.push(...ids);
      continue;
    }
    changed=true;
    for(let plane=0;plane<6&&poly.length>=3;plane++){
      const inside=[],outside=[];
      let a=poly.at(-1),left=planeDistance(a,plane);
      for(const b of poly){
        const right=planeDistance(b,plane);
        if((left>0)!==(right>0)){
          const t=left/(left-right),cross=a.map((v,i)=>v+t*(b[i]-v));
          inside.push(cross);outside.push(cross);
        }
        (right>0?outside:inside).push(b);
        a=b;left=right;
      }
      emit(outside);
      poly=inside;
    }
  }
  if(!changed)return;
  if(!indices.length){mesh.removeFromParent();return;}
  const replacement=new T.BufferGeometry();
  replacement.setAttribute('position',new T.Float32BufferAttribute([...position.array,...vertices],3));
  replacement.setAttribute('normal',new T.Float32BufferAttribute([...normal.array,...normals],3));
  replacement.setIndex(indices);
  compact(replacement);
  if(replacement.index.count)mesh.geometry=replacement;
  else mesh.removeFromParent();
}

function cutBox(root,pose,low,high){
  root.updateWorldMatrix(true,true);
  const basis=new T.Matrix4().makeRotationY(pose.angle);
  basis.setPosition(pose.x,0,pose.z);
  const inverse=basis.invert(),bounds=new T.Box3(new T.Vector3(...low),new T.Vector3(...high));
  const meshes=[];
  root.traverse(node=>{if(node.isMesh)meshes.push(node);});
  for(const mesh of meshes)carve(mesh,inverse,bounds);
}

export function cutBridgeFacades(root,lo=-Infinity,hi=Infinity){
  for(const {pose,bearing} of galleryDoors){
    if(bearing<lo-1.6||bearing>hi+1.6)continue;
    const width=passageHalf+.055;
    cutBox(root,pose,[-width,bridgeDeck,insideEdge-frame.radius-1],
      [width,bridgeHead,outsideEdge-frame.radius+1]);
  }
  for(const {hall,u} of bridgeSites){
    const near=depthAt(insideEdge,u)-1.20,far=depthAt(outsideEdge,u)+1.38;
    const clear=half+.075;
    cutBox(root,hall,[u-clear,floor,near],[u+clear,ceiling,far]);
  }
}

export function cutHallBridgeDoor(lining,hall){
  cutBox(lining,{x:0,z:0,angle:0},
    [hall.half-.28,galleryHeight,firstDoor],[hall.half+.28,ceiling,lastDoor]);
}

function ramp(root,m,edge,y1,y2){
  const points=edge.map(([x,z],i)=>[x,i<2?y1:y2,z]);
  const vertices=points.flat().concat(points.flatMap(([x,y,z])=>[x,y-.18,z]));
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex([
    0,3,1,1,3,2, 4,5,7,5,6,7, 0,1,4,1,5,4,
    1,2,5,2,6,5, 2,3,6,3,7,6, 3,0,7,0,4,7
  ]);
  const flat=geometry.toNonIndexed();
  flat.computeVertexNormals();
  put(root,flat,m);
}

function wallSpan(root,m,a,b,y1,y2){
  const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const [x,z]=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const at=[(b[1]-a[1])/length,(a[0]-b[0])/length];
  const offset=p=>[p[0]+at[0]*sideLining/2,p[1]+at[1]*sideLining/2];
  strut(root,m.wall,offset(a),offset(b),4.995,3.41,sideLining);
  strut(root,m.bronze,offset(a),offset(b),6.41,.136,sideLining+.023);
  strut(root,m.metal,a,b,6.25,.074,.037);
  strut(root,m.teal,a,b,6.247,.022,.044);
  const panel=box(root,m.charcoal,x+at[0]*.021,5.13,z+at[1]*.021,length,.92,.048);
  panel.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const n=Math.max(1,Math.ceil(length/1.7));
  for(let i=1;i<n;i++){
    const t=i/n,base=T.MathUtils.lerp(y1,y2,t);
    const p=box(root,m.bronze,a[0]+(b[0]-a[0])*t+at[0]*.031,(base+6.32)/2,
      a[1]+(b[1]-a[1])*t+at[1]*.031,.072,6.32-base,.092);
    p.rotation.y=panel.rotation.y;
  }
  const bar=strut(root,m.brass,a,b,(y1+y2)/2+.19,.072,.074);
  const slope=Math.atan2(y2-y1,length);
  bar.rotateZ(slope);
  bar.scale.x=Math.hypot(length,y2-y1)+.004;
}

function bridge(root,m,wall,site){
  const {hall,pose,u,lead}=site;
  const toHall=(x,d)=>locate(hall,x,d);
  const tangent=(d)=>[-half,half].map(x=>locate(pose,x,d));
  const banks=d=>[-half,half].map(x=>toHall(u+x,d));
  const points=[tangent(-.13),tangent(0),tangent(1.75),banks(lead),banks(rampStart),banks(rampEnd),banks(firstDoor)];
  const heights=[floor,floor,floor,floor,floor,galleryHeight,galleryHeight];
  const corner=[toHall(hall.half-.026,lastDoor),toHall(u+half,lastDoor)];
  const inner=toHall(hall.half,firstDoor);
  const parts=group(hall.name+' upper bridge');
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],y1=heights[i],y2=heights[i+1];
    const edge=[...a,b[1],b[0]];
    if(y1===y2)slab(parts,m.deck,edge,y1-.09,.18);
    else ramp(parts,m.deck,edge,y1,y2);
    slab(parts,m.charcoal,edge,ceiling+.075,.15);
    if(i===0)continue;
    for(const side of [0,1]){
      const [start,end]=side===0?[b[side],a[side]]:[a[side],b[side]];
      wall(...start,...end,.035);
      wallSpan(parts,m,start,end,...(side===0?[y2,y1]:[y1,y2]));
    }
  }
  const [a,b]=points.at(-1);
  const landing=[toHall(hall.half-.026,firstDoor),a,b,corner[1],corner[0]];
  slab(parts,m.deck,landing,galleryHeight-.09,.18);
  slab(parts,m.charcoal,landing,ceiling+.075,.15);
  for(const [start,end] of [[inner,a],[b,corner[1]],[corner[1],toHall(hall.half,lastDoor)]]){
    wall(...start,...end,.035);
    wallSpan(parts,m,start,end,galleryHeight,galleryHeight);
  }
  const [x,z]=toHall(hall.half+.12,hallDoorD);
  const portal=group(hall.name+' upper portal');
  portal.position.set(x,0,z);
  portal.rotation.y=hall.angle+Math.PI/2;
  for(const s of [-1,1]){
    box(portal,m.bronze,s*(half+.065),5.05,0,.13,3.30,.172);
    box(portal,m.teal,s*(half+.046),4.88,.094,.059,1.35,.028);
  }
  box(portal,m.bronze,0,6.59,0,2*half+.26,.22,.20);
  placard(portal,m,hall.name.toUpperCase(),2.12,6.53,.13,m.teal);
  parts.add(portal);
  root.add(batch(parts));
}

export function upperBridges(m,wall){
  const bridges=group('Level 6 viewing hall bridges');
  for(const site of bridgeSites)bridge(bridges,m,wall,site);
  return bridges;
}
