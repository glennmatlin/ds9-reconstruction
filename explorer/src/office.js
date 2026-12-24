import * as T from 'three';
import { box, put, slab } from './parts.js';
import {opsHalf,opsWall} from './ops-fit.js';
import {officeMouth,officeRear} from './office-viewport.js';

const floor = 1.32;
const roof = 5.45;
// Registered Stage 4 plan. The stepped center bay carries the unscaled
// pressure window, while the flanking wall facets follow the drawn crescent.
const entryZ=opsWall.at(-1)[1],entryHalf=opsHalf;
const halfSides=[
  ...opsWall.slice(8).toReversed(),[6.55,7.18],[5.96,7.87],
  [4.86,8.73],[3.76,9.36],[2.36,9.89],[2.06,officeRear],
];
const sides=[...halfSides.map(([x,z])=>[-x,z]),...halfSides.toReversed()];
const observationGlass = new T.MeshStandardMaterial({
  name:'Amber observation glazing',color:0xbb7628,roughness:.28,metalness:.12,
  emissive:0xf9a23b,emissiveIntensity:.14,transparent:true,opacity:.33,depthWrite:false,
  side:T.DoubleSide,
});
const upholstery = new T.MeshStandardMaterial({
  name:'Burgundy upholstery',color:0x433039,roughness:.87,metalness:0,
});
const sphere = new T.SphereGeometry(1,12,8);

function panel(g, material, points, z, depth=.017) {
  const shape = new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return put(g,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),material,0,0,z);
}

function frame(g,a,b) {
  const part=new T.Group();
  part.position.set((a[0]+b[0])/2,floor,(a[1]+b[1])/2);
  part.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  g.add(part);
  return part;
}

function strip(g,m,[x0,y0],[x1,y1],z,h=.023,d=.03){
  const o=box(g,m,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0),h,d);
  o.rotation.z=Math.atan2(y1-y0,x1-x0);
}

function rim(g,m,shape,z,h,d) {
  shape.forEach((p,i)=>strip(g,m,p,shape[(i+1)%shape.length],z,h,d));
}

// Window mullions follow the converging gold ribs visible behind Ops in
// Dramatis Personae. The depth of the wall and glazing are reconstruction choices.
function windowWall(g,m,width,view){
  const h=roof-floor;
  box(g,m.charcoal,0,.32,0,width,.64,.21);
  box(g,m.wall,0,(h+3.09)/2,0,width,h-3.09,.21);
  const w=width/2;
  const outline=[[-w+.11,.64],[w-.11,.64],[w-.11,2.84],[w-.40,3.1],[-w+.40,3.1],[-w+.11,2.84]];
  const center=[[-.24,.79],[.24,.79],[w-.34,2.82],[w-.52,3.04],[-w+.52,3.04],[-w+.34,2.82]];
  panel(g,observationGlass,center,-.014,.016).castShadow=false;
  panel(g,m.bronze,[outline[0],center[0],center.at(-1),outline.at(-1)],-.072,.145);
  panel(g,m.bronze,[center[1],outline[1],outline[2],center[2]],-.072,.145);
  for(const side of [-1,1]){
    box(g,m.metal,side*(w-.055),1.81,0,.108,2.39,.22);
    rim(g,m.brass,outline,side*.121,.067,.046);
    for(const k of [-.66,-.34,0,.34,.66]){
      strip(g,m.brass,[k*.23,.758],[k*(w-.36),2.98],side*.103,
        view ? .032 : .042,.030);
    }
    strip(g,m.amber,[-w+.29,.586],[w-.29,.586],side*.127,.023,.012);
    const step=.075;
    for(let j=0;j<12;j++){
      for(const sign of [-1,1]){
        const y=.76+j*.145;
        const x=sign*(w-.22);
        box(g,m.charcoal,x,y,side*.077,.025,.017,.019);
        if(j<5)box(g,m.charcoal,x-sign*step,y,side*.077,.025,.017,.019);
      }
    }
  }
}

