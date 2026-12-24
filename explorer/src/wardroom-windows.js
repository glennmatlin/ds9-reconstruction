import * as T from 'three';
import {group,put} from './parts.js';
import {bayCenters as centers,bayEdges as cuts,bayFront,frontHalf} from './five-bay.js';
import {frame} from './transport.js';

const count=48, pitch=2*Math.PI/count;
const deck=26.70,cy=1.75,inner=1.20,outer=1.25,ceiling=3.78;

export const wardroomApertures=centers.map(cx=>({
  angle:frame.angle,deck,cx,cy,rx:outer,ry:outer,count,depth:[28.3,32],
}));

// Match the vertex meridians of the 120-facet shoulder rather than an
// analytic cylinder. The panes sit behind its radius 142.95 outer edge.
const hullRadius=142.95,step=Math.PI/60;
const folds=[-hullRadius*Math.sin(step),0,hullRadius*Math.sin(step)];
const glassInset=.043;
function shoulder(x){
  const a=Math.floor(Math.asin(x/hullRadius)/step)*step,b=a+step;
  const f=(x/hullRadius-Math.sin(a))/(Math.sin(b)-Math.sin(a));
  return hullRadius*T.MathUtils.lerp(Math.cos(a),Math.cos(b),f)-frame.radius;
}

function circle(cx,radius){
  return Array.from({length:count},(_,i)=>new T.Vector2(
    cx+radius*Math.cos(i*pitch),cy+radius*Math.sin(i*pitch)));
}

function beveled(left,right,bottom,top,inset){
  return new T.Shape([
    [left+inset,bottom],[right-inset,bottom],[right,bottom+inset],[right,top-inset],
    [right-inset,top],[left+inset,top],[left,top-inset],[left,bottom+inset],
  ].map(p=>new T.Vector2(...p)));
}

function surface(vertices,indices){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function insert(g,m,name,geometry){
  const item=put(g,geometry,m);
  item.name=name;
  return item;
}

function skinned(geometry,depth=0){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+bayFront(p.getX(i))+depth);
  geometry.computeVertexNormals();
  return geometry;
}

function band(g,m,name,a,b,y,h,depth,d){
  const stations=[a,...cuts.filter(x=>x>a&&x<b),b],p=[],f=[];
  for(const x of stations){
    const z=bayFront(x)+depth;
    p.push(x,y-h/2,z-d/2,x,y-h/2,z+d/2,x,y+h/2,z+d/2,x,y+h/2,z-d/2);
  }
  for(let j=1;j<stations.length;j++)for(let i=0;i<4;i++){
    const a=(j-1)*4+i,b=(j-1)*4+(i+1)%4;
    f.push(a,b,b+4,a,b+4,a+4);
  }
  const n=p.length/3-4;
  f.push(0,2,1,0,3,2,n,n+1,n+2,n,n+2,n+3);
  return insert(g,m,name,surface(p,f));
}

// Split each rim ring anywhere a shoulder-facing profile crosses a facet.
// Interpolate the original 48-sided polygon so the outline remains exact.
function sectionSteps(cx,radii){
  const steps=Array.from({length:count},(_,i)=>i);
  for(const r of new Set(radii)){
    const ring=circle(cx,r);
    for(let i=0;i<count;i++){
      const a=ring[i].x,b=ring[(i+1)%count].x;
      for(const x of folds){
        if(x>Math.min(a,b)&&x<Math.max(a,b))steps.push(i+(x-a)/(b-a));
      }
    }
  }
  return [...new Set(steps)];
}

function ring(g,m,name,cx,profile,steps){
  const vertices=[],indices=[];
  for(const [radius,depth] of profile){
    const rp=circle(cx,radius);
    for(const t of steps){
      const i=Math.floor(t),p=rp[i].clone().lerp(rp[(i+1)%count],t-i);
      vertices.push(p.x,p.y,depth(p.x));
    }
  }
  // Retain the original 48 inner-lip vertices first for the drawing.
  const n=steps.length,order=steps.map((_,i)=>i).sort((a,b)=>steps[a]-steps[b]);
  for(let row=1;row<profile.length;row++)for(let i=0;i<n;i++){
    const a=(row-1)*n+order[i],b=(row-1)*n+order[(i+1)%n];
    indices.push(a,b,a+n,b,b+n,a+n);
  }
  return insert(g,m,name,surface(vertices,indices));
}

const at=offset=>x=>bayFront(x)+offset;
const hull=offset=>x=>shoulder(x)+offset;
const transition=f=>x=>T.MathUtils.lerp(bayFront(x),shoulder(x)-glassInset,f);
const seat=hull(-glassInset);

function brace(g,m,name,a,b,depth,width,thickness){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const geometry=new T.BoxGeometry(Math.hypot(dx,dy),width,thickness);
  geometry.rotateZ(Math.atan2(dy,dx)).translate((a[0]+b[0])/2,(a[1]+b[1])/2,0);
  insert(g,m,name,skinned(geometry,depth));
}

