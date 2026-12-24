import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three';
import {group,box,batch,put} from './parts.js';
import {trunks,trunkHalf as h,trunkHeight as high} from './trunk-plan.js';
import {sideAt,runLength,trunkSections} from './trunk-sections.js';
import {serviceLiner} from './trunk-liner.js';
import {fitRun} from './trunk-details.js';
import {deck} from './ring-layout.js';

const thickness=.13;
const shell=h+thickness;

// The ends are cut normal to the ring radius at a bend. Opposing liners
// share edge vertices, including the slope breaks on the transporter ramp.
function plate(g,m,a,b,left,right,low,top){
  const p=(plane,z,y)=>{
    const [x,t]=sideAt(plane,z);
    return [x,plane.y+y,t];
  };
  const corners=[p(a,left,low),p(a,right,low),p(a,right,top),p(a,left,top),
    p(b,left,low),p(b,right,low),p(b,right,top),p(b,left,top)];
  const coords=[];
  for(const [a,b,c,d] of [[0,1,2,3],[7,6,5,4],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]]){
    coords.push(...corners[a],...corners[b],...corners[c],...corners[a],...corners[c],...corners[d]);
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(coords,3));
  mesh.computeVertexNormals();
  put(g,mesh,m);
}

function cap(root,m,plane,sign,wall,feed){
  const [x,z]=plane.center,[tx,tz]=plane.right;
  const end=group('Inspection cover');
  end.rotation.y=Math.atan2(tx,tz);
  end.position.set(x,plane.y,z);
  root.add(end);
  box(end,m.charcoal,sign*thickness/2,high/2,0,thickness,high,2*shell);
  wall(...sideAt(plane,-h),...sideAt(plane,h),.025);
  if(!feed)return;
  box(end,m.bronze,-.006,.75,0,.017,1.13,1.04);
  box(end,m.metal,-.016,.735,0,.012,.96,.88);
  for(let k=0;k<6;k++)box(end,m.charcoal,-.024,.416+k*.077,0,.012,.045,.71);
  box(end,m.glassDark,-.026,1.016,0,.015,.179,.694);
  for(const sign of [-1,1])box(end,sign<0?m.amber:m.teal,-.036,1.02,sign*.16,.008,.033,.226);
}

function line(root,m,run,serial,wall){
  const {kind,a,b,sides,start,end}=run;
  plate(root,m.deck,a,b,-shell,shell,-thickness,0);
  const ceiling=kind==='junction'?high:high+.076;
  plate(root,m.charcoal,a,b,-shell,shell,ceiling,high+thickness);
  for(const side of sides){
    const at=side*h;
    plate(root,m.wall,a,b,Math.min(at,side*shell),Math.max(at,side*shell),0,ceiling+.002);
    wall(...sideAt(a,at),...sideAt(b,at),.025);
  }
  if(start)cap(root,m,a,-1,wall,false);
  if(end)cap(root,m,b,1,wall,kind==='feed');
  const [x,z]=a.center,dx=b.center[0]-x,dz=b.center[1]-z;
  const g=group('Access framing');
  root.add(g);
  g.position.set(x,a.y,z);g.rotation.y=Math.atan2(-dz,dx);
  const d=runLength(run);
  // Shear in the direction of travel only. Keep the clear vertical
  // distance constant through the entry and exit of the rising section.
  if(a.y!==b.y){
    g.updateMatrix();
    const rise=new Matrix4();
    rise.elements[1]=(b.y-a.y)/d;
    g.matrix.multiply(rise);g.matrixAutoUpdate=false;
  }
  if(kind==='junction'){
    box(g,m.bronze,h,high+.005,0,1.124,.012,.255);
    box(g,m.luminous,h,high-.004,0,.795,.008,.117);
    box(g,m.ink,h,.001,0,.893,.002,.907);
    box(g,m.metal,h,.002,0,.806,.002,.82);
  }else{
    fitRun(g,m,d,kind,serial);
    serviceLiner(g,m,d,kind,serial);
  }
}

export function buildServiceCircuits(network,m,walls){
  return trunks.map(area=>{
    const floor=group('Access circuit · Level '+area.number);
    network.add(floor);floor.position.y=-deck;
    const byCell=new Map();
    for(const run of trunkSections(area)){
      const [x,z]=run.a.center;
      const key=Math.floor(x/68)+':'+Math.floor(z/68);
      if(!byCell.has(key))byCell.set(key,[]);
      byCell.get(key).push(run);
    }
    let serial=0;
    for(const [key,runs] of byCell){
      const chunk=group('Circuit '+area.number+' · '+key);
      for(const run of runs)line(chunk,m,run,serial++,walls[area.level]);
      floor.add(batch(chunk));
    }
    return {area,floor};
  });
}
