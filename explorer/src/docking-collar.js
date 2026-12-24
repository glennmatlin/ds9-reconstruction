import * as T from 'three';
import {fieldTexture} from './habitat-cladding.js';
import {transit} from './transit-plan.js';
import {primary} from './primary-plan.js';
import {box,group,put} from './parts.js';
import {addShoulderHinge} from './primary-hinge.js';

const oval=[40.75,18.35],outerBore=transit.outer,innerBore=transit.inner;
const sealRadius=transit.seal,segments=40;
const Y=new T.Vector3(0,1,0);
const round=(u,v,n=segments)=>Array.from({length:n},(_,i)=>{
  const t=2*Math.PI*i/n;
  return [u*Math.cos(t),v*Math.sin(t)];
});

function extrude(g,mat,name,outline,from,to,holes=[]){
  const shape=new T.Shape(outline.map(p=>new T.Vector2(...p)));
  for(const contour of holes)shape.holes.push(new T.Path(contour.map(p=>new T.Vector2(...p))));
  const geom=new T.ExtrudeGeometry(shape,{depth:to-from,bevelEnabled:false});
  geom.rotateY(-Math.PI/2);
  const mesh=put(g,geom,mat,to);
  mesh.name=name;
  return mesh;
}

function skin(g,mat,name,a,b,closed=true){
  const vertices=[],indices=[];
  for(const [x,outline] of [a,b]){
    for(const [u,v] of outline)vertices.push(typeof x==='function'?x(u,v):x,v,u);
  }
  const n=a[1].length;
  for(let i=0;i<(closed&&n>2?n:n-1);i++){
    const j=(i+1)%n;
    indices.push(i,i+n,j+n,i,j+n,j);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geom.setIndex(indices);geom.computeVertexNormals();
  const mesh=put(g,geom,mat);
  mesh.name=name;
}

function ellipseSkin(g,name,rings,n=segments){
  for(let i=1;i<rings.length;i++){
    const [a,u,v]=rings[i-1], [b,w,h,m]=rings[i];
    skin(g,m,name,[a,round(u,v,n)],[b,round(w,h,n)]);
  }
}

function circleSkin(g,name,rings,n=segments){
  ellipseSkin(g,name,rings.map(([x,r,m])=>[x,r,r,m]),n);
}

function badge(g,mat,x,y,u,d,h,w,name){
  const part=box(g,mat,x,y,u,d,h,w);
  part.name=name;
  return part;
}

function disc(g,mat,name,x,y,u,r,depth,n=16,back=true){
  const geom=new T.CylinderGeometry(r,r,depth,n,1,!back);
  geom.rotateZ(-Math.PI/2);
  const part=put(g,geom,mat,x,y,u);
  part.name=name;
  return part;
}

function pin(g,mat,name,a,b,r,n=7){
  const from=new T.Vector3(...a),to=new T.Vector3(...b),delta=to.clone().sub(from);
  const mesh=put(g,new T.CylinderGeometry(r,r,delta.length(),n,1,true),mat);
  mesh.position.copy(from).lerp(to,.5);
  mesh.quaternion.setFromUnitVectors(Y,delta.normalize());
  mesh.name=name;
  return mesh;
}

function insetDisc(g,mat,name,x,y,u,r,depth,n=8){
  const geom=new T.CircleGeometry(r,n);
  geom.rotateY(Math.PI/2);
  const mesh=put(g,geom,mat,x+depth/2,y,u);
  mesh.name=name;
}

const lidRadius=2.46,lidFaceRadius=2.23,lidProjection=.661;
function compactFairingLid(g,m,r,y,u){
  const fraction=lidFaceRadius/lidRadius;
  const foot=(.70-.77*fraction)/(1-fraction);
  for(const [name,material,radius,center,crest] of [
    ['Outer fairing roundel',m.hull,lidRadius,foot,.77],
    ['Roundel plate',m.hull,lidFaceRadius,.70,.70],
  ]){
    const geometry=new T.CircleGeometry(radius,10).rotateY(Math.PI/2);
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++)p.setXYZ(i,r(i===0?center:crest),y+p.getY(i),u+lidProjection*p.getZ(i));
    geometry.computeVertexNormals();
    put(g,geometry,material).name=name;
  }
}

function seatCompactFairingLids(root){
  const rims=root.children.filter(o=>o.name==='Outer fairing roundel');
  const caps=root.children.filter(o=>o.name==='Roundel plate');
  if(rims.length!==4||caps.length!==4)throw Error('Missing compact fairing lids');
  const t=lidFaceRadius/lidRadius;
  for(const [k,cap] of caps.entries()){
    // The inner decagon shares the actual wrapped rim triangle edges.
    const p=cap.geometry.attributes.position,outer=rims[k].geometry.attributes.position;
    for(let i=1;i<p.count;i++)p.setXYZ(i,T.MathUtils.lerp(outer.getX(0),outer.getX(i),t),
      T.MathUtils.lerp(outer.getY(0),outer.getY(i),t),T.MathUtils.lerp(outer.getZ(0),outer.getZ(i),t));
    cap.geometry.computeVertexNormals();
    cap.geometry.computeBoundingSphere();
  }
}

