import * as T from 'three';
import {box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';
import {locate} from './ring-layout.js';

const upholstery=new T.MeshStandardMaterial({name:'Promenade blue wool',color:0x3f5867,roughness:.96});
const vitrines=new T.MeshStandardMaterial({name:'Assay display glass',color:0x9cbdc8,metalness:.12,
  transparent:true,opacity:.25,depthWrite:false,roughness:.25,side:T.DoubleSide});
const stones=[0x87644d,0x537785,0xc6af84,0x675364].map((color,i)=>new T.MeshStandardMaterial({
  name:'Mineral display '+(i+1),color,roughness:.69,metalness:.13
}));
const sample=new T.DodecahedronGeometry(1);
const entry=[0,.7];

function device(g,name,{x,z,angle=0}){
  const piece=group(name);
  piece.position.set(x,0,z);piece.rotation.y=angle;g.add(piece);
  return piece;
}

function wallsFor(wall,pose,outline){
  const transform={...pose,angle:pose.angle??0};
  const points=outline.map(p=>locate(transform,...p));
  for(let i=0;i<points.length;i++)wall(...points[i],...points[(i+1)%points.length],.025);
}

function chamfer(width,depth,c=.10){
  const a=width/2,b=depth/2;
  return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],
    [a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
}

function beam(g,m,[x,y],[u,v],z,h,depth){
  const line=box(g,m,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),h,depth);
  line.rotation.z=Math.atan2(v-y,u-x);
}

function counter({g,m,wall},name,pose,width,depth,face,height=.98){
  const piece=device(g,name,pose);
  const edge=chamfer(width,depth,.18);
  slab(piece,m.charcoal,chamfer(width-.08,depth-.06,.14),.09,.18);
  slab(piece,face,chamfer(width-.12,depth-.12,.16),height*.54,height*.68);
  slab(piece,m.bronze,edge,height-.124,.137);
  slab(piece,m.metal,chamfer(width-.036,depth-.042,.172),height-.032,.064);
  for(const s of [-1,1]){
    box(piece,m.charcoal,s*(width/2-.388),height*.49,-depth/2+.071,.366,height*.45,.037);
    box(piece,m.trim,s*(width/2-.388),height*.57,-depth/2+.047,.21,.027,.018);
  }
  box(piece,m.amber,0,height-.132,-depth/2-.008,width*.47,.023,.022);
  wallsFor(wall,pose,edge);
  return piece;
}

function seating({g,m,wall},pose,width,finish=upholstery){
  const piece=device(g,'Fixed waiting seats',pose),depth=.66;
  const pad=chamfer(width,depth,.105);
  slab(piece,m.charcoal,chamfer(width-.10,depth-.10),.188,.376);
  slab(piece,m.bronze,pad,.418,.120);
  const count=Math.floor(width/.58),seat=width/count;
  for(let i=0;i<count;i++){
    const x=-width/2+seat*(i+.5);
    box(piece,finish,x,.507,-.058,seat-.048,.092,.461);
    box(piece,finish,x,.730,.233,seat-.055,.397,.146);
    box(piece,m.metal,x-seat/2+.020,.63,.012,.041,.067,.426);
  }
  wallsFor(wall,pose,pad);
}

function cabinet(room,name,pose,width,depth,height,finish,bays,faceProjection=0){
  const {g,m,wall}=room,piece=device(g,name,pose);
  box(piece,m.charcoal,0,.095,0,width,.19,depth);
  box(piece,m.bronze,0,height/2,.013,width-.063,height-.12,depth-.07);
  box(piece,m.metal,0,height-.04,0,width,.08,depth);
  const span=width/bays;
  for(let i=0;i<bays;i++){
    const x=-width/2+span*(i+.5);
    box(piece,finish,x,height*.51,-depth/2+.036,span-.079,height*.69,.065);
    box(piece,m.metal,x,height*.72,-depth/2-.005,span*.44,.027,.024);
    box(piece,m.charcoal,x,height*.23,-depth/2-.005,span*.73,.121,.024);
    for(let j=-2;j<=2;j++)box(piece,m.metal,x+j*span*.085,height*.23,-depth/2-.018,.022,.080,.013);
  }
  const angle=pose.angle??0;
  const [x,z]=locate({...pose,angle},0,-faceProjection/2);
  wallsFor(wall,{x,z,angle},chamfer(width,depth+faceProjection,.015));
  return piece;
}

function glass(g,m,title,x,y,z,w,h){
  const panel=group(title);
  panel.position.set(x,y,z);g.add(panel);
  box(panel,m.charcoal,0,0,0,w+.14,h+.13,.108);
  box(panel,m.metal,0,0,-.061,w+.068,h+.059,.028);
  box(panel,m.glassDark,0,0,-.081,w,h,.021);
  const label=group(title);
  label.position.z=-.102;label.rotation.y=Math.PI;panel.add(label);
  letters(label,title.toUpperCase(),m.trim,w-.19,h*.37,.099,0);
  return panel;
}