function exteriorWall(g,m,span){
  const half=span/2,h=roof-floor;
  const outline=[[-half,0],[half,0],[half,h],[-half,h]];
  const vec=([x,y])=>new T.Vector2(x,y);
  const wall=new T.Shape(outline.map(vec));
  wall.holes.push(new T.Path(officeMouth.map(vec)));
  put(g,new T.ExtrudeGeometry(wall,{depth:.232,bevelEnabled:false}),m.wall,0,0,-.116);
  rim(g,m.charcoal,officeMouth,-.141,.092,.043);
  rim(g,m.bronze,officeMouth,-.174,.049,.027);
  box(g,m.bronze,0,.94,-.099,2.51,.113,.226);
  box(g,m.charcoal,0,.89,-.099,2.63,.047,.250);
  box(g,m.brass,0,.898,-.229,2.26,.016,.018);
  for(const s of [-1,1]){
    box(g,m.charcoal,s*1.493,1.94,-.123,.267,2.38,.053);
    box(g,m.bronze,s*1.498,1.94,-.158,.118,1.89,.046);
  }
}

function rearWall(g,m,width,segment){
  const w=width/2;
  box(g,m.wall,0,2.07,0,width,4.14,.21);
  for(const side of [-1,1]){
    box(g,m.charcoal,0,.29,side*.114,width,.055,.024);
    box(g,m.bronze,0,3.50,side*.11,width,.11,.037);
  }
  const inward=-1;
  const inset=[[-w+.22,.56],[w-.22,.56],[w-.19,2.52],[w-.46,3.17],[-w+.46,3.17],[-w+.19,2.52]];
  panel(g,m.charcoal,inset,-.151,.036);
  rim(g,m.metal,inset,inward*.160,.053,.04);
  const plates=[[-w+.34,.67],[w-.34,.67],[w-.31,2.49],[w-.54,3.01],[-w+.54,3.01],[-w+.31,2.49]];
  panel(g,m.bronze,plates,-.169,.015);
  if(segment===4||segment===6){
    const n=8;
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*(width-.92)/n;
      box(g,i%4===0?m.trim:m.charcoal,x,2.63,-.182,.026,.36,.023);
    }
    box(g,m.charcoal,0,2.89,-.193,width-.90,.078,.023);
    box(g,m.amber,0,2.86,-.207,width-1.08,.023,.018);
  }else{
    const cap=[[-w+.55,1.87],[w-.55,1.87],[w-.43,2.42],[w-.60,2.65],
      [-w+.60,2.65],[-w+.43,2.42]];
    panel(g,m.charcoal,cap,-.186,.014);
    rim(g,m.trim,cap,-.194,.034,.024);
    for(let i=0;i<7;i++)box(g,i%3===1?m.amber:m.trim,0,2.07+i*.045,-.200,
      (width-.95)*(.62+.21*(i%3)),.011,.018);
  }
}

function entrance(g,m) {
  const front=new T.Group();
  front.position.set(0,floor,entryZ);
  g.add(front);
  const outline=[[-entryHalf,0],[entryHalf,0],[entryHalf,2.39],[.47,2.65],[-.47,2.65],[-entryHalf,2.39]];
  for(const side of [-1,1]){
    const inner=x=>x*side;
    panel(front,m.charcoal,[
      [inner(entryHalf),0],[inner(.84),0],[inner(.84),2.53],[inner(.47),2.74],
      [inner(.38),2.57],[inner(entryHalf),2.34],
    ],-.148,.295);
    strip(front,m.bronze,[inner(.744),.10],[inner(.744),2.37],-.16,.085,.048);
    strip(front,m.amber,[inner(.754),.37],[inner(.754),2.26],-.190,.016,.018);
    box(front,m.teal,inner(.781),1.15,-.196,.036,.121,.025);
  }
  box(front,m.charcoal,0,3.45,0,1.39,roof-floor-2.77,.24);
  panel(front,m.rust,[[-.69,2.48],[-.43,2.92],[0,2.80],[.43,2.92],[.69,2.48],
    [.69,3.25],[-.69,3.25]],-.166,.332);
  for(let i=2;i<5;i++)strip(front,m.metal,outline[i],outline[i+1],-.193,.071,.035);
  box(front,m.brass,0,.014,.010,1.32,.028,.225);
  box(front,m.amber,0,2.693,-.182,.53,.026,.033);
}