function louver(g,mat,x,y,u){
  const face=[[-.36,-.31],[.40,.033],[-.21,.32]];
  const vertices=face.flatMap(([r,h])=>[x+r,y+h,u-2.645,x+r,y+h,u+2.645]);
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geom.setIndex([0,2,3,0,3,1,2,4,5,2,5,3]);
  geom.computeVertexNormals();
  const mesh=put(g,geom,mat);
  mesh.name='Horizontal air slot louver';
}

function chamfer(u,v,w,h,c){
  const a=u-w/2,b=u+w/2,d=v-h/2,e=v+h/2;
  return [[a+c,d],[b-c,d],[b,d+c],[b,e-c],[b-c,e],[a+c,e],[a,e-c],[a,d+c]];
}

// The measured oval closes the full pressure pocket. Two much flatter
// curved bars sit on its forward face. Their end returns meet the
// angular stops instead of turning through an ellipse at each side.
const halfArch=[[0,14.08],[5.95,13.69],[12.05,12.86],[18.62,11.38],
  [24.56,9.56],[31.55,6.93],[36.20,4.99],[39.66,3.38]];
// The neutral miniature has shallow transverse cuts on the upward
// treads of both bars. Keep the measured bar line, end lands and rear seat.
const treadPitch=1.88,treadWidth=.78,treadBevel=.12,treadDepth=.36;
function treadStations(outline,preview){
  const distances=[0];
  for(let i=1;i<outline.length;i++){
    const a=outline[i-1],b=outline[i];
    distances.push(distances.at(-1)+Math.hypot(b[0]-a[0],b[1]-a[1]));
  }
  const length=distances.at(-1),middle=length/2;
  const grooves=[];
  for(let q=treadPitch/2;q+treadWidth/2+1.35<middle;q+=treadPitch){
    grooves.push(middle-q,middle+q);
  }
  const offsets=[-treadWidth/2,-treadWidth/2+treadBevel,treadWidth/2-treadBevel,treadWidth/2];
  const stations=preview?distances:[...distances,...grooves.flatMap(c=>offsets.map(d=>c+d))].sort((a,b)=>a-b);
  const depth=d=>{
    const nearest=Math.min(...grooves.map(c=>Math.abs(d-c)));
    return T.MathUtils.clamp((treadWidth/2-nearest)/treadBevel,0,1);
  };
  const points=stations.filter((d,i)=>!i||d-stations[i-1]>1e-7).map(d=>{
    let i=distances.findIndex(p=>p>=d-1e-9);
    if(i<=0)i=1;
    const t=(d-distances[i-1])/(distances[i]-distances[i-1]);
    const a=outline[i-1],b=outline[i];
    const cut=preview?0:depth(d)*treadDepth;
    return [T.MathUtils.lerp(a[0],b[0],t),T.MathUtils.lerp(a[1],b[1],t),cut,a[0],b[0],t,d/length];
  });
  return {points,length,depth};
}
// Only the interactive mesh uses a height field. Its U coordinate is
// distance along the original chords, and V is the depth at a profile row.
const finishes=new WeakMap();
function treadFinish(m,{length,depth}){
  if(finishes.has(m))return finishes.get(m);
  const width=2048,height=32,bytes=new Uint8Array(width*height);
  for(let i=0;i<width;i++){
    const cut=depth((i+.5)*length/width);
    for(let j=0;j<height;j++)bytes[j*width+i]=Math.round(255*(1-cut*j/(height-1)));
  }
  const finish=m.clone();
  finish.name='Docking arch treads';
  finish.bumpMap=fieldTexture(bytes,width,height,'Recessed gate grooves',false);
  finish.bumpMap.wrapS=T.ClampToEdgeWrapping;
  finish.bumpScale=treadDepth;
  finish.userData.batchAttributes=['uv'];
  finishes.set(m,finish);
  return finish;
}
function treadStrip(g,material,name,stations,profile,r,sign){
  const vertices=[],indices=[],uv=[],n=stations.length;
  for(const [x,y,weight] of profile){
    for(const [u,v,cut,a,b,t,d] of stations){
      if(material.bumpMap)uv.push(d,(.5+(material.bumpMap.image.height-1)*weight)/material.bumpMap.image.height);
      // Preserve the actual wrapped chord, including the stock's faceting.
      const radius=r(x), ch=T.MathUtils.lerp(Math.sqrt(radius*radius-a*a),Math.sqrt(radius*radius-b*b),t);
      vertices.push(Math.hypot(ch,u),sign*(v+y-sign*cut*weight),sign*u);
    }
  }
  for(let row=0;row<profile.length-1;row++)for(let i=0;i<n-1;i++){
    const k=row*n+i;
    indices.push(k,k+n,k+n+1,k,k+n+1,k+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  if(uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  put(g,geo,material).name=name;
}
function gateArches(g,m,r,preview){
  const outline=[...halfArch.slice(1).reverse().map(([u,y])=>[-u,y]),...halfArch];
  const field=treadStations(outline,preview);
  for(const sign of [-1,1]){
    const profile=[[-.51,-1.78,0],[3.29,-1.78,sign<0?1:0],[3.86,-1.58,sign<0?4/9:0],
      [3.86,-.17,0],[3.42,0,0],[-.51,0,0]];
    const layers=[m.dark,m.dark,m.hull,m.light,m.dark];
    for(const [j,material] of layers.entries()){
      const name=j===2?'Gate arch crown':j===3?'Gate arch bevel':'Gate arch return';
      let rows=[profile[j],profile[j+1]];
      if(sign<0&&j===0)rows=[profile[0],[.12,-1.78,0],[.36,-1.78,1],profile[1]];
      if(sign>0&&j===4)rows=[profile[4],[3.10,0,1],[.36,0,1],[.12,0,0],profile[5]];
      const relief=preview&&material===m.dark&&rows.some(row=>row[2]>0);
      treadStrip(g,relief?treadFinish(material,field):material,name,field.points,rows,r,sign);
    }
    for(const side of [-1,1]){
      const u=side*sign*halfArch.at(-1)[0],v=halfArch.at(-1)[1];
      const end=profile.map(([x,y])=>new T.Vector2(r(x),sign*(v+y)));
      const geo=new T.ShapeGeometry(new T.Shape(end));
      if(side*sign<0){
        geo.setIndex(Array.from(geo.index.array).reverse());
        geo.computeVertexNormals();
      }
      put(g,geo,m.dark,0,0,u).name='Gate arch end';
    }
  }
}

function band(g,m,r,preview){
  const silhouette=[[-42.7,-22.5],[42.7,-22.5],[52.8,-17.9],[57.7,-9.7],[57.7,8.2],
    [52.0,16.1],[42.9,21.78],[-42.9,21.78],[-52.0,16.1],[-57.7,8.2],[-57.7,-9.7],[-52.8,-17.9]];
  const pocket=round(42.96,20.07);
  extrude(g,m.dark,'Full collar pressure structure',silhouette,r(-6.15),r(-.53),[pocket]);
  const face=[[-41.8,-21.9],[41.8,-21.9],[50.9,-17.2],[55.8,-9.2],[55.8,7.4],
    [50.2,15.8],[42.2,21.62],[-42.2,21.62],[-50.2,15.8],[-55.8,7.4],[-55.8,-9.2],[-50.9,-17.2]];
  extrude(g,m.hull,'Recessed collar faceplate',face,r(-.63),r(.56),[pocket]);
  ellipseSkin(g,'Recessed oval socket',[
    [r(.53),43.26,20.38],[r(.61),42.9,20.04,m.hull],
    [r(.072),40.94,18.45,m.dark],[r(-.31),40.74,18.34,m.seam],
  ]);
  extrude(g,m.dark,'Closed 81.5 by 36.7 metre swing panel',round(...oval),r(-5.25),r(.04),[round(7.57,7.57)]);
  ellipseSkin(g,'End-flanged outer rim seal',[
    [r(.039),40.75,18.35],[r(.089),40.08,18.01,m.dark],
    [r(.056),39.95,17.92,m.seam]
  ]);
  gateArches(g,m,r,preview);
  for(const s of [-1,1]){
    const cheek=[[23.6,-6.07],[32.7,-8.39],[38.13,-3.13],[39.30,0],[37.30,3.52],
      [30.8,8.58],[23.2,5.78]].map(([u,y])=>[s*u,y]);
    extrude(g,preview?m.dark:m.seam,'Recessed triangular jaw shoulder',cheek,r(-.54),r(.76));
    for(const y of [-1,1]){
      pin(g,m.bronze,'Jaw guide rail',[r(1.02),y*3.51,s*25.12],[r(1.01),y*.05,s*34.03],.34);
      pin(g,m.dark,'Jaw seat frame',[r(.91),y*4.25,s*25.00],[r(1.01),y*.05,s*34.03],.38);
    }
    pin(g,m.hull,'Jaw guide crosspin',[r(1.11),0,s*30.91],[r(1.11),0,s*34.99],.39);
    gateFittings(g,m,r,s);
  }
}

function gateFittings(g,m,r,s){
  const outline=path=>path.map(([u,v])=>[s*u,v]);
  const block=(name,path,finish,depth)=>extrude(g,finish,name,outline(path),r(-.53),r(depth));
  // The two shoulders carry different equipment above and below the arch.
  block('Upper fluted cover',[[11.93,16.19],[20.17,14.51],[21.04,15.77],
    [21.04,19.81],[12.11,19.72]],m.hull,1.88);
  for(let i=0;i<8;i++){
    const u=12.78+i*1.01,v=16.36-i*.216;
    const base=outline([[u-.32,v],[u-.32,19.69]]),crest=outline([[u,v],[u,19.69]]);
    skin(g,m.light,'Gate cover flute',[r(1.81),base],[r(2.22),crest]);
    skin(g,m.dark,'Gate cover flute',[r(2.22),crest],[r(1.81),outline([[u+.32,v],[u+.32,19.69]])]);
  }
  block('Lower gate control case',[[11.9,-17.7],[20.76,-15.34],[20.04,-11.51],[11.2,-13.94]],m.dark,1.38);
  block('Lower gate hinge plate',[[27.01,-19.42],[36.72,-19.38],[36.72,-11.36],[27.12,-13.82]],m.hull,1.43);
  for(const i of [-1,1])badge(g,m.dark,r(1.63),-16.51+i*.79,s*29.65,.56,.93,4.28,'Hinge slot');
  block('Eccentric lock housing',[[30.8,8.91],[36.66,6.44],[38.54,13.28],[32.36,16.22]],m.dark,1.34);
  disc(g,m.hull,'Lock cam',r(1.69),11.94,s*34.08,2.34,.98,12,false);
  insetDisc(g,m.dark,'Cam button',r(2.19),11.94,s*34.08,1.99,.006,12);
  // Taper away from the flange and leave the inspection points on
  // the neck clear. The split stop assembly fits between the tips.
  const brace=[[2.36,7.61],[9.64,8.83],[9.64,5.53],[5.96,5.53],[4.43,6.66]];
  block('Throat bracing plate',brace,m.dark,2.32);
  block('Throat lower bracing plate',brace.map(([u,v])=>[u,-v]),m.dark,2.32);
}

function jaw(g,m,r,s){
  const outline=[[11.17,-5.3],[12.55,-8.72],[18.92,-9.20],[22.83,-7.91],
    [25.03,-5.98],[25.03,5.29],[21.14,8.50],[14.04,9.10],[11.15,6.21]].map(([u,v])=>[s*u,v]);
  extrude(g,m.bronze,'Docking clamp bed',outline,r(-.43),r(1.87));
  for(const y of [-1,1]){
    pin(g,m.dark,'Retracted jaw actuator',[r(.22),y*9.52,s*25.96],[r(2.18),y*5.74,s*17.88],1.03,10);
    pin(g,m.hull,'Actuator piston',[r(.65),y*8.79,s*24.47],[r(2.32),y*4.92,s*16.22],.63,10);
  }
  // The plans show two long stops extending beyond the recessed quay.
  // The miniature front view locates their shoes on the adjacent guides.
  const strike=primary.jawRadius;
  const a=chamfer(s*15.8,-.13,10.61,13.67,1.65);
  const b=chamfer(s*17.05,.48,8.01,11.11,1.31);
  skin(g,m.dark,'Jaw pad canted flank',[r(1.61),a],[strike-.49,b]);
  extrude(g,m.hull,'Closed jaw strike pad',b,strike-.75,strike-.37);
  const strip=chamfer(s*17.05,.28,2.09,9.22,.44);
  extrude(g,m.dark,'Set-in jaw contact shoe',strip,strike-.40,strike);
  for(const x of [-1,1]){
    badge(g,m.light,strike-.29,.28,s*(17.05+x*1.32),.18,9.18,.248,'Vertical jaw rail');
  }
  const peg=badge(g,m.hull,r(2.69),-.31,s*23.65,2.40,8.91,3.28,'Clamp service stack');
  peg.rotation.x=s*.071;
  for(const d of [-.63,.63])for(const y of [-3.55,-1.54,.49,2.49]){
    insetDisc(g,m.dark,'Jaw pin recess',r(3.893),y,s*(23.7+d),.34,.006,6);
    insetDisc(g,m.bronze,'Jaw pin stud',r(3.900),y,s*(23.7+d),.19,.007,6);
  }
  for(const y of [-1,1]){
    const frame=[[9.5,7.55],[12.4,11.61],[19.47,12.13],[23.68,10.92],[22.3,9.44]]
      .map(([u,v])=>[s*u,y*v]);
    extrude(g,m.hull,'Jaw cradle gusset',frame,r(-.49),r(1.12));
  }
}

function tower(g,m,r,s){
  extrude(g,m.dark,'Docking collar flank tower',chamfer(s*48,-.32,8.23,40.78,1.11),r(-5.84),r(.87));
  extrude(g,m.hull,'Tower face bevel',chamfer(s*47.72,-.31,7.48,39.94,1.02),r(.63),r(1.59));
  for(const y of [-10.77,10.37]){
    extrude(g,m.seam,'Deep louver recess',chamfer(s*47.84,y,6.12,18.12,.84),r(1.58),r(1.74));
    for(let i=0;i<11;i++){
      louver(g,i%4===0?m.light:m.dark,r(2.035),y-7.55+i*1.50,s*47.92);
    }
    for(const q of [-1,1]){
      badge(g,m.bronze,r(1.91),y,s*(47.84+q*3.05),.94,16.47,.52,'Louver end rail');
    }
  }
  for(const y of [-1,1]){
    const circle=s*39.47;
    disc(g,m.hull,'Tower mounting boss',r(1.14),y*16.72,circle,2.1,1.39,12);
    insetDisc(g,m.dark,'Tower boss central recess',r(1.836),y*16.72,circle,.85,.007,10);
    for(const v of [7.11,12.35]){
      badge(g,m.dark,r(.94),y*v,s*42.78,1.25,2.04,1.52,'Tower clamp socket');
      insetDisc(g,m.light,'Tower clamp fastener',r(1.570),y*v,s*42.78,.43,.009,6);
    }
  }
}

function surround(g,m,r,s){
  for(const y of [-1,1]){
    if(y===1){
      const cover=badge(g,m.dark,r(.81),12.92,s*23.85,2.49,7.07,7.84,'Upper maintenance access');
      cover.rotation.x=-s*.371;
      const panel=badge(g,m.blue,r(2.44),12.91,s*23.48,.86,4.48,3.69,'Inset collar control');
      panel.rotation.x=cover.rotation.x;
    }else{
      for(const u of [22.78,24.03]){
        disc(g,m.hull,'Lower hydraulic collar',r(1.08),-14.01,s*u,1.02,1.67,8,false);
      }
    }
    const seat=path=>path.map(([u,v])=>[s*u,y*v]);
    const tongue=seat([[.02,16.46],[6.79,16.46],[9.72,18.61],[5.77,20.19],[.02,20.19]]);
    extrude(g,m.dark,'Split gate latch',tongue,r(-.42),r(1.42));
    badge(g,m.hull,r(1.94),y*17.87,s*1.23,1.24,1.87,2.31,'Gate latch heel');
    pin(g,m.bronze,'Latch axle',[r(1.47),y*18.76,s*1.49],[r(1.46),y*18.76,s*6.03],.53);
    for(const u of [4.62,7.19]){
      insetDisc(g,m.light,'Gate latch fastener',r(1.43),y*18.04,s*u,.39,.008,6);
    }
    pin(g,m.bronze,'Local pressure supply line',[r(1.08),y*19.5,s*30.1],[r(.56),y*18.48,s*36.51],.27);
    pin(g,m.dark,'Local pressure return line',[r(.52),y*20.36,s*25.69],[r(.62),y*18.92,s*33.23],.26);
  }
}

function throat(g,m,r){
  const seal=sealRadius;
  const f=primary.receiverLip;
  circleSkin(g,'15.24 metre transfer tunnel exterior',[
    [seal,7.54],[seal+.32,outerBore,m.bronze],[f-.52,outerBore,m.hull],
    [f,7.37,m.light],[f,7.17,m.dark],[f,innerBore,m.dark]
  ]);
  circleSkin(g,'13.71 metre open section of transfer bore',[
    [f,innerBore],[f-1.79,innerBore,m.dark],[seal+.20,innerBore,m.seam],
  ]);
  disc(g,m.dark,'Closed primary transfer pressure seal',seal+.166,0,0,innerBore+.027,.332,40);
  insetDisc(g,m.seam,'Inset seal face',seal+.365,0,0,innerBore-.15,.068,40);
  badge(g,m.dark,seal+.367,0,0,.124,10.93,.14,'Closed seal rib');
  // The bright central ring on the miniature is smaller than the clear
  // bore. Seat it on the closed door, behind the full-width opening.
  circleSkin(g,'Seal face ring',[
    [seal+.372,4.37],[seal+.55,4.12,m.hull],[seal+.55,3.31,m.receiver??m.gold],
    [seal+.47,3.11,m.bronze],[seal+.47,2.27,m.dark],[seal+.392,2.22,m.seam]
  ],32);
  for(const s of [-1,1]){
    badge(g,m.bronze,f-.97,s*(outerBore+.15),0,.86,1.04,2.62,'Throat local clamp detent');
  }
  const accessory=chamfer(0,0,19.9,20.6,3.55);
  extrude(g,m.hull,'Trapezoidal transfer neck reinforcement',accessory,r(-.10),r(.52),[round(outerBore+.052,outerBore+.052)]);
  for(const y of [-1,1]){
    for(const u of [-1.13,0,1.13]){
      pin(g,m.bronze,'Hinged throat retainers',[r(.73),y*9.04,u],[r(1.23),y*10.16,u],.36,10);
    }
  }
  for(let n=0;n<12;n++){
    const t=2*Math.PI*n/12,u=Math.cos(t)*7.20,y=Math.sin(t)*7.20;
    const head=new T.CircleGeometry(.100,6).rotateY(Math.PI/2);
    head.attributes.position.setX(0,.044);
    put(g,head,m.dark,f-.012,y,u).name='Docking flange screw';
  }
  disc(g,m.beacon,'Recessed sealed-port status lamp',r(1.24),-5.01,-7.46,.61,.68,9,false);
  disc(g,m.dark,'Status lamp hatch',r(.916),-5.01,-7.46,.92,1.07,10);
}

// Carry the face on the radius of the ring. Parallel axial translations
// across a broad flat plate would otherwise exceed the station envelope.
function wrap(root,faceRadius,profile=x=>x){
  root.updateMatrixWorld(true);
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geom=mesh.geometry.clone(),pos=geom.attributes.position;
    geom.applyMatrix4(mesh.matrixWorld);
    for(let i=0;i<pos.count;i++){
      const u=pos.getZ(i),r=profile(pos.getX(i),pos.getY(i),u);
      pos.setX(i,Math.sqrt(r*r-u*u)-faceRadius);
    }
    geom.boundingBox=null;
    geom.boundingSphere=null;
    geom.computeVertexNormals();
    mesh.geometry=geom;
    mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.scale.setScalar(1);
  });
}

// Only the two diagonal bosses with complete faceplate enclosure have
// redundant rear disks. The two opposite bosses straddle the collar cut.
function omitTowerBossBacks(root,faceRadius){
  let removed=0;
  for(const mesh of root.children.filter(o=>o.name==='Tower mounting boss')){
    const g=mesh.geometry,p=g.attributes.position;
    const center=new T.Box3().setFromBufferAttribute(p).getCenter(new T.Vector3());
    if(center.y*center.z>=0)continue;
    const ids=g.index.array,kept=[];
    let cap=0;
    for(let i=0;i<ids.length;i+=3){
      const face=Array.from(ids.slice(i,i+3));
      const rear=face.every(j=>Math.abs(Math.hypot(faceRadius+p.getX(j),p.getZ(j))-faceRadius-.445)<.0002);
      if(rear){cap++;continue;}
      kept.push(...face);
    }
    if(cap!==12)throw Error('Unexpected enclosed tower boss disk');
    g.setIndex(kept);removed+=cap;
  }
  if(removed!==24)throw Error('Missing enclosed tower boss disks');
}

// The closed oval and transfer bore set the collar envelope. The layered frame carries the retracted jaws.
export function primaryCollar(dock,m,angle,faceRadius,verticalOffset,preview=false){
  const root=group('Primary recessed oval docking collar');
  const r=offset=>faceRadius+offset;
  band(root,m,r,preview);
  throat(root,m,r);
  for(const side of [-1,1]){
    jaw(root,m,r,side);
    tower(root,m,r,side);
    surround(root,m,r,side);
  }
  wrap(root,faceRadius);
  if(preview)omitTowerBossBacks(root,faceRadius);
  root.position.set(faceRadius*Math.cos(angle),verticalOffset,faceRadius*Math.sin(angle));
  root.quaternion.setFromAxisAngle(Y,-angle);
  dock.add(root);
  return root;
}

// The side shields turn back into the ring beyond the two louver banks.
// The shallow bevel and hinge bosses follow the front view in photograph 9.
const shoulderRise=u=>Math.max(0,Math.abs(u)-51)*1.22;
function subdivide(path){
  return path.flatMap(([x,y],i)=>{
    const [a,b]=path[(i+1)%path.length];
    const count=Math.ceil(Math.hypot(a-x,b-y)/5.5);
    return Array.from({length:count},(_,j)=>[T.MathUtils.lerp(x,a,j/count),T.MathUtils.lerp(y,b,j/count)]);
  });
}

function shoulder(g,m,r,s,seatRadius,preview){
  const offsets=path=>path.map(([u,v])=>[s*u,v]);
  const bed=offsets([[50.8,19.86],[55.15,19.86],[86.9,4.7],[86.9,-4.65],[74.8,-20.86],[50.8,-20.86],[50.8,-4.65],[50.8,4.7]]);
  const front=offsets([[51.26,19.39],[55.18,19.39],[86.2,4.35],[86.2,-4.17],[74.48,-20.35],[51.26,-20.35],[51.26,-4.17],[51.26,4.35]]);
  // The ring flares away faster at the middle belt than at the upper
  // and lower bevels. Seat the back edge against the installed chords.
  const seat=(u,v)=>seatRadius(u,v)-2.2-shoulderRise(u);
  const outline=subdivide(bed);
  // Keep the two inner corners behind the lip. The lower seat climbs the
  // bevel to retain its overlap while the visible perimeter stays fixed.
  const innerSeat=(u,v)=>{
    if(Math.abs(u)===50.8&&(v===19.86||v===-16.62))return Math.min(seat(u,v),r(-1.03));
    // The upper shelf takes a second bite out of the diagonal on the port side.
    if(u< -73&&u> -74&&v>0)return seat(u,v)-1.2;
    return seat(u,v);
  };
  const back=outline.map(([u,v])=>[u,Math.abs(u)===50.8&&v===-20.86?-16.62:v]);
  skin(g,m.dark,'Shoulder pressure return',[innerSeat,back],[r(-.48),outline]);
  skin(g,m.hull,'Shoulder edge bevel',[r(-.48),bed],[r(.19),front]);
  const close=(material,name,path,x)=>{
    const shape=new T.Shape(path.map(p=>new T.Vector2(...p)));
    const face=new T.ShapeGeometry(shape).rotateY(-Math.PI/2);
    put(g,face,material,x).name=name;
  };
  close(m.hull,'Tapered port shoulder',front,r(.19));
  for(const sign of [-1,1]){
    const edge=path=>path.map(([u,v])=>[s*u,sign*v-.52]);
    const foot=edge([[51.65,.24],[72.86,.24],[72.04,5.6],[68.27,10.86],[56.61,18.4],[52.45,14.12]]);
    const top=edge([[52.41,.59],[71.91,.59],[71.12,5.66],[67.53,10.47],[56.67,17.59],[53.26,13.97]]);
    skin(g,m.dark,'Shield break edge',[r(.14),foot],[r(1.34),top]);
    close(m.dark,'Shoulder half shield',top,r(1.34));
    const seat=edge([[55.01,1.2],[70.52,1.2],[69.53,6.04],[65.6,10.61],[56.78,16.05],[54.75,11.57]]);
    const lip=edge([[55.67,1.58],[69.78,1.58],[68.89,6.0],[65.29,10.08],[56.94,15.45],[55.4,11.57]]);
    skin(g,m.hull,'Inset shield bezel',[r(1.33),seat],[r(2.02),lip]);
    close(m.receiver?m.dark:m.hull,'Raised shoulder escutcheon',lip,r(2.02));
    const y=sign*16.77-.52;
    disc(g,m.dark,'Outer shoulder trunnion',r(1.45),y,s*56.12,1.73,2.63,10,false);
    insetDisc(g,m.light,'Trunnion cap',r(2.755),y,s*56.12,1.63,.032,10);
    insetDisc(g,m.seam,'Recessed locking pin',r(2.78),y,s*56.12,.73,.038,8);
    const v=sign*10.1-.52;
    pin(g,m.dark,'Shield tie rod',[r(2.04),y,s*56.12],[r(2.07),v,s*61.4],.63,6);
    const lug=edge([[56.86,6.38],[59.74,5.11],[63.42,9.45],[59.31,12.52],[56.58,10.95]]);
    extrude(g,m.dark,'Shield tie socket',lug,r(1.92),r(2.94));
    insetDisc(g,m.bronze,'Tie socket through bolt',r(2.947),v-.91*sign,s*59.8,1.20,.03,8);
    const pinY=sign*(sign>0?2.76:14.82);
    const pinU=s*(sign>0?77.25:72.27);
    if(preview)compactFairingLid(g,m,r,pinY,pinU);
    else {
      insetDisc(g,m.dark,'Outer fairing roundel',r(.26),pinY,pinU,1.94,.04,10);
      insetDisc(g,m.light,'Roundel plate',r(.29),pinY,pinU,1.52,.06,10);
    }
  }
  close(m.seam,'Shoulder horizontal joint',offsets([[51.45,-.84],[86.2,-.84],[86.2,-.24],[51.45,-.24]]),r(.282));
  const vent=offsets(preview?[[75.10,-1.72],[82.40,-1.72],[80.10,-10],[75.15,-10]]:
    [[74.32,-1.72],[85.25,-1.72],[80.28,-8.76],[74.54,-8.76]]);
  close(m.seam,'Outer shoulder vent',vent,r(preview?.49:.245));
  for(let j=0;j<(preview?5:4);j++){
    const u=84.41-j*1.14,y=-2.49-j*1.59;
    if(!preview){
      const l=offsets([[75.12,y],[u,y]]),b=offsets([[75.12,y-.59],[u-.38,y-.59]]);
      skin(g,m.light,'Raked shoulder vent blade',[r(.24),l],[r(.91),b]);
      continue;
    }
    // Two facets make the continuous turned lip visible in the oblique
    // photo. The rear edge intersects the existing recessed bed.
    const top=-2.19-j*1.59;
    const limits=height=>{
      const f=T.MathUtils.clamp((-1.72-height)/8.28,0,1);
      return offsets([[T.MathUtils.lerp(75.10,75.15,f)+.30,height],
        [T.MathUtils.lerp(82.40,80.10,f)-.30,height]]);
    };
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(
      [[r(.32),limits(top)],[r(1.30),limits(top-.45)],[r(.80),limits(top-.90)]]
        .flatMap(([x,row])=>row.flatMap(([u,v])=>[x,v,u])),3));
    geometry.setIndex([0,2,3,0,3,1,2,4,5,2,5,3]);
    geometry.computeVertexNormals();
    put(g,geometry,m.light).name='Raked shoulder vent blade';
  }
}

