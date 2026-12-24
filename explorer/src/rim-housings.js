import * as T from 'three';
import {group,put,rad} from './parts.js';
import {primary} from './primary-plan.js';

// Miniature views 5 and 7 show five housings on an uninterrupted span
// and four beside a primary shoulder. The four panels share a flat face.
// The diagonal cheeks widen the casting before it enters the curved belt.
// A flat chord of 50 to 53 m has a mean radial rise of 0.14 to 0.16 m.
// Keep its average near the previous fitted R724.03 m belt.
const face=723.86,centre=.80;
export function rimLayout(index,a,b){
  const first=index%4===0,last=index%4===3;
  const start=first?(30*index+7.32)*rad:a;
  const end=last?(30*(index+1)-7.32)*rad:b;
  const count=first||last?4:5;
  const pitch=(end-start)/count;
  const width=2*face*Math.tan(pitch/2);
  return Array.from({length:count},(_,i)=>({
    angle:start+pitch*(i+.5),pitch,faceWidth:width*.830,rootWidth:width*.964,
  }));
}

function skin(parent){
  const layers=new Map();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function quad(mat,direction,p,q,r,s){
    if(!layers.has(mat))layers.set(mat,{vertices:[],indices:[]});
    const {vertices,indices}=layers.get(mat),i=vertices.length/3;
    vertices.push(...p,...q,...r,...s);
    a.fromArray(p);
    b.fromArray(q).sub(a).cross(c.fromArray(r).sub(a));
    if(b.getComponent(Math.abs(direction)-1)*direction>0)indices.push(i,i+1,i+2,i,i+2,i+3);
    else indices.push(i,i+2,i+1,i,i+3,i+2);
  }
  function finish(){
    for(const [mat,{vertices,indices}]of layers){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      put(parent,geo,mat).name='Grille casting / '+mat.name;
    }
  }
  return {quad,finish};
}

function grille(q,m,w,preview=false){
  const rear=-.91,h=1.89,lip=2.38;
  const front=(mat,x,y0,y1,l,r)=>q(mat,1,[x,y0,l],[x,y1,l],[x,y1,r],[x,y0,r]);
  front(m.seam,rear,-h,h,-w,w);
  // Return all four edges of each light frame into the darker tray.
  for(const s of [-1,1]){
    front(m.hull,0,s*h,s*lip,-w,w);
    q(m.light,2*s,[0,s*lip,-w],[0,s*lip,w],[-.48,s*2.75,w+.16],[-.48,s*2.75,-w-.16]);
    q(m.dark,-2*s,[0,s*h,-w],[0,s*h,w],[rear,s*h,w],[rear,s*h,-w]);
  }
  for(let j=0;j<=4;j++){
    const z=(j-2)*w/2,lo=Math.max(-w,z-.32),hi=Math.min(w,z+.32);
    front(m.light,0,-h,h,lo,hi);
    for(const u of [lo,hi]){
      if(Math.abs(u)===w)continue;
      q(m.hull,u===lo?-3:3,[0,-h,u],[0,h,u],[rear,h,u],[rear,-h,u]);
    }
  }
  // The browser shows the perforated screen in front of these recessed vanes.
  // Its shading retains the 10 by 4 pattern without the hidden vane triangles.
  if(preview)return;
  // Ten cells across each grille approximate the pitch in miniature view 5.
  // Both sets of thin vanes spring from the back of the recess.
  for(let panel=0;panel<4;panel++){
    for(let k=1;k<10;k++){
      const u=-w+(panel+k/10)*w/2;
      q(m.dark,1,[rear,-h,u-.158],[rear,h,u-.158],[-.36,h,u+.158],[-.36,-h,u+.158]);
    }
  }
  for(const y of [-.93,0,.93]){
    q(m.dark,1,[rear,y+.185,-w],[-.47,y-.105,-w],[-.47,y-.105,w],[rear,y+.185,w]);
  }
}