function chair(g,m,x,z,turn,high){
  const seat=new T.Group();
  seat.position.set(x,floor,z);
  seat.rotation.y=turn;
  g.add(seat);
  put(seat,new T.CylinderGeometry(.27,.34,.09,8),m.charcoal,0,.045,0);
  put(seat,new T.CylinderGeometry(.116,.154,.33,12),m.metal,0,.21,0);
  const cushion=[[-.31,-.22],[-.22,-.32],[.22,-.32],[.31,-.22],[.31,.24],[.23,.31],
    [-.23,.31],[-.31,.24]];
  slab(seat,m.bronze,cushion,.36,.1,.03);
  slab(seat,upholstery,cushion.map(([a,b])=>[a*.93,b*.93]),.431,.066,.024);
  const top=high?1.19:.89;
  panel(seat,m.charcoal,[[-.27,.41],[.27,.41],[.29,top-.14],[.18,top],
    [-.18,top],[-.29,top-.14]],.233,.073);
  panel(seat,upholstery,[[-.226,.49],[.226,.49],[.251,top-.17],[.16,top-.037],
    [-.16,top-.037],[-.251,top-.17]],.208,.026);
  for(const side of [-1,1]){
    box(seat,m.bronze,side*.329,.49,.037,.046,.27,.045);
    box(seat,upholstery,side*.329,.608,.037,.075,.052,.32);
  }
}

function boundary(wall,outline,r=.064){
  outline.forEach((point,i)=>wall(...point,...outline[(i+1)%outline.length],r));
}

function groupBall(m){
  const g=new T.Group();
  g.name='Desk baseball';
  put(g,new T.CylinderGeometry(0.063,0.070,0.017,24),m.charcoal,0,0.008,0);
  put(g,new T.CylinderGeometry(0.029,0.044,0.052,12),m.brass,0,0.042,0);
  const leather=new T.MeshStandardMaterial({name:'Stitched leather',color:0xf1e5d3,roughness:0.74});
  put(g,new T.SphereGeometry(0.037,24,16),leather,0,0.101,0);
  const seam=[];
  for(let j=0;j<48;j++){
    const angle=j*Math.PI/24,lat=0.76*Math.sin(2*angle);
    seam.push(new T.Vector3(Math.cos(angle)*Math.cos(lat),Math.sin(lat),Math.sin(angle)*Math.cos(lat)).multiplyScalar(0.037));
  }
  put(g,new T.TubeGeometry(new T.CatmullRomCurve3(seam,true),64,0.00095,4,true),m.rust,0,0.101,0);
  return g;
}

function desk(g,m,wall){
  // The Stage 4 plan shows a roughly crescent desk and a central desk chair.
  // Shelving and desk equipment below are geometric set dressing.
  const outline=[[-1.49,8.89],[-1.28,8.72],[-.54,8.60],[.13,8.37],[.78,8.02],[1.43,8.22],
    [1.89,8.46],[2.12,8.72],[1.92,8.94],[1.19,9.16],[.26,9.26],[-.58,9.25],[-1.23,9.10]];
  const narrowed=(factor)=>outline.map(([x,z])=>[.29+(x-.29)*factor,8.80+(z-8.80)*factor]);
  slab(g,m.charcoal,narrowed(.89),floor+.319,.58,.031);
  slab(g,m.bronze,narrowed(.915),floor+.448,.36,.023);
  slab(g,m.metal,outline,floor+.635,.112,.037);
  slab(g,m.trim,narrowed(.938),floor+.712,.046,.026);
  slab(g,m.charcoal,narrowed(.79),floor+.744,.018,.012);
  slab(g,m.bronze,narrowed(.715),floor+.761,.018,.009);
  boundary(wall,outline,.047);
  const display=new T.Group();
  display.position.set(.68,floor+.85,8.56); display.rotation.y=Math.PI-.19;
  g.add(display);
  box(display,m.charcoal,0,0,0,.56,.145,.31).rotation.x=.28;
  box(display,m.glassDark,0,.066,-.003,.48,.033,.242).rotation.x=.28;
  for(let i=0;i<9;i++){
    const x=-.19+i*.045;
    box(display,i%4===0?m.amber:m.teal,x,.089,.068,.023,.014,.027);
  }
  box(g,m.trim,-.61,floor+.785,8.83,.21,.03,.124).rotation.y=-.33;
  const ball=groupBall(m);
  ball.position.set(-0.34,floor+0.780,8.78);
  g.add(ball);
  chair(g,m,-.48,7.88,Math.PI,true);
  chair(g,m,-3.01,7.30,-1.04,false);
  chair(g,m,3.11,7.33,1.13,false);
  [[-.48,7.88],[-3.01,7.30],[3.11,7.33]].forEach(([x,z])=>wall(x,z,x,z,.43));
}