// Close the inner edge of each vent bed against its own tapered shoulder.
// The return is concealed just inside the inner edge and uses the same
// recess material. A small overlap joins the thin bed to its return.
function seatShoulderVents(root,m){
  root.updateMatrixWorld(true);
  const ray=new T.Raycaster(),inward=new T.Vector3(-1,0,0),outward=inward.clone().negate();
  const beds=root.children.filter(o=>o.name==='Outer shoulder vent');
  const shoulders=root.children.filter(o=>o.name==='Tapered port shoulder');
  if(beds.length!==2||shoulders.length!==2)throw Error('Missing outer shoulder vent seats');
  function innerEdge(mesh){
    const p=mesh.geometry.attributes.position;
    const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
      .sort((a,b)=>Math.abs(a.z)-Math.abs(b.z));
    const inner=points.slice(0,2).sort((a,b)=>a.y-b.y),outer=points.slice(2).sort((a,b)=>a.y-b.y);
    return inner.map((v,i)=>v.lerp(outer[i],.01).addScaledVector(outward,.01));
  }
  for(const bed of beds){
    const [a,b]=innerEdge(bed),side=Math.sign(a.z);
    const carrier=shoulders.find(o=>Math.sign(o.geometry.attributes.position.getZ(0))===side);
    if(!carrier)throw Error('Missing tapered shoulder for outer vent');
    const back=[a,b].map(p=>{
      ray.set(p.clone().add(outward),inward);
      const [hit]=ray.intersectObject(carrier,false);
      if(!hit)throw Error('Outer shoulder vent misses its own carrier');
      return hit.point.clone().addScaledVector(inward,.12);
    });
    const normal=back[0].clone().sub(a).cross(back[1].clone().sub(a));
    const faces=normal.z*(-side)>0?[0,2,3,0,3,1]:[0,3,2,0,1,3];
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([a,b,...back].flatMap(p=>p.toArray()),3));
    geo.setIndex(faces);geo.computeVertexNormals();
    put(root,geo,m.seam).name='Outer shoulder vent return';
  }
}

