import * as T from 'three';
import {transit} from './transit-plan.js';

const threshold=23.75,compression=.9;
const targets=['Docking ring / Titanium','Docking ring / Pale alloy'];
const taperStart=4.4,taperEnd=6.2;

function angularDistance(x,z){
  return ((Math.atan2(z,x)*180/Math.PI+420)%120)-60;
}

export function shelfHeight(x,y,z){
  if(y<=threshold)return y;
  const t=T.MathUtils.clamp((Math.abs(angularDistance(x,z))-taperStart)/(taperEnd-taperStart),0,1);
  return y-compression*(y-threshold)*(1-t*t*(3-2*t));
}

export function shelfPosition(x,y,z){
  const h=shelfHeight(x,y,z);
  const delta=y-h;
  if(delta===0)return [x,y,z];
  // The high corner also holds the full-height side wall of the transfer hall.
  const r=Math.hypot(x,z),wall=transit.hall.right,mouth=transit.mouth;
  const weight=T.MathUtils.smoothstep(Math.max(wall-r,r-mouth),0,mouth-wall);
  const scale=1-.2*weight*delta/r;
  return [x*scale,h,z*scale];
}

function gradient(x,y,z){
  const step=.001;
  const axes=[[step,0,0],[0,step,0],[0,0,step]];
  const columns=axes.map(axis=>{
    const a=shelfPosition(x+axis[0],y+axis[1],z+axis[2]);
    const b=shelfPosition(x-axis[0],y-axis[1],z-axis[2]);
    return a.map((v,i)=>(v-b[i])/(2*step));
  });
  return new T.Matrix3().set(
    columns[0][0],columns[1][0],columns[2][0],
    columns[0][1],columns[1][1],columns[2][1],
    columns[0][2],columns[1][2],columns[2][2]
  ).invert().transpose();
}

export function fitDockingRootShelf(root){
  const report={};
  for(const name of targets){
    const mesh=root.getObjectByName(name);
    if(!mesh)throw Error('Missing docking shelf carrier '+name);
    const geometry=mesh.geometry,p=geometry.attributes.position,n=geometry.attributes.normal;
    const normal=new T.Vector3();
    let count=0;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const fitted=shelfPosition(x,y,z);
      if(fitted[1]===y)continue;
      // Transform the original normals by the inverse transpose of the
      // same local shelf deformation. Other normals keep their raw values.
      normal.fromBufferAttribute(n,i).applyMatrix3(gradient(x,y,z)).normalize();
      p.setXYZ(i,...fitted);
      n.setXYZ(i,...normal.toArray());
      count++;
    }
    p.needsUpdate=n.needsUpdate=true;
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    report[name]=count;
  }
  return report;
}