function previewScreens(parent,material,w){
  const points=[],uv=[],indices=[];
  for(let panel=0;panel<4;panel++){
    const lo=-w+panel*w/2+.32-.032,hi=-w+(panel+1)*w/2-.32+.032;
    const y=1.89+.032, ratio=((hi-lo)/10)/(2*y/4),base=points.length/3;
    points.push(-.07,-y,lo,-.07,y,lo,-.07,y,hi,-.07,-y,hi);
    // World-facing winding and one coordinate field per actual cassette.
    indices.push(base,base+1,base+2,base,base+2,base+3);
    uv.push(0,0,ratio,0,1,ratio,1,1,ratio,1,0,ratio);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('grillePanelUv',new T.Float32BufferAttribute(uv,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=put(parent,geometry,material);
  mesh.name='Grille perforated face';
}

const hoodRidges=[-23.33,-20.93,-19.73,-17.33,-16.13,-13.73];

function hoodDepth(x,d,kind){
  if(kind===-1||d<=4.65)return d;
  let inset=1.23-.018*Math.max(0,Math.abs(x)-12);
  if(kind===2)inset*=Math.min(1,Math.max(0,-x/12.5));
  return d-inset*(d-4.65)/(7.47-4.65);
}

function lid(q,m,s,w,v,mirrored,kind){
  const y=s*2.75,inner=-7.90,outer=-.48;
  const scale=w/25.14;
  const [l,r,a,b]=mirrored?[-9.08*scale,12.19*scale,-4.54,-1.99]:[-.495*w,.408*w,-5.77,-2.14];
  const [fl,fr,fa,fb]=mirrored?[-8.58*scale,11.84*scale,-4.24,-2.15]:[l+.42,r-.42,a+.38,b-.38];
  function patch(mat,x0,x1,z0,z1,height=y){
    q(mat,2*s,[x0,height,z0],[x0,height,z1],[x1,height,z1],[x1,height,z0]);
  }
  // The central well ends before the pair of studs; the shallower jog is in the roof relief.
  patch(m.hull,inner,a,-w,w);
  patch(m.hull,b,outer,-w,w);
  patch(m.hull,a,b,-w,l);
  patch(m.hull,a,b,r,w);
  const t=y-s*(mirrored?.266:.43);
  patch(m.dark,fa,fb,fl,fr,t);
  for(const [x,i,dir]of [[a,fa,1],[b,fb,-1]]){
    q(m.hull,dir,[x,y,l],[x,y,r],[i,t,fr],[i,t,fl]);
  }
  for(const [z,i,dir]of [[l,fl,3],[r,fr,-3]]){
    q(m.light,dir,[a,y,z],[b,y,z],[fb,t,i],[fa,t,i]);
  }
  for(const sign of [-1,1]){
    q(m.light,2*s,[outer,y,sign*w],[inner,y,sign*w],[inner,y,sign*v],[outer,y,sign*(w+.16)]);
  }
  if(mirrored){
    // Six existing cast slopes carry the registered nine-ridge relief field.
    function ridge(x,d,h){
      const swing=Math.max(0,Math.min(1,(x+24.6)/.64,(-12.57-x)/.64))*.41;
      const t=x+(4.1-d)/5.3*swing;
      return [-hoodDepth(t,d,kind),y+s*h,-t*scale];
    }
    for(const x of hoodRidges)
      q(m.dark,2*s,ridge(x-.48,6.76,0),ridge(x-.48,1.51,0),
        ridge(x-.18,1.51,.11),ridge(x-.18,6.76,.11));
  }else{
    // Retain the original unoptimized station generator for the full-detail model.
    for(let j=0;j<6;j++){
      const z=(-.931+.058*j)*w;
      q(m.dark,2*s,[-6.86,y,z],[-1.13,y,z+.60],[-1.13,y+s*.16,z+.25],[-6.86,y+s*.16,z-.35]);
    }
  }
}

export function rimHousings(shell,m,index,a,b,previewGrilles=false,mirrorLids=false){
  for(const [i,layout] of rimLayout(index,a,b).entries()){
    const {angle,faceWidth,rootWidth}=layout;
    const pod=group('Rim housing '+(i+1));
    const upperHoodKind=index%4===0&&i===0?2:1;
    pod.userData={...layout,mirrorLids,upperHoodKind};
    pod.rotation.y=-angle;
    pod.position.set(face*Math.cos(angle),centre,face*Math.sin(angle));
    shell.add(pod);
    const w=faceWidth/2,v=rootWidth/2;
    const {quad,finish}=skin(pod);
    // The mid-belt cheek noses carry the diameter datum. Use the end of
    // the existing chord, with the grille depth and edge widths intact.
    const definesDiameter=i===2&&(index%4===1||index%4===2);
    function q(material,direction,...points){
      const adjusted=definesDiameter?points.map(([x,y,z])=>
        x===0&&Math.abs(z)===w&&Math.abs(y)===2.38
          ?[Math.sqrt(primary.rimRadius**2-z*z)-face,y,z]:[x,y,z]):points;
      quad(material,direction,...adjusted);
    }
    grille(q,m,w,previewGrilles);
    if(previewGrilles)previewScreens(pod,m.dark,w);
    for(const side of [-1,1]){
      lid(q,m,side,w,v,mirrorLids,side===1?upperHoodKind:-1);
      const z=side*w,end=side*v,t=side*(w+.16);
      q(m.light,3*side,[0,-2.38,z],[0,2.38,z],[-.48,2.75,t],[-.48,-2.75,t]);
      q(m.hull,3*side,[-.48,-2.75,t],[-.48,2.75,t],[-7.90,2.75,end],[-7.90,-2.75,end]);
      // The back enters the pressure shell even at the return to a primary port.
      const back=-15.72;
      q(m.dark,3*side,[-7.90,-2.75,end],[-7.90,2.75,end],[back,2.75,end],[back,-2.75,end]);
      const y=side*2.75;
      q(m.hull,2*side,[back,y,-v],[back,y,v],[-7.90,y,v],[-7.90,y,-v]);
    }
    finish();
  }
}