// The browser carries the broad keyed link over the original tie rod.
// Keep the existing bolt and rod and seat the visible plate into its socket.
function compactShieldLinks(root,m,faceRadius,verticalOffset){
  const normal=new T.Vector3(.66,0,-.751).normalize();
  const horizontal=new T.Vector3(-normal.z,0,normal.x);
  const down=horizontal.multiplyScalar((56.12-59.8)/horizontal.z).add(new T.Vector3(0,-7.58,0)).normalize();
  const across=down.clone().cross(normal).normalize();
  const radius=675.68+1.22*(59.8-51)+2.94;
  const pivot=new T.Vector3(Math.sqrt(radius*radius-59.8**2),-7.79,59.8);
  const stations=[[1.99,.84,.66],[2.49,1.39,1.02],[6.42,1.14,.84],[7.35,.76,.60]];
  for(const side of [-1,1]){
    const point=(d,w,h)=>{
      const p=pivot.clone().addScaledVector(down,d).addScaledVector(across,w).addScaledVector(normal,h);
      if(side<0){p.y=2.8-p.y;p.z=-p.z;}
      return [p.x-faceRadius,p.y-verticalOffset,p.z];
    };
    const positions=stations.flatMap(([d,w,h])=>[-w,w].flatMap(u=>point(d,u,h)));
    positions.push(...point(1.99,-.75,-.18),...point(1.99,.75,-.18),
      ...point(2.49,-1.24,-.18),...point(2.49,1.24,-.18));
    const indices=[0,2,1,1,2,3,2,4,3,3,4,5,4,6,5,5,6,7,
      0,8,10,0,10,2,1,3,11,1,11,9,0,1,9,0,9,8];
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    put(root,geometry,m.hull).name='Compact keyed shield link';
  }
}

