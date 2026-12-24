import * as T from 'three';

// Blade coordinates run outwards along X. The two lock wheels in lock.js
// and the passenger floor in pylon-layout.js put the centre at Y=469.50.
// The paired inserts and the coupling come from miniature photo 10.
// Their spacing and the depth of the recess are fitted to the outline.
const castingPlan = Object.freeze({
  height: 469.5, insertHeight: 474.75, spacing: 22.4, radius: 4.05,
  insertFace: 268.85, lip: 289.1, seal: 293.42, socket: 296,
});

// Reserve a flat landing for the lock instead of wrapping it over the
// blade's pointed centre. Keep the original crest and all outboard points.
export function mountingFace(x, height) {
  if (height < 463 || height >= 484.63) return x;
  const bevel = T.MathUtils.smoothstep(height, 478, 484.63);
  return Math.max(x, castingPlan.socket - 3 * bevel);
}

const insert=Object.freeze({
  width:5.36,height:5.30,stepWidth:2.52,stepHeight:2.44,
  inset:.86,step:.54,centreRise:.025,recess:.21,centreRadius:.18
});

export const castingScale=0.63;
const centreHeight=470.97;

// Register the insert tooling to the blade. The lip, rear plate, pressure
// door and axis stay put. Only the forward ends of the arms drop towards
// the coupling. Keep the full 4.32 m depth behind the lip.
export function installedPoint(x,y,z){
  const {height,lip,insertHeight}=castingPlan;
  const slope=centreHeight-height-(insertHeight-height)*castingScale;
  const step=1-T.MathUtils.smoothstep(x,270.1,291.7);
  return [
    x<lip?lip+(x-lip)*castingScale:x,
    height+(y-height)*castingScale+slope*step,
    z*castingScale,
  ];
}

export const coupling=Object.freeze({
  ...castingPlan,
  insertFace:installedPoint(castingPlan.insertFace,0,0)[0],
  spacing:castingPlan.spacing*castingScale,
  insertHeight:centreHeight,
  radius:castingPlan.radius*castingScale,
});
export const pad=Object.freeze(Object.fromEntries(
  Object.entries(insert).map(([k,v])=>[k,v*castingScale]),
));

function plate(parent,name,material,vertices){
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  shape.computeVertexNormals();
  const part=new T.Mesh(shape,material);
  part.name=name;
  parent.add(part);
}

function joinRings(vertices,a,b){
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    vertices.push(...a[i],...a[j],...b[j],...a[i],...b[j],...b[i]);
  }
}

// The small square sits towards the collar on both pads in miniature view 10.
// Its centre is a shallow hole with a solid back, visible at grazing angles.
function contact(parent,m,sign){
  const {insertFace:x,insertHeight:y,spacing}=castingPlan;
  const z=sign*spacing/2,s=z-sign*insert.inset,t=y+insert.centreRise;
  const face=(r,h,w,b,dy=y,dz=z,cut=b)=>{
    const left=sign<0?cut:b,right=sign>0?cut:b;
    return [
      [-h,-w+left],[-h+left,-w],[h-b,-w],[h,-w+b],[h,w-b],[h-b,w],[-h+right,w],[-h,w-right]
    ].map(([v,u])=>[r,dy+v,dz+u]);
  };
  const pilot=(r,radius)=>Array.from({length:8},(_,i)=>{
    const a=(i+.5)*Math.PI/4;
    return [r,t-radius*Math.cos(a),s-radius*Math.sin(a)];
  });
  const w=insert.width/2,h=insert.height/2,a=insert.stepHeight/2,b=insert.stepWidth/2;
  const top=x-insert.step;
  const rings=[face(x+.56,h+.11,w+.11,.45,y,z,1.57),face(x,h,w,.37,y,z,1.5),
    face(x,a+.10,b+.10,.15,t,s),face(top+.07,a+.04,b+.04,.12,t,s),
    face(top,a,b,.12,t,s),pilot(top,insert.centreRadius)];
  const vertices=[],cavity=[];
  for(let i=1;i<rings.length;i++)joinRings(vertices,rings[i],rings[i-1]);
  const back=pilot(top+insert.recess,insert.centreRadius*.84);
  joinRings(cavity,back,rings.at(-1));
  for(let i=1;i<7;i++)cavity.push(...back[0],...back[i+1],...back[i]);
  plate(parent,'Square docking insert',m.insert,vertices);
  plate(parent,'Insert centre',m.seam,cavity);
}