function ledger(g,m,title,x,y,z,w,h,cargo=false){
  const face=glass(g,m,title,x,y,z,w,h);
  for(let i=0;i<5;i++){
    const row=h*(.19-i*.13);
    box(face,m.metal,0,row-.030,-.095,w*.85,.009,.006);
    box(face,i===2?m.amber:m.teal,-w*.315,row,-.103,w*.128,.017,.012);
    box(face,m.teal,w*.081,row,-.103,w*[.20,.32,.12,.27,.18][i],.017,.012);
    if(cargo)box(face,m.bronze,w*.349,row,-.103,w*.07,.021,.012);
  }
}

function berthPlan(g,m){
  const panel=glass(g,m,'Berth assignments',0,1.90,-.19,2.99,1.34);
  const node=[.51,-.075],dims=[.46,.20];
  const rim=Array.from({length:24},(_,i)=>{
    const a=2*Math.PI*i/24;
    return [node[0]+dims[0]*Math.cos(a),node[1]+dims[1]*Math.sin(a)];
  });
  for(let i=0;i<rim.length;i++)beam(panel,m.metal,rim[i],rim[(i+1)%rim.length],-.103,.016,.010);
  for(const [i,k] of [0,4,8,12,16,20].entries()){
    const [x,y]=rim[k],a=[node[0]+1.42*(x-node[0]),node[1]+1.37*(y-node[1])];
    beam(panel,i===4?m.amber:m.teal,[x,y],a,-.103,.019,.012);
    box(panel,m.trim,...a,-.106,.046,.042,.015);
  }
  for(let i=0;i<5;i++){
    const y=.19-i*.119,w=[.30,.22,.40,.25,.32][i];
    box(panel,m.metal,-.68,y-.043,-.102,.86,.012,.010);
    box(panel,i===2?m.amber:m.teal,-1.12+w/2,y,-.104,w,.018,.012);
  }
}

function dockmaster(room){
  const {g,m}=room;
  const board=cabinet(room,'Recessed berth board',{x:0,z:7.99},3.74,.38,2.76,m.wall,3,.13);
  berthPlan(board,m);
  const desk=counter(room,'Dockmaster desk',{x:-.91,z:4.68},3.22,1.20,m.rust,1.03);
  ledger(desk,m,'Docking queue',-.58,1.29,.085,.796,.37);
  ledger(desk,m,'Arrivals',.57,1.29,.085,.654,.37);
  seating(room,{x:-2.96,z:2.45,angle:-Math.PI/2},1.98);
  cabinet(room,'Visitor dispatch shelf',{x:2.90,z:2.40,angle:Math.PI/2},1.66,.67,1.13,m.metal,2);
  slab(g,m.tile,[[-.89,1.25],[.89,1.25],[1.54,2.75],[-.70,3.34]],.006,.012);
  const view=[1.72,3.61];
  return {way:[[0,2.42],view,[1.72,6.25],[.72,6.55]],view,target:[.13,7.68],pitch:.061};
}

function shipping(room){
  const {m}=room;
  const broker=counter(room,'Brokerage counter',{x:1.22,z:4.88,angle:Math.PI/2},3.26,1.08,m.wall,1.08);
  ledger(broker,m,'Cargo transfers',-.68,1.40,.066,1.05,.45,true);
  ledger(broker,m,'Consignments',.68,1.38,.066,.889,.40,true);
  const rack=cabinet(room,'Bill-of-lading archive',{x:-2.93,z:5.38,angle:-Math.PI/2},3.14,.68,2.44,m.charcoal,4);
  for(let i=0;i<7;i++){
    const x=(i-3)*.369;
    box(rack,[m.cream,m.wall,m.rust][i%3],x,1.62,-.273,.236,.431,.134);
    box(rack,m.trim,x,1.67,-.348,.109,.027,.013);
  }
  cabinet(room,'Sealed parcel bank',{x:1.73,z:7.88},2.24,.59,2.48,m.metal,3);
  seating(room,{x:-2.91,z:2.03,angle:-Math.PI/2},1.44,m.rust);
  const view=[-1.24,5.49];
  return {way:[[0,2.27],[-1.24,3.73],view,[-.88,7.02]],view,target:[1.10,4.93],pitch:-.095};
}

const itinerary=[
  [[-.94,-.36],[-.72,.07],[-.39,.26],[.13,.21],[.65,.10],[1.12,.40]],
  [[-.33,-.45],[-.39,.26],[-.15,.41],[.45,.46],[1.20,.18]],
  [[-.72,.07],[-.16,-.14],[.28,-.23],[.80,-.39],[1.20,.18]],
];