function displayNiche(g,m,x,z,wall){
  const rack=new T.Group();
  rack.position.set(x,floor,z);
  g.add(rack);
  box(rack,m.charcoal,0,1.04,.09,.93,1.83,.29);
  for(const face of [-1,1])box(rack,m.bronze,face*.43,1.04,-.043,.076,1.83,.27);
  for(const y of [.38,.88,1.36,1.91]){
    box(rack,m.metal,0,y,-.083,.827,.062,.37);
    box(rack,m.amber,0,y+.002,-.277,.69,.023,.014);
  }
  const orb=put(rack,new T.IcosahedronGeometry(.149,0),m.brass,0,1.56,-.11);
  orb.scale.set(.91,1.23,.91);
  for(let i=0;i<5;i++)put(rack,new T.CylinderGeometry(.021,.029,.22+i*.025,6),
    i%3===0?m.trim:m.rust,-.291+i*.109,.998+.013*i,-.135-i*.009);
  put(rack,sphere,m.bronze,-.15,.54,-.183).scale.set(.112,.134,.112);
  put(rack,sphere,m.metal,.20,.53,-.132).scale.set(.093,.129,.104);
  boundary(wall,[[x-.46,z-.28],[x+.46,z-.28],[x+.46,z+.26],[x-.46,z+.26]],.04);
}

export function office(g,m,wall) {
  const room=new T.Group();
  room.name="Commander's Office";
  g.add(room);
  slab(room,m.bronze,sides,floor-.126,.192);
  slab(room,m.deck||m.wall,sides,floor-.030,.06);
  slab(room,m.charcoal,sides,roof-.076,.152);
  const carpet=[[-1.55,6.91],[1.55,6.91],[3.00,7.87],[2.78,8.83],
    [1.43,9.68],[-1.40,9.68],[-2.78,8.83],[-3.08,7.86]];
  slab(room,m.rust,carpet,floor+.003,.006);
  slab(room,m.tile||m.charcoal,carpet.map(([x,z])=>[x*.93,8.10+(z-8.10)*.93]),floor+.009,.006);
  for(let i=0;i<sides.length-1;i++){
    const a=sides[i],b=sides[i+1];
    const edge=frame(room,a,b);
    const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const side=i<2||i>sides.length-4;
    if(side)windowWall(edge,m,span,i===0||i===sides.length-2);
    else if(i===halfSides.length-1)exteriorWall(edge,m,span);
    else if(span<1.08)box(edge,m.wall,0,(roof-floor)/2,0,span+.042,roof-floor,.21);
    else rearWall(edge,m,span,i);
    wall(...a,...b,side?.114:.16);
  }
  entrance(room,m);
  const sill=officeRear-.231;
  wall(-1.315,sill,1.315,sill,.008);
  [-.768,.768].forEach(x=>wall(x,entryZ,x,entryZ,.083));
  desk(room,m,wall);
  displayNiche(room,m,-4.16,8.46,wall);
  displayNiche(room,m,4.16,8.46,wall);
  for(const x of [-2.58,0,2.58]){
    box(room,m.bronze,x,5.237,8.10,.50,.155,2.69);
    box(room,m.charcoal,x,5.15,8.08,.425,.039,2.53);
    for(let i=0;i<7;i++)box(room,m.luminous,x,5.125,7.06+.34*i,.274,.018,.279);
  }
  return room;
}
