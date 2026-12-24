import * as T from "three";
import table from "../blender/src/s1a-gate-hardware.json" with {type:"json"};
import {primary} from './primary-plan.js';

const axis=17.05,half=1.20,height=2.4,shoulder=695.80;
const front=primary.jawRadius;
const point=(r,y,u)=>[Math.sqrt(r*r-u*u),y,u];
const mix=(p,q,t)=>p.map((v,i)=>v+t*(q[i]-v));
export function jawParts(pair){
  const {sign,flank,tip}=pair;
  const root=flank.vertices.slice(0,8),end=flank.vertices.slice(8);
  const seat=root.map((p,i)=>mix(p,end[i],.41));
  const inside=sign===-1?2:6;
  const [x,,u]=seat[inside],r0=Math.hypot(x,u);
  const bore=r=>Math.abs(u)+(axis-half-Math.abs(u))*(r-r0)/(front-r0);
  const bevel=end.map(([,y,z])=>{
    const side=Math.abs(z)<13.5||Math.abs(z)>21;
    const offset=side?0:.68;
    const w=Math.abs(z)<17?bore(shoulder)+offset:20.50-offset;
    return point(shoulder,height+(y-height)*(side?1.02:1),sign*w);
  });
  const contact=end.map(([,y,z])=>{
    const side=Math.abs(z)<13.5||Math.abs(z)>21;
    const w=axis+(Math.abs(z)<17?-1:1)*(half-(side?0:.48));
    return point(front,height+Math.sign(y-height)*(side?4.84:5.32),sign*w);
  });
  const band=(a,b,t)=>a.map((p,i)=>mix(p,b[i],t));
  const loops=[root,seat,band(seat,bevel,.87),bevel,band(bevel,contact,.76),contact];
  const vertices=loops.flat(),triangles=[];
  for(const k of [0,1,7,2,6,3,5,4]){
    const j=(inside+k)%8;
    for(let row=0;row<5;row++){
      const a=row*8+j,b=row*8+(j+1)%8;
      triangles.push([a,a+8,b+8],[a,b+8,b]);
    }
  }
  vertices.push([root.reduce((s,p)=>s+p[0],0)/8,1.79,sign*15.8]);
  const nose=[...contact,point(front,height,sign*axis)];
  const fan=[];
  for(let i=0;i<8;i++){
    triangles.push([48,i,(i+1)%8]);
    fan.push([8,(i+1)%8,i]);
  }
  const ribs=tip.vertices.map(([x,y,z])=>{
    const t=(x-693.51)/3.75,r=694.75+4.10*t;
    return point(r,y,sign*(bore(r)+Math.abs(z)-(12.4+t*.43)));
  });
  return {flank:{vertices,triangles},nose:{vertices:nose,triangles:fan},tip:{vertices:ribs,triangles:tip.triangles}};
}

function sheet(profile,transform){
  const geometry=new T.BufferGeometry();
  const points=profile.triangles.flatMap(face=>face.flatMap(i=>profile.vertices[i]));
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.applyMatrix4(transform);
  geometry.computeVertexNormals();
  geometry.setIndex(Array.from({length:points.length/3},(_,i)=>i));
  return geometry;
}

// Keep the full-detail exporter and the original rib registration unchanged.
// The compact station uses the same wrapped contacts as the native overlay.
export function fitPrimaryJaws(docking,m){
  const inserts=docking.children.filter(o=>o.name==='Jaw inward rib insert');
  if(inserts.length&&inserts.length!==6)throw Error('Incomplete primary jaw inserts');
  let k=0;
  for(const angle of [0,120,240]){
    const port=docking.getObjectByName('Primary docking port '+angle+'°');
    const root=port.getObjectByName('Primary recessed oval docking collar');
    const rotation=new T.Matrix4().makeRotationY(-T.MathUtils.degToRad(angle));
    const local=new T.Matrix4().makeTranslation(-primary.face,-root.position.y,0);
    for(const pair of table.pairs){
      const select=name=>root.children.filter(o=>o.name===name&&Math.sign(o.geometry.attributes.position.getZ(0))===pair.sign);
      const [flank]=select('Jaw pad canted flank'),[shoe]=select('Set-in jaw contact shoe');
      const old=[...select('Closed jaw strike pad'),...select('Vertical jaw rail')];
      if(!flank||!shoe||old.length!==3)throw Error('Missing jaw casting');
      const next=jawParts(pair);
      flank.geometry=sheet(next.flank,local);
      shoe.geometry=sheet(next.nose,local);
      flank.material=m.hull;
      shoe.material=m.hull;
      root.remove(...old);
      if(inserts.length){
        const insert=inserts[k++],p=insert.geometry.attributes.position;
        const first=new T.Vector3(...pair.tip.vertices[pair.tip.triangles[0][0]]).applyMatrix4(rotation);
        if(first.distanceTo(new T.Vector3().fromBufferAttribute(p,0))>.001)throw Error('Mismatched jaw insert');
        insert.geometry=sheet(next.tip,rotation);
      }
    }
  }
}
