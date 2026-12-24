import {BufferGeometry,Float32BufferAttribute,ShapeUtils,Vector2} from 'three';
import {box,group,put} from './parts.js';
import {frame,galleryHeight} from './transport.js';
import {count,cy,paneRadius,rx,ry} from './window-frames.js';

// The tour photo and episode show pointed lights between leaning jambs.
// Their rake is fitted from the modeled facade, independently of perspective.
export const galleryRake=.53;
export const gallerySlotOffsets=[-1.68,0,1.68];
const sill=6.29,centerY=5.29,top=7.16;
const front=(y)=>sill-galleryRake*(y-galleryHeight);
const scene=([x,y],depth=0)=>[x,y,front(y)+depth];
const samples=Array.from({length:count},(_,i)=>2*Math.PI*i/count);
const bounds=(a,b,y,h)=>[[a,y],[b,y],[b,h],[a,h]];

function ogive(cx,w,h){
  return samples.map(a=>{
    const y=Math.sin(a),v=Math.abs(y),width=(1-v)*(1+v+.75*v*v);
    return [cx+Math.sign(Math.cos(a))*w*width,centerY+h*y];
  });
}

function mesh(g,m,name,positions,faces){
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions.flat(),3));
  geo.setIndex(faces.flat());
  geo.computeVertexNormals();
  return put(g,geo,m).name=name;
}

function sheet(g,m,name,outline,openings=[],depth=0){
  const vector=([x,y])=>new Vector2(x,y);
  const tris=ShapeUtils.triangulateShape(outline.map(vector),openings.map(path=>path.map(vector)));
  const points=[...outline,...openings.flat()].map(p=>scene(p,depth));
  return mesh(g,m,name,points,tris);
}

function lining(g,m,name,near,far){
  const n=near.length,faces=[];
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    faces.push(i,j,n+j,i,n+j,n+i);
  }
  return mesh(g,m,name,[...near,...far],faces);
}

function mullion(g,m,cx,offset){
  const lower=3.56,upper=7.105,sign=Math.sign(offset);
  const lean=Math.abs(offset)>2?.085:.141;
  const at=y=>cx+offset-sign*lean*(y-lower)/(upper-lower);
  const strip=(y0,y1,w0,w1)=>[
    [at(y0)-w0/2,y0],[at(y0)+w0/2,y0],
    [at(y1)+w1/2,y1],[at(y1)-w1/2,y1],
  ];
  const outer=strip(lower,upper,.252,.231);
  const frontFace=strip(lower+.055,upper-.022,.219,.193);
  lining(g,m.charcoal,'Solid raked mullion flanks',outer.map(p=>scene(p,.038)),frontFace.map(p=>scene(p,-.106)));
  sheet(g,m.metal,'Diagonal mullion face',frontFace,[],-.106);
  const panel=strip(lower+.216,upper-.213,.162,.137);
  sheet(g,m.bronze,'Recessed mullion backing',panel,[],-.110);
  for(let j=0;j<6;j++){
    const y=lower+.322+j*.501,side=j%2===0?sign:-sign;
    const p=strip(y,y+.439,.127,.112);
    p[0][1]+=.036*side;p[1][1]-=.036*side;
    p[2][1]-=.036*side;p[3][1]+=.036*side;
    sheet(g,j%3===1?m.trim:m.cream,'Tall patterned cream mullion inserts',p,[],-.115);
    sheet(g,m.bronze,'Mullion joint',strip(y+.287,y+.312,.128,.116),[],-.119);
  }
}

function light(g,m,cx){
  const rim=ogive(cx,.720,1.71).map(p=>scene(p));
  const bevel=ogive(cx,.654,1.647).map(p=>scene(p,-.069));
  const nose=ogive(cx,.612,1.594).map(p=>scene(p,-.079));
  const throat=ogive(cx,.595,1.565).map(p=>scene(p,.148));
  lining(g,m.bronze,'Faceted ochre frame',rim,bevel);
  lining(g,m.brass,'Narrow brass aperture edge',bevel,nose);
  lining(g,m.charcoal,'Recessed inner bearing',nose,throat);
}

// All three slots open into one splayed enclosure. The almost rectangular
// front section clears the tall side openings and converges to the stock pane.
function window(g,m,cx){
  const bay=group('Three pointed gallery lights');
  g.add(bay);
  const near=samples.map(a=>{
    const x=Math.cos(a),y=Math.sin(a);
    const stretch=(x**6+y**6)**(-1/6);
    return scene([cx+2.439*x*stretch,centerY+1.722*y*stretch],.148);
  });
  const pane=samples.map(angle=>{
    const x=cx+rx*Math.cos(angle),y=cy+ry*Math.sin(angle);
    return [x,y,Math.sqrt(paneRadius(y)**2-x*x)-frame.radius];
  });
  lining(bay,m.metal,'Common reveal to the glazing edge',near,pane);
  for(const offset of gallerySlotOffsets)light(bay,m,cx+offset);
  for(const offset of [-2.422,-.906,.906,2.422])mullion(bay,m,cx,offset);
}

function fill(g,m,a,b){
  if(b-a<.55)return;
  const w=b-a,x=(a+b)/2;
  const lo=3.61,hi=6.97;
  const lean=.28*Math.min(w,4);
  const shape=[
    [x-w*.36,lo],[x+w*.24,lo],
    [x+w*.24+lean*.37,hi],[x-w*.36+lean,hi]
  ];
  sheet(g,m.rust,'Raked wall panel',shape,[],-.013);
  for(let i=0;i<15;i++){
    const y=lo+.174+i*.208,portion=(y-lo)/(hi-lo);
    const left=shape[0][0]+lean*portion+.055;
    const right=shape[1][0]+lean*.37*portion-.055;
    sheet(g,m.bronze,'Panel relief ribs',bounds(left,right,y,y+.063),[],-.048);
  }
}

export function galleryGlazing(root,m,centers,extent,splay=0){
  const g=group('Raked Promenade gallery windows');
  const openings=centers.flatMap(cx=>gallerySlotOffsets.map(offset=>ogive(cx+offset,.720,1.71)));
  const crown=extent-splay*galleryRake*(top-galleryHeight);
  // Triangulate the pierced rectangle separately. Joining the holes to
  // a tapered outer edge can leave a triangle covering all three openings.
  sheet(g,m.wall,'Continuous raked scenic wall',bounds(-crown,crown,galleryHeight,top),openings);
  if(splay)for(const s of [-1,1])sheet(g,m.wall,'Raked joint return',[
    [s*crown,galleryHeight],[s*extent,galleryHeight],[s*crown,top]
  ]);
  box(g,m.metal,0,galleryHeight+.042,5.654,extent*2,.108,1.278).name='Continuous lower sill';
  let start=-extent;
  for(const cx of centers){
    fill(g,m,start,cx-2.56);
    start=cx+2.56;
    window(g,m,cx);
  }
  fill(g,m,start,extent);
  root.add(g);
  return g;
}
