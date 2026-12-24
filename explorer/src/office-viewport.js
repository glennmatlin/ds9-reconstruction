import {BufferGeometry,DoubleSide,Float32BufferAttribute,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {ops} from './ops-layout.js';
import {group,put} from './parts.js';
import {frame} from './transport.js';
import {cutApertures} from './windows.js';

export const officeRear=10.24;
export const officeMouth=[[-1.20,1.00],[1.20,1.00],[1.40,1.18],[1.26,2.91],
  [1.06,3.10],[-1.06,3.10],[-1.26,2.91],[-1.40,1.18]];

// Manual p.31 places a real exterior window on the rear axis. Use the
// installed Ops datum. The shape and structural reveal are fitted choices.
const roomY=ops.base+ops.office;
const portal=[[-1.96,1.75],[1.96,1.75],[2.33,1.97],[2.07,3.79],
  [1.79,4.03],[-1.79,4.03],[-2.07,3.79],[-2.33,1.97]];
const angle=frame.angle,c=Math.cos(angle),s=Math.sin(angle);
const at=(x,y,z)=>new Vector3(c*x+s*z,roomY+y,c*z-s*x);
const glass=new MeshStandardMaterial({name:'Command office pressure glass',color:0x9db9c6,
  transparent:true,opacity:.16,depthWrite:false,roughness:.16,metalness:.08,side:DoubleSide});

function geometry(points,faces){
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points.flatMap(v=>v.toArray()),3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

function bands(root,material,name,a,b,flip=false){
  const faces=[];
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length,k=i+a.length,l=j+a.length;
    faces.push(...(flip?[i,j,k,j,l,k]:[i,k,j,j,k,l]));
  }
  return put(root,geometry([...a,...b],faces),material).name=name;
}

const between=(a,b,f)=>a.map((v,i)=>v.clone().lerp(b[i],f));

export function buildOfficeViewport(opsGroup,m,seat){
  const root=group('Command office exterior viewport');
  opsGroup.add(root);
  const tracer=new Raycaster();
  seat.updateWorldMatrix(true,false);
  function skin(x,y,relief){
    const start=at(x,y,18),dir=at(0,0,1).sub(at(0,0,0));
    tracer.set(start,dir);
    const [hit]=tracer.intersectObject(seat);
    if(!hit)throw Error('Office viewport misses the Ops crown');
    return hit.point.addScaledVector(dir,relief);
  }
  const mouth=[],throat=[],surround=[];
  for(const [i,[x,y]] of portal.entries()){
    const j=(i+1)%portal.length;
    const [u,v]=portal[j],[a,b]=officeMouth[i],[d,e]=officeMouth[j];
    const positions=[0,.20,.40,.60,.80];
    // The lower and upper crown faces meet at Y109. Sample this shoulder
    // break on every edge which crosses it before cutting the pressure skin.
    const crease=(109-roomY-y)/(v-y);
    if(crease>0&&crease<1&&!positions.includes(crease))positions.push(crease);
    for(const t of positions.sort((a,b)=>a-b)){
      const px=x+(u-x)*t,py=y+(v-y)*t;
      mouth.push(at(a+(d-a)*t,b+(e-b)*t,officeRear-.02));
      throat.push(skin(px,py,-.048));
      surround.push(skin(px*1.06,2.89+(py-2.89)*1.08,.049));
    }
  }
  const shoulder=between(mouth,throat,.16),run=between(mouth,throat,.85);
  bands(root,m.bronze,'Office reveal lip',mouth,shoulder);
  bands(root,m.dark,'Splayed office reveal',shoulder,run);
  bands(root,m.light,'Office reveal far casing',run,throat);
  const trim=surround.map((v,i)=>v.clone().lerp(throat[i],.32));
  bands(root,m.hull,'Crown window bezel',trim,surround,true);
  bands(root,m.bronze,'Crown window inner rim',throat,trim,true);

  const glazed=[],indices=[];
  cutApertures({children:[seat]},[{
    angle,deck:roomY,datum:0,outline:portal,depth:[18,28],
    capture(polygon){
      const base=glazed.length;
      // Reuse the exact clipped crown triangles so the pane closes the
      // sloped opening at the real faceted surface, including the crease.
      for(const [x,y,z] of polygon)glazed.push(new Vector3(x-.062*s,y,z-.062*c));
      for(let i=2;i<polygon.length;i++)indices.push(base,base+i-1,base+i);
    },
  }]);
  const lens=put(root,geometry(glazed,indices),glass);
  lens.name='Command office pressure window';
}