const block=[
  [270.10,castingPlan.insertHeight,2.93,3.02,.93],
  [278.20,473.50,5.41,4.88,1.67],
  [291.70,471.88,7.41,6.04,2.02],
  [301.34,471.66,8.36,6.65,2.25],
];

const cheekDepth=.87;
function outside(x){
  const j=x<=block[1][0]?0:x<=block[2][0]?1:2;
  const [x0,,,w0]=block[j],[x1,,,w1]=block[j+1];
  return castingPlan.spacing/2+T.MathUtils.lerp(w0,w1,(x-x0)/(x1-x0));
}

function recess(parent,m,sign){
  const plane=([x,y],inset=0)=>[x,y,sign*(outside(x)-inset)];
  const fill=(triangles,loop,depth=0)=>{
    const pts=loop.map(([x,y])=>new T.Vector2(x,y));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[])){
      triangles.push(...plane(loop[a],depth),...plane(loop[sign>0?b:c],depth),...plane(loop[sign>0?c:b],depth));
    }
  };
  const [a,b,c]=block.slice(1).map(([x,y,h,,corner])=>[[x,y-h+corner],[x,y+h-corner]]);
  // The plate changes slope at the middle casting. Split the return on that
  // same line so both halves share positions all the way down to the bed.
  const edge=(inset)=>{
    const x0=284.12+inset*2,x1=295.50-inset,x2=290.42+inset;
    const left=468.9+inset,right=467.6+inset,top=476.46-inset,split=b[0][0];
    return [[x0,left],[split,T.MathUtils.lerp(left,right,(split-x0)/(x1-x0))],
      [x1,right],[x1,top],[split,top],[x2,top]];
  };
  const outer=edge(0),inner=edge(.31);
  const [p,q,r,s,t,u]=outer,skin=[],well=[],walls=[];
  fill(skin,[a[0],b[0],q,p,u,t,b[1],a[1]]);
  fill(skin,[b[0],c[0],c[1],b[1],t,s,r,q]);
  fill(well,[inner[0],inner[1],inner[4],inner[5]],cheekDepth);
  fill(well,inner.slice(1,5),cheekDepth);
  const hood=outer.map(p=>plane(p)),sill=inner.map(p=>plane(p,cheekDepth));
  joinRings(walls,sign>0?hood:sill,sign>0?sill:hood);
  plate(parent,'Cheek around socket',m.hull,skin);
  plate(parent,'Recess returns',m.dark,walls);
  plate(parent,'Side recess',m.seam,well);
}

// Each section is [radius from core, height, half-height, half-width, chamfer].
// The two blocks narrow towards their contact pads. Separate faces keep a
// crease between the flats and the four sloping corners.
function casting(parent, name, material, lateral, sections, openSide=0) {
  const vertices = [];
  let last;
  for (const [x, y, h, w, b] of sections) {
    const loop = [
      [-h,-w+b],[-h+b,-w],[h-b,-w],[h,-w+b],
      [h,w-b],[h-b,w],[-h+b,w],[-h,w-b],
    ].map(([u,v]) => [x,y+u,lateral+v]);
    if (last) {
      for (let i=0; i<8; i++) {
        if(openSide&&x>=block[2][0]&&i===(openSide>0?5:1))continue;
        const j=(i+1)%8;
        vertices.push(...last[i], ...last[j], ...loop[j], ...last[i], ...loop[j], ...loop[i]);
      }
    } else {
      for (let i=1; i<7; i++) vertices.push(...loop[0], ...loop[i+1], ...loop[i]);
    }
    last=loop;
  }
  for (let i=1; i<7; i++) vertices.push(...last[0], ...last[i], ...last[i+1]);
  plate(parent,name,material,vertices);
}

function turned(parent,name,material,profile) {
  const points=profile.map(([x,r])=>new T.Vector2(r,x));
  // The narrow lip stays round in the closest shot. The recessed tube
  // uses every second meridian and overlaps the back of the flange.
  const segments=name==='Circular docking collar'?32:16;
  const body = new T.LatheGeometry(points,segments).rotateZ(-Math.PI/2);
  const part = new T.Mesh(body,material);
  part.name=name;
  part.position.y=castingPlan.height;
  parent.add(part);
}

