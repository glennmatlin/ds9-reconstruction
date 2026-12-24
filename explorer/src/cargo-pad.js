import * as T from 'three';
import {cargoRoute} from './cargo-transport-plan.js';
import {batch,box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';

const half=5.95,depth=13.80,roof=4.68,opening=1.95;
const room=[[-half,0],[half,0],[half,depth],[-half,depth]];
const chamber=[
  [-4.00,7.17],[-4.80,8.24],[-4.80,10.80],[-4.23,12.12],[-3.13,13.08],
  [-1.55,13.42],[1.55,13.42],[3.13,13.08],[4.23,12.12],[4.80,10.80],
  [4.80,8.24],[4.00,7.17],
];

function fitting(g,name,x,z,angle=0){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=angle;
  g.add(node);
  return node;
}
function facet(w,d,c){
  const x=w/2,z=d/2;
  return [[-x,-z+c],[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c]];
}
const shift=(p,x,z)=>p.map(([u,v])=>[x+u,z+v]);
function draw(shape,points){
  for(const [i,[x,y]] of points.entries()){
    if(i===0)shape.moveTo(x,y);
    else shape.lineTo(x,y);
  }
  shape.closePath();
  return shape;
}
function face(g,m,points,x,y,z,d){
  const profile=draw(new T.Shape(),points);
  return put(g,new T.ExtrudeGeometry(profile,{depth:d,bevelEnabled:false}),m,x,y,z);
}
function panel(g,m,w,h,c,x,y,z,d){
  return face(g,m,facet(w,h,c),x,y,z,d);
}
function surface(g,m,outline,cuts=[],y=0){
  const transform=p=>p.map(([x,z])=>[x,-z]);
  const shape=draw(new T.Shape(),transform(outline));
  for(const cut of cuts)shape.holes.push(draw(new T.Path(),transform(cut)));
  const geometry=new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
  return put(g,geometry,m,0,y,0);
}
function trace(g,m,[ax,ay],[bx,by],z,w,d){
  const o=box(g,m,(ax+bx)/2,(ay+by)/2,z,Math.hypot(bx-ax,by-ay),w,d);
  o.rotation.z=Math.atan2(by-ay,bx-ax);
}
function rectangle(g,wall,w,d,r=.040){
  const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
  const p=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
    .map(([u,v])=>[g.position.x+c*u+s*v,g.position.z-s*u+c*v]);
  for(const [i,p1] of p.entries())wall(...p1,...p[(i+1)%p.length],r);
}
function sign(g,m,label,x,y,z,w,angle=Math.PI){
  const n=fitting(g,label,x,z,angle);
  panel(n,m.bronze,w,.393,.098,0,y,-.043,.063);
  panel(n,m.charcoal,w-.109,.295,.079,0,y,.021,.021);
  panel(n,m.glassDark,w-.268,.234,.056,0,y,.043,.013);
  letters(n,label,m.trim,w-.574,y+.005,.139,.058);
  for(const s of [-1,1])box(n,m.teal,s*(w/2-.157),y,.061,.035,.113,.014);
}
function planeRect(g,m,x,z,w,d,y){
  const shape=shift([[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],x,z);
  return surface(g,m,shape,[],y);
}

function platform(g,m){
  const center=9.66;
  const bed=shift(facet(8.25,5.45,.748),0,center);
  const edge=shift(facet(8.088,5.288,.702),0,center);
  const inset=shift(facet(7.77,4.970,.650),0,center);
  const slabs=[];
  for(let i=-2;i<=2;i++)for(const z of [8.23,9.66,11.09])
    slabs.push(shift(facet(1.362,1.348,.077),i*1.444,z));
  surface(g,m.deck,room,[bed]);
  surface(g,m.bronze,bed,[edge]);
  surface(g,m.metal,edge,[inset]);
  surface(g,m.charcoal,inset,slabs);
  for(const [i,tile] of slabs.entries())surface(g,i%3===1?m.tile:m.metal,tile);
  planeRect(g,m.deck,0,-.05,2*opening,.10,0);
  for(const s of [-1,1]){
    planeRect(g,m.trim,s*1.489,3.616,.046,5.752,.0022);
    planeRect(g,m.bronze,s*1.592,3.616,.081,5.752,.0022);
    for(const z of [1.14,3.17,5.27,6.30]){
      const marker=[[s*1.616,z-.206],[s*1.89,z+.008],[s*2.27,z+.008],
        [s*2.27,z-.104],[s*1.929,z-.104],[s*1.705,z-.28]];
      surface(g,m.amber,marker,[],.0033);
    }
    for(const z of [8.23,11.09]){
      const x=s*2.905;
      const circle=new T.CircleGeometry(.318,20).rotateX(-Math.PI/2);
      const ring=new T.RingGeometry(.318,.355,20).rotateX(-Math.PI/2);
      put(g,circle,m.charcoal,x,.0032,z);
      put(g,ring,m.trim,x,.0032,z);
      for(const r of [-1,1]){
        planeRect(g,m.teal,x+r*.101,z-.015,.075,.148,.0046);
        planeRect(g,m.brass,x+r*.407,z,.080,.032,.0046);
      }
    }
  }
  for(const z of [7.095,12.25])for(const s of [-1,1]){
    for(let i=0;i<4;i++)planeRect(g,i%2?m.charcoal:m.amber,s*(2.74+i*.123),z,.093,.102,.0035);
  }
}

function entry(g,m,wall){
  box(g,m.wall,0,3.665,.157,2*opening,1.658,.312);
  box(g,m.bronze,0,2.905,.320,4.005,.218,.492);
  box(g,m.charcoal,0,2.846,.466,3.958,.086,.222);
  box(g,m.amber,0,2.814,.588,3.551,.022,.032);
  sign(g,m,'TRANSFER HALL',0,3.153,.337,3.417,0);
  for(const s of [-1,1]){
    const w=half-opening;
    box(g,m.wall,s*(opening+w/2),2.252,.139,w,4.504,.278);
    const a=opening;
    const cheek=[[a,.045],[a+.408,.045],[a+.461,.227],[a+.922,2.778],
      [a+.934,3.369],[a+.561,3.614],[a+.251,3.451],[a,2.824]];
    face(g,m.charcoal,cheek.map(([x,y])=>[s*x,y]),0,0,.016,.471);
    face(g,m.bronze,cheek.map(([x,y])=>[s*(x+.05),.11+(y-.11)*.968]),0,0,.489,.073);
    box(g,m.metal,s*(a+.125),1.530,.571,.194,2.637,.065);
    box(g,m.teal,s*(a+.129),1.728,.610,.035,1.395,.019);
    wall(s*2.117,.265,s*5.797,.265,.172);
    wall(s*2.108,.475,s*2.108,.475,.165);
  }
}

function sideCladding(g,m,x,z,s,variant){
  const n=fitting(g,'Interlocking cargo bulkhead',x,z,-s*Math.PI/2);
  panel(n,m.charcoal,2.636,3.576,.226,0,2.214,0,.075);
  panel(n,m.bronze,2.510,3.432,.202,0,2.215,.075,.043);
  face(n,variant?m.bronze:m.rust,[[-1.11,.787],[-.724,.627],[.628,3.742],
    [.350,3.818],[-.093,3.811],[-1.11,1.322]],0,0,.126,.032);
  trace(n,m.metal,[-.539,.791],[.604,3.578],.172,.049,.052);
  trace(n,m.charcoal,[-.436,.922],[.594,3.462],.174,.029,.058);
  panel(n,m.glassDark,.941,1.830,.132,.655,1.583,.116,.045);
  for(let i=0;i<9;i++){
    box(n,i===6?m.teal:m.metal,.652,.924+i*.152,.176,.682,.030,.031);
  }
  box(n,m.charcoal,0,3.763,.173,1.857,.163,.096);
  box(n,m.luminous,0,3.762,.223,1.478,.037,.051);
}
function shell(g,m,wall){
  box(g,m.charcoal,0,roof-.088,depth/2,2*half,.176,depth);
  box(g,m.wall,0,2.257,depth-.114,2*half,4.514,.228);
  wall(-5.80,13.55,5.80,13.55,.162);
  for(const s of [-1,1]){
    box(g,m.wall,s*(half-.097),2.257,depth/2,.194,4.514,depth);
    box(g,m.charcoal,s*5.727,.182,6.992,.159,.364,13.53);
    box(g,m.bronze,s*5.646,.390,6.993,.075,.070,13.54);
    wall(s*5.58,.082,s*5.58,13.55,.150);
    for(const [i,z] of [1.985,4.923,7.845,10.82].entries())sideCladding(g,m,s*5.742,z,s,i%2);
  }
  for(const z of [1.24,4.36,7.14]){
    const rib=[[-5.79,.043],[-5.49,.043],[-5.26,2.902],[-4.74,3.661],
      [4.74,3.661],[5.26,2.902],[5.49,.043],[5.79,.043],[5.79,4.504],[-5.79,4.504]];
    face(g,m.charcoal,rib,0,0,z-.272,.544);
    face(g,m.bronze,rib.map(([x,y])=>[x*.993,4.48+(y-4.48)*.949]),0,0,z-.302,.042);
    for(const s of [-1,1]){
      trace(g,m.metal,[s*5.46,.44],[s*5.322,2.846],z-.326,.055,.086);
      trace(g,m.rust,[s*5.306,2.96],[s*4.781,3.725],z-.329,.121,.093);
      box(g,m.luminous,s*2.70,3.631,z-.034,3.58,.058,.276);
      wall(s*5.653,z-.283,s*5.653,z+.283,.207);
    }
  }
  entry(g,m,wall);
}

function gridFace(g,m,wall,a,b,index){
  const [x,z]=a,[u,v]=b;
  const size=Math.hypot(u-x,v-z);
  const n=fitting(g,'Field-sustainer grid',(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x));
  wall(...a,...b,.181);
  box(n,m.wall,0,2.266,0,size+.032,4.532,.164);
  const w=size-.111;
  panel(n,m.charcoal,w,3.620,.166,0,2.177,-.144,.067);
  panel(n,index===5?m.rust:m.bronze,w-.095,3.489,.151,0,2.181,-.178,.038);
  const x0=w/2-.107;
  const frame=[[-x0,.514],[x0,.514],[x0,3.119],[x0*.73,3.477],
    [0,3.613],[-x0*.73,3.477],[-x0,3.119]];
  face(n,m.glassDark,frame,0,0,-.196,.026);
  const columns=Math.max(3,Math.floor(w/.19));
  for(let j=0;j<columns;j++){
    const u=((j+.5)/columns-.5)*(w-.219);
    box(n,m.charcoal,u,1.831,-.227,.025,2.55,.041);
    for(let i=0;i<10;i++){
      const material=i%5===0?m.bronze:(i+2*j+index)%13===0?m.teal:m.metal;
      box(n,material,u,.738+i*.249,-.245,.113,.030,.037);
    }
  }
  for(const [i,a] of frame.entries())trace(n,m.brass,a,frame[(i+1)%frame.length],-.230,.025,.044);
  box(n,m.charcoal,0,3.923,-.126,w-.09,.102,.179);
  box(n,m.luminous,0,3.908,-.228,w-.25,.034,.054);
}

function scanner(g,m,wall){
  for(let i=1;i<chamber.length;i++)gridFace(g,m,wall,chamber[i-1],chamber[i],i-1);
  for(const s of [-1,1]){
    box(g,m.wall,s*4.95,2.261,7.17,1.91,4.522,.184);
    wall(s*4,7.17,s*5.86,7.17,.133);
    const cheek=[[3.94,.06],[4.438,.06],[4.627,.338],[4.701,3.45],[4.409,4.301],
      [4.047,4.204],[3.866,3.731]];
    face(g,m.bronze,cheek.map(([x,y])=>[s*x,y]),0,0,6.923,.443);
    face(g,m.rust,cheek.map(([x,y])=>[s*(4.278+(x-4.278)*.712),2.18+(y-2.18)*.929]),
      0,0,6.891,.035);
    box(g,m.charcoal,s*4.284,1.781,6.856,.158,1.861,.077);
    box(g,m.amber,s*4.291,1.797,6.808,.045,1.514,.025);
    wall(s*4.209,6.88,s*4.209,7.32,.359);
  }
  const shape=shift(facet(7.99,4.55,.824),0,9.942);
  slab(g,m.charcoal,shape,4.221,.499,.035);
  slab(g,m.bronze,shift(facet(7.746,4.320,.771),0,9.943),3.979,.184,.029);
  slab(g,m.metal,shift(facet(7.492,4.010,.628),0,9.941),3.886,.092,.022);
  slab(g,m.charcoal,shift(facet(7.098,3.794,.611),0,9.941),3.842,.063);
  for(const s of [-1,1]){
    box(g,m.glassDark,s*2.967,3.802,9.930,.320,.109,2.83);
    box(g,m.teal,s*2.983,3.742,9.930,.116,.025,2.47);
    for(const z of [8.401,11.451])
      box(g,m.luminous,s*1.735,3.779,z,1.847,.028,.136);
  }
  for(const [x,z] of [[-1.75,9.33],[1.75,9.33],[0,10.98]]){
    put(g,new T.CylinderGeometry(.612,.635,.223,12),m.charcoal,x,3.754,z);
    put(g,new T.CylinderGeometry(.575,.544,.104,16),m.bronze,x,3.629,z);
    put(g,new T.CylinderGeometry(.485,.428,.083,16),m.metal,x,3.554,z);
    put(g,new T.CylinderGeometry(.340,.344,.031,16),m.luminous,x,3.499,z);
    put(g,new T.CylinderGeometry(.233,.232,.022,16),m.glassDark,x,3.473,z);
  }
  sign(g,m,'CARGO TRANSFER DECK',0,3.952,7.433,3.82);
}

function desk(g,m,wall){
  const station=fitting(g,'Offset cargo operator console',3.81,4.241,Math.PI/2);
  slab(station,m.charcoal,facet(2.49,1.13,.286),.364,.728);
  slab(station,m.rust,facet(2.35,1.04,.234),.653,.273,.030);
  slab(station,m.bronze,facet(2.58,1.18,.264),.841,.204,.028);
  const dashboard=group('Transporter controls');
  dashboard.position.set(0,1.034,-.049);
  dashboard.rotation.x=.242;
  station.add(dashboard);
  box(dashboard,m.charcoal,0,-.033,0,2.475,.127,.926);
  box(dashboard,m.bronze,0,.036,.005,2.278,.025,.728);
  for(const [i,x] of [-.688,.125,.741].entries()){
    const w=i===0?.671:.493;
    box(dashboard,m.glassDark,x,.053,.063,w,.023,.52);
    for(let j=0;j<6;j++){
      box(dashboard,j===i?m.amber:m.teal,x+(j-2.5)*w*.128,.071,.101,
        w*.069,.013,.081+(i+j)%3*.03);
    }
  }
  for(let i=0;i<11;i++)box(dashboard,i===8?m.red:m.metal,(i-5)*.176,.050,-.314,.133,.021,.071);
  box(station,m.charcoal,0,.323,-.586,1.974,.246,.055);
  box(station,m.amber,0,.341,-.622,1.142,.038,.021);
  rectangle(station,wall,2.65,1.29,.052);

  const back=fitting(g,'Cargo routing station',5.195,4.29,Math.PI/2);
  panel(back,m.charcoal,2.67,2.511,.204,0,1.678,-.107,.318);
  panel(back,m.bronze,2.46,2.308,.172,0,1.682,-.164,.061);
  panel(back,m.glassDark,2.018,1.586,.112,0,1.835,-.198,.038);
  const steps=[[-.774,1.22],[-.437,1.67],[-.102,1.50],[.156,2.14],[.580,2.27],[.801,2.46]];
  for(const [i,[x,y]] of steps.entries()){
    box(back,i%3===0?m.amber:m.teal,x,y,-.228,.098,.066,.033);
    if(i)trace(back,m.bronze,steps[i-1],[x,y],-.223,.027,.029);
  }
  box(back,m.bronze,0,.480,.051,2.52,.959,.479);
  rectangle(back,wall,2.71,.61,.054);
}
function pallet(g,m,wall,x,z,length,type){
  const n=fitting(g,'Freight transfer pallet',x,z);
  planeRect(n,m.ink,0,0,2.22,length+.284,.0025);
  for(const s of [-1,1]){
    planeRect(n,m.brass,s*1.115,0,.039,length+.284,.0035);
    box(n,m.charcoal,s*.641,.116,0,.343,.231,length);
    box(n,m.metal,s*.643,.256,0,.289,.060,length-.063);
    for(const t of [-1,1]){
      box(n,m.bronze,s*.637,.149,t*(length*.50-.105),.332,.136,.199);
    }
  }
  box(n,m.bronze,0,.305,0,1.84,.108,length-.044);
  if(type==='drums'){
    for(const [i,x] of [-.456,.456].entries()){
      put(n,new T.CylinderGeometry(.354,.354,.707,12),m.metal,x,.714,0);
      for(const y of [.389,1.051])put(n,new T.CylinderGeometry(.370,.368,.079,12),m.charcoal,x,y,0);
      box(n,i?m.teal:m.amber,x,.714,-.358,.109,.137,.026);
    }
  }else{
    for(const z of [-.395,.395]){
      box(n,m.charcoal,0,.789,z,1.617,.774,.753);
      box(n,m.rust,0,.808,z,1.519,.672,.768);
      box(n,m.bronze,0,1.162,z,1.591,.127,.785);
      box(n,m.metal,0,.806,z-.387,1.222,.104,.031);
      for(const s of [-1,1])box(n,m.charcoal,s*.627,.810,z,.159,.742,.796);
      box(n,m.amber,-.433,.962,z-.402,.189,.042,.026);
    }
  }
  rectangle(n,wall,1.891,length+.045,.053);
}

export function cargoPad(m){
  const g=group('Docking Ring cargo and personnel transporter'),walls=[];
  const wall=(...edge)=>walls.push(edge);
  shell(g,m,wall);
  platform(g,m);
  scanner(g,m,wall);
  desk(g,m,wall);
  pallet(g,m,wall,-4.03,3.39,1.653,'freight');
  pallet(g,m,wall,-4.03,5.53,1.54,'drums');
  // The manual names 15 dual-use bays and describes the Cardassian grid
  // and overhead scanners. The standardized, flush freight room is fitted.
  return {
    mesh:batch(g),walls,
    ...cargoRoute,
  };
}