function routes(g,m){
  const face=glass(g,m,'Interstellar departures',0,1.89,-.206,3.34,1.35);
  for(const x of [-1.30,-.87,-.44,0,.44,.87,1.30]){
    beam(face,m.metal,[x,-.53],[x,.26],-.098,.008,.007);
  }
  for(const [i,route] of itinerary.entries()){
    const nodes=route.map(([x,y])=>[x,.62*y-.19]);
    for(let j=1;j<nodes.length;j++){
      beam(face,i===1?m.amber:m.teal,nodes[j-1],nodes[j],-.106,.019,.010);
    }
    for(const [x,y] of nodes)box(face,m.trim,x,y,-.108,.032,.033,.011).rotation.z=Math.PI/4;
  }
}

function travel(room){
  const {g,m,wall}=room,desk=[
    [-2.12,6.27],[-1.79,5.65],[-.87,5.23],[.68,5.23],[1.62,5.66],[1.88,6.27],
    [1.14,6.39],[.59,6.02],[-.85,6.02],[-1.46,6.39]
  ];
  slab(g,m.bronze,desk,.49,.98);
  slab(g,m.trim,desk,1.018,.076);
  wallsFor(wall,{x:0,z:0},desk);
  ledger(g,m,'Reservations',-.83,1.27,5.69,.75,.37);
  ledger(g,m,'Passenger desk',.64,1.27,5.69,.74,.37);
  const board=cabinet(room,'Interstellar route board',{x:0,z:7.985},4.04,.38,2.78,m.wall,4,.14);
  routes(board,m);
  seating(room,{x:-2.96,z:3.11,angle:-Math.PI/2},2.26);
  seating(room,{x:2.96,z:2.87,angle:Math.PI/2},2.12);
  for(const s of [-1,1]){
    box(g,m.charcoal,s*.96,2.90,3.15,.42,.205,2.76);
    box(g,m.luminous,s*.96,2.779,3.15,.22,.038,2.41);
  }
  const view=[.36,3.72];
  return {way:[[0,2.12],view,[2.44,4.68],[2.45,6.90]],view,target:[0,7.65],pitch:.086};
}

function assayDisplay(room){
  const {g,m,wall}=room,pose={x:-2.83,z:4.91,angle:-Math.PI/2},width=3.35,depth=.83;
  const piece=device(g,'Mineral display vault',pose);
  box(piece,m.charcoal,0,.43,0,width,.86,depth);
  box(piece,m.bronze,0,1.46,.34,width,1.88,.126);
  box(piece,m.bronze,0,2.35,0,width,.102,depth);
  for(const x of [-1.60,-.80,0,.80,1.60]){
    box(piece,m.metal,x,1.596,0,.076,1.43,depth);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.802;
    box(piece,m.metal,x,1.08,.02,.59,.116,.57);
    const rock=put(piece,sample,stones[i],x,1.398,.08);
    rock.scale.set(.158+.031*i,.20+.022*(i%3),.175);
    rock.rotation.set(.11+.25*i,.14+.43*i,-.25+.12*i);
    box(piece,vitrines,x,1.59,-.389,.726,1.417,.035);
    box(piece,m.luminous,x,2.285,-.01,.57,.026,.189);
  }
  wallsFor(wall,pose,chamfer(width,depth,.012));
}

function assayer(room){
  const {g,m,wall}=room;
  assayDisplay(room);
  const desk=counter(room,'Assayer counter',{x:1.73,z:5.70},2.42,1.12,m.rust);
  ledger(desk,m,'Appraisals',0,1.298,.105,.893,.421);
  const divider={x:.64,z:6.95};
  box(g,m.bronze,divider.x,1.12,divider.z,.20,2.24,1.44);
  box(g,m.charcoal,divider.x-.112,1.66,divider.z,.042,1.04,1.32);
  for(const z of [6.41,6.68,6.95,7.22,7.49]){
    box(g,m.metal,divider.x-.147,1.65,z,.035,.91,.058);
  }
  wallsFor(wall,divider,chamfer(.33,1.44,.011));
  cabinet(room,'Custody lockers',{x:.67,z:7.96},3.31,.53,2.50,m.charcoal,4);
  const notice=counter(room,'Assay reception',{x:2.77,z:2.25,angle:Math.PI/2},1.56,.71,m.wall,.91);
  ledger(notice,m,'Intake register',0,1.23,.0,.95,.42);
  const view=[-1.22,4.04];
  return {way:[[0,2.43],view,[-1.33,6.29],[-.72,7.03]],view,target:[-2.51,5.09],pitch:-.087};
}

const offices={dockmaster,shipping,travel,assayer};
export function furnishOffices(g,m,id,wall){
  const {way,view,target,pitch}=offices[id]({g,m,wall});
  const path=[entry,...way,...way.slice(0,-1).reverse(),entry];
  return {path,view,target,pitch};
}