// Photo 10 shows a joint across each nose and a braced plate on its
// outer face. The relief and the short transverse ribs are fitted.
function cheek(parent,m,sign) {
  recess(parent,m,sign);
  const panel=(name,material,points,h)=>{
    const vertices=[],triangles=[];
    const n=points.length;
    for(const lift of [-.042,h])for(const [x,y] of points){
      vertices.push(x,y,sign*(outside(x)+lift));
    }
    function add(a,b,c){
      if(sign>0)triangles.push(a,b,c);
      else triangles.push(a,c,b);
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      add(i,j,i+n);add(i+n,j,j+n);
      if(i>0&&j) add(n,i+n,j+n);
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    shape.setIndex(triangles);
    const sharp=shape.toNonIndexed();
    sharp.computeVertexNormals();
    const mesh=new T.Mesh(sharp,material);
    mesh.name=name;
    parent.add(mesh);
  };
  panel('End block joint',m.dark,[[270.16,474.51],[278.2,474.48],[282,474.4],
    [282,474.57],[278.2,474.65],[270.16,474.68]],.044);
  panel('Cheek plate seating',m.seam,[[280,470],[282.76,469.17],[289.02,476.50],
    [288.8,477.1],[281.64,477.1]],.11);
  panel('Triangular cheek gusset',m.hull,[[280.54,470.53],[282.56,469.75],
    [288.13,476.51],[282,476.63]],.41);
  for(const [x,y] of [[286,469.64],[288.36,472.37],[290.7,475.1]]){
    const tail=295.42;
    const band=(u,r,v)=>{
      const low=y-.25*(u-x)/(tail-x),high=y+.49-.23*(v-x-.49)/(tail-x-.49);
      return [[u,low,.09],[v,high,.09],[v,high,r],[u,low,r]].map(([a,b,c])=>[a,b,sign*(outside(a)+c)]);
    };
    const depth=-cheekDepth-.025,mid=block[2][0],vertices=[];
    const left=band(x,depth,x+.49),fold=band(mid,depth,mid),right=band(tail,depth,tail);
    const [first,last]=sign>0?[left,right]:[right,left];
    joinRings(vertices,fold,first);
    joinRings(vertices,last,fold);
    for(const [a,b,c,d] of [first,[...last].reverse()])vertices.push(...a,...b,...c,...a,...c,...d);
    plate(parent,'Transverse end rib',m.light,vertices);
  }
}

export function dockingEndcap(parent, m) {
  const pocket = new T.Group();
  pocket.name='Recessed docking socket';
  parent.add(pocket);
  const {height, insertHeight:h, spacing, radius, lip, seal} = castingPlan;
  // The downstream passenger door remains closed inside the hull at R303.
  casting(pocket, 'Socket backplate', m.dark, 0, [
    [294.35,height+1.95,7.14,13.25,1.55],
    [295.18,height+1.95,7.73,14.25,2.08],
    [301.35,height+1.95,7.73,14.25,2.08],
  ]);
  turned(pocket,'Recessed coupling flange',m.seam,[
    [294.75,3.27],[291.35,3.27],[290.14,4.39],[290.73,4.82],[295.35,5.06],
  ]);
  turned(pocket,'Circular docking collar',m.gold,[
    [290.75,3.30],[lip+.17,3.30],[lip,3.49],[lip,3.87],[lip+.18,radius],[290.9,radius],
  ]);
  turned(pocket,'Closed coupling throat',m.seam,[
    [seal,0],[seal,3.07],[292.92,3.35],[290.42,3.35],
  ]);
  for(const sign of [-1,1]){
    const offset=sign*spacing/2;
    cheek(pocket,m,sign);
    casting(pocket,'Tapered docking block',m.hull,offset,block,sign);
    casting(pocket,'End block rim',m.dark,offset,[
      [269.37,h,2.84,2.90,.53],
      [270.25,h,2.92,3.02,.93],
    ]);
    contact(pocket,m,sign);
  }
  pocket.traverse(o=>{
    if(!o.isMesh)return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const [x,y,z]=installedPoint(p.getX(i),p.getY(i)+o.position.y,p.getZ(i));
      p.setXYZ(i,x,y-o.position.y,z);
    }
    o.geometry.computeVertexNormals();
  });
}