function viewport(g,m,cx){
  const panel=beveled(cx-1.52,cx+1.52,.22,3.41,.135);
  panel.holes.push(new T.Path(circle(cx,1.35).reverse()));
  insert(g,m.wall,'Chamfered window bay panel',skinned(new T.ShapeGeometry(panel),-.048));

  const steps=sectionSteps(cx,[1.221,1.236,1.239,outer]);
  const rim=(mat,name,profile)=>ring(g,mat,name,cx,profile,steps);
  rim(m.bronze,'Inset bronze window surround',[[1.35,at(-.04)],[1.415,at(-.074)],[1.46,at(-.049)]]);
  rim(m.metal,'Continuous pressure viewport throat',[
    [inner,at(0)],[1.221,transition(.27)],[1.236,transition(.78)],[1.239,hull(-.078)],
  ]);
  rim(m.bronze,'Concentric interior viewport frame',[
    [inner,at(0)],[1.221,at(-.076)],[1.268,at(-.167)],[1.341,at(-.167)],[1.418,at(-.047)],
  ]);
  rim(m.trim,'Machined lip around the window',[[1.214,at(-.085)],[1.243,at(-.158)],[1.28,at(-.177)]]);
  rim(m.luminous,'Illuminated viewport edge',[[1.254,at(-.174)],[1.28,at(-.19)],[1.303,at(-.172)]]);
  rim(m.charcoal,'Pressure-seal recess at the outer rim',[[1.239,hull(-.078)],[outer,seat]]);
  rim(m.metal,'Exterior viewport lip',[[outer,seat],[outer,hull(0)]]);

  for(const sx of [-1,1])for(const sy of [-1,1]){
    const a=[cx+sx*1.405,cy+sy*1.374],b=[cx+sx*.962,cy+sy*.974];
    brace(g,m.bronze,'Diagonal jamb rib',a,b,-.101,.132,.072);
    brace(g,m.trim,'Diagonal jamb rib top',a,b,-.146,.043,.041);
  }
}

function lamp(g,m,name,x,half,bottom,top,corner,depth){
  // Each half of a seam-mounted lamp lies on its own wall facet.
  for(const s of [-1,1]){
    const outline=[
      [x,bottom],[x+s*(half-corner),bottom],[x+s*half,bottom+corner],
      [x+s*half,top-corner],[x+s*(half-corner),top],[x,top],
    ].map(p=>new T.Vector2(...p));
    const geometry=new T.ShapeGeometry(new T.Shape(outline));
    insert(g,m,name,skinned(geometry,depth));
  }
}

export function wardroomWindows(g,m){
  const wall=group('Wardroom window wall');
  g.add(wall);
  for(const [i,cx] of centers.entries()){
    const face=new T.Shape([[cuts[i],0],[cuts[i+1],0],[cuts[i+1],ceiling],[cuts[i],ceiling]]
      .map(p=>new T.Vector2(...p)));
    face.holes.push(new T.Path(circle(cx,inner).reverse()));
    const backing=new T.ExtrudeGeometry(face,{depth:.184,bevelEnabled:false});
    insert(wall,m.charcoal,'Five-port structural bulkhead',skinned(backing));
    viewport(wall,m,cx);
  }

  const beam=(mat,name,y,h,depth,d)=>band(wall,mat,name,-frontHalf,frontHalf,y,h,depth,d);
  beam(m.rust,'Lower bulkhead beam',.185,.36,-.015,.24);
  beam(m.bronze,'Sill band',.357,.085,-.069,.265);
  beam(m.charcoal,'Upper bulkhead beam',3.624,.31,-.027,.374);
  beam(m.trim,'Lintel trim',3.491,.043,-.172,.056);
  for(const [i,knot] of cuts.entries()){
    const end=i===0||i===cuts.length-1,x=end?Math.sign(knot)*(frontHalf-.105):knot;
    const post=(mat,name,w,y,h,d,t)=>band(wall,mat,name,x-w/2,x+w/2,y,h,d,t);
    post(m.charcoal,'Viewport support post',end?.21:.29,1.86,3.52,-.024,.274);
    post(m.metal,'Inlaid support post face',end?.09:.148,1.88,3.21,-.142,.094);
    if(end)continue;
    lamp(wall,m.bronze,'Wall lamp bezel',x,.116,2.458,3.232,.071,-.199);
    lamp(wall,m.luminous,'Wall lamp diffuser',x,.073,2.535,3.15,.050,-.212);
  }
  return wall;
}

function slice(points,x,sign){
  const out=[];
  for(const [i,a] of points.entries()){
    const b=points[(i+1)%points.length];
    const va=(a.x-x)*sign,vb=(b.x-x)*sign;
    if(va>=0)out.push(a);
    if(va*vb<0)out.push(a.clone().lerp(b,va/(va-vb)));
  }
  return out;
}

export function wardroomGlazing(){
  const vertices=[],indices=[];
  const limits=[-Infinity,...folds,Infinity];
  for(const cx of centers)for(let i=1;i<limits.length;i++){
    const pane=slice(slice(circle(cx,outer),limits[i-1],1),limits[i],-1);
    if(pane.length<3)continue;
    const first=vertices.length/3;
    for(const p of pane)vertices.push(p.x,p.y,seat(p.x));
    for(let j=2;j<pane.length;j++)indices.push(first,first+j-1,first+j);
  }
  const geometry=surface(vertices,indices);
  geometry.translate(0,deck,frame.radius);
  geometry.rotateY(frame.angle);
  geometry.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({
    name:'Wardroom pressure glazing',color:0x98b9cb,roughness:.19,
    transparent:true,opacity:.105,side:T.DoubleSide,depthWrite:false,
  });
  const glass=new T.Mesh(geometry,material);
  glass.name='Wardroom windows';
  return glass;
}