// Compact folds use four of the measured height stations. The inner edge
// penetrates each original half shield, the outer edge follows the matching
// actuator or relay contour. The detailed curved returns remain in Blender.
function compactCheekReturns(root,m,faceRadius,verticalOffset){
  const rows=[[.47,58.62,56.42,3.66],[-2.62,58.59,56.42,4.02],
    [-4.74,56.73,56.28,3.87],[-12.58,55.08,54.94,2.89]];
  for(const side of [-1,1])for(const actuator of [false,true]){
    const upper=actuator?side<0:side>0;
    const positions=rows.flatMap(([h,actuatorEdge,relayEdge,depth])=>{
      const edge=actuator?actuatorEdge:relayEdge;
      const y=(upper?2.8-h:h)-verticalOffset;
      return [[53.80,1.18],[54.32,2.20],[edge-.20,depth]].flatMap(([u,d])=>{
        const radius=faceRadius+shoulderRise(u)+d;
        return [Math.sqrt(radius*radius-u*u)-faceRadius,y,side*u];
      });
    });
    const indices=[];
    for(let j=1;j<rows.length;j++)for(let i=0;i<2;i++){
      const a=(j-1)*3+i,b=j*3+i;
      indices.push(a,b,b+1,a,b+1,a+1);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    put(root,geometry,m.dark).name='Compact inner cheek return';
  }
}

export function collarMount(dock,m,angle,faceRadius,verticalOffset,ringSections,{fitHinge=true,previewHinge=false}={}){
  const root=group('Primary port shoulder and stops');
  const r=offset=>faceRadius+offset;
  const radial=new T.Vector3(Math.cos(angle),0,Math.sin(angle));
  const tangent=new T.Vector3(-radial.z,0,radial.x),inward=radial.clone().negate();
  const probe=new T.Raycaster();
  const seatRadius=(u,v)=>{
    const start=radial.clone().multiplyScalar(750).addScaledVector(tangent,u);
    start.y=verticalOffset+v;
    probe.set(start,inward);
    const hit=probe.intersectObjects(ringSections)[0];
    if(!hit)throw Error('Port shoulder is missing its ring seat at '+[angle,u,v]);
    return Math.hypot(hit.point.x,hit.point.z);
  };
  for(const sign of [-1,1]){
    shoulder(root,m,r,sign,seatRadius,previewHinge);
    const y=sign*9.68;
    const seat=[[-3.16,10.2],[-1.85,8.45],[1.85,8.45],[3.16,10.2],[1.91,10.84],[-1.91,10.84]];
    extrude(root,m.dark,'Transfer stop saddle',seat.map(([u,v])=>[u,sign*v]),r(.38),r(2.29));
    for(const u of [-1,1]){
      pin(root,m.hull,'Transfer stop arm',[r(2.04),y,u*2.4],[r(5.23),y,u*.68],.55,8);
    }
    disc(root,m.dark,'Transfer stop piston',r(3.85),y,0,1.01,3.24,12,false);
    disc(root,m.bronze,'Transfer neck stop',r(5.62-.39),y,0,1.23,.78,12);
  }
  wrap(root,faceRadius,(x,y,u)=>x+shoulderRise(u));
  if(previewHinge)seatCompactFairingLids(root);
  seatShoulderVents(root,m);
  if(fitHinge)addShoulderHinge(root,m,previewHinge);
  if(previewHinge){
    compactShieldLinks(root,m,faceRadius,verticalOffset);
    compactCheekReturns(root,m,faceRadius,verticalOffset);
  }
  root.position.set(faceRadius*Math.cos(angle),verticalOffset,faceRadius*Math.sin(angle));
  root.quaternion.setFromAxisAngle(Y,-angle);
  dock.add(root);
  return root;
}
