import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {supplyShell} from './supply-rooms.js';

function frame(g,name,x,z,a=0){
  const n=group(name);
  n.position.set(x,0,z);
  n.rotation.y=a;
  g.add(n);
  return n;
}
function facet(w,d,c=.14){
  const x=w/2,z=d/2;
  return [[-x,-z+c],[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c]];
}
function collide(g,walls,shape,r=.045){
  const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
  const points=shape.map(([x,z])=>[g.position.x+c*x+s*z,g.position.z-s*x+c*z]);
  for(const [i,a] of points.entries())walls.push([...a,...points[(i+1)%points.length],r]);
}
function line(g,m,[x,y],[u,v],z,r=.017,d=.021){
  const o=box(g,m,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y),r,d);
  o.rotation.z=Math.atan2(v-y,u-x);
}
function faceplate(g,m,x,y,z,w,h,d,c=.079){
  face(g,m,facet(w,h,c).map(([u,v])=>[x+u,y+v]),z,d);
}
function display(g,m,x,y,z,w,h,channels=6){
  faceplate(g,m.metal,x,y,z,w+.081,h+.075,.050);
  faceplate(g,m.charcoal,x,y,z-.029,w+.017,h+.009,.030);
  faceplate(g,m.glassDark,x,y+.006,z-.044,w-.057,h-.045,.019,.056);
  for(let i=0;i<channels;i++){
    const u=x+(i-(channels-1)/2)*w/(channels+1);
    box(g,i%4===2?m.amber:m.teal,u,y+h*.045,z-.051,w*.068,h*(.155+(i%3)*.059),.010);
    box(g,m.trim,u,y-h*.279,z-.054,w*.057,h*.039,.010);
  }
}
function console(g,m,walls,name,x,z,a,width,d=.98,tone=m.teal){
  const n=frame(g,name,x,z,a);
  slab(n,m.charcoal,facet(width-.117,d-.084),.343,.686);
  slab(n,m.bronze,facet(width,d,.156),.739,.204,.026);
  slab(n,m.metal,facet(width-.104,d-.112),.868,.051,.021);
  const top=group('Angled readout');
  top.position.set(0,1.081,.087);
  top.rotation.x=-.283;
  n.add(top);
  display(top,m,0,0,-.012,width*.738,.335,8);
  box(n,m.charcoal,0,.517,-.467,width*.719,.154,.062);
  box(n,tone,0,.548,-.511,width*.489,.026,.024);
  collide(n,walls,facet(width+.094,d+.177));
  return n;
}

function coreStatus(g,m,walls){
  const panel=frame(g,'Sealed processor status wall',0,16.631);
  box(panel,m.charcoal,0,1.478,.240,10.62,2.956,.596);
  box(panel,m.bronze,0,1.483,-.067,10.42,2.754,.183);
  for(const [i,x] of [-3.17,0,3.17].entries()){
    const bay=frame(panel,'Core pair '+(i+1),x,0);
    faceplate(bay,m.metal,0,1.625,-.219,2.821,2.273,.077,.244);
    faceplate(bay,m.glassDark,0,1.657,-.233,2.632,2.057,.036,.208);
    const core=[[1.377,.151],[1.675,.409],[2.121,.477],[2.498,.315],[2.737,.096]];
    for(const sign of [-1,1]){
      const points=core.map(([h,w])=>[sign*w,.80*h+.052]);
      for(let j=1;j<points.length;j++)line(bay,m.teal,points[j-1],points[j],-.253,.022,.015);
      for(let j=0;j<3;j++){
        box(bay,m.metal,sign*.914,1.480+j*.263,-.258,.212,.041,.016);
        box(bay,j===i?m.amber:m.teal,sign*.866,1.390+j*.263,-.268,.093,.021,.014);
      }
    }
    box(bay,m.brass,0,1.683,-.262,1.102,.026,.029);
    box(bay,m.teal,0,1.229,-.262,.813,.022,.018);
    box(bay,m.trim,0,2.456,-.261,1.043,.020,.014);
    box(bay,m.amber,0,.671,-.263,.586,.029,.025);
  }
  for(const s of [-1,1]){
    box(panel,m.bronze,s*4.905,1.486,-.178,.182,2.62,.251);
    box(panel,m.teal,s*4.935,1.943,-.309,.044,.689,.027);
  }
  collide(panel,walls,facet(10.68,1.098),.060);
}
function commandIsland(g,m,walls){
  const n=frame(g,'Arc of operator positions',0,11.406);
  const shape=[[-2.71,-.118],[-1.776,-.938],[1.776,-.938],[2.71,-.118],
    [2.71,.667],[2.284,.946],[-2.284,.946],[-2.71,.667]];
  const inset=t=>shape.map(p=>p.map(v=>v*t));
  slab(n,m.charcoal,inset(.914),.348,.696);
  slab(n,m.bronze,inset(.967),.672,.295,.024);
  slab(n,m.metal,shape,.849,.176,.026);
  slab(n,m.glassDark,inset(.839),.957,.043,.011);
  for(const s of [-1,1]){
    const bevel=frame(n,'Angled operator register',s*1.738,.184,s*.185);
    display(bevel,m,0,1.137,.015,1.071,.383);
    box(n,m.teal,s*.677,.988,-.519,.668,.018,.075);
    box(n,m.metal,s*.684,1.033,.564,.578,.192,.436);
  }
  for(let i=0;i<9;i++)box(n,i%3?m.trim:m.amber,(i-4)*.164,1.006,-.373,.117,.023,.059);
  collide(n,walls,shape,.064);
}
function control(g,m,walls){
  coreStatus(g,m,walls);
  commandIsland(g,m,walls);
  for(const side of [-1,1]){
    const n=console(g,m,walls,'Core telemetry desk',side*4.72,6.42,
      side*Math.PI/2,2.86,1.31);
    display(n,m,0,1.692,.337,2.07,.537,10);
    box(n,m.bronze,0,1.410,.404,1.982,.257,.136);
    box(g,m.charcoal,side*2.953,3.309,11.10,.406,.438,7.91);
    box(g,m.bronze,side*2.953,3.051,11.10,.346,.091,7.84);
    box(g,m.teal,side*2.953,2.991,11.10,.134,.024,7.68);
  }
  slab(g,m.ink,facet(6.322,5.372,.760).map(([x,z])=>[x,z+11.019]),.004,.008);
  for(const x of [-.951,0,.951])box(g,m.brass,x,.008,9.128,.072,.008,.601);
}

function rodBanks(g,m,walls){
  for(const side of [-1,1]){
    const n=frame(g,'Open isolinear rod stack',side*2.41,10.68,side*Math.PI/2);
    const width=4.34,d=.90;
    box(n,m.charcoal,0,.167,0,width,.334,d);
    box(n,m.metal,0,1.536,.110,width,2.718,.077);
    box(n,m.bronze,0,2.935,0,width+.036,.158,d);
    for(let i=0;i<=4;i++){
      const x=(i-2)*1.06;
      box(n,m.bronze,x,1.529,-.339,.106,2.62,.237);
    }
    for(const [j,y] of [.498,1.172,1.846,2.521].entries()){
      box(n,m.metal,0,y-.039,-.097,width-.113,.071,.764);
      box(n,m.glassDark,0,y+.128,-.055,width-.164,.239,.145);
      for(let k=0;k<16;k++){
        const x=(k-7.5)*.258;
        const stock=box(n,(j+k)%4===1?m.teal:m.trim,x,y+.187,-.277,.077,.287,.104);
        stock.rotation.x=.189;
        box(n,m.bronze,x,y+.045,-.317,.112,.039,.134);
      }
    }
    for(const x of [-1.55,-.51,.51,1.55])
      box(n,m.teal,x,2.816,-.401,.269,.030,.049);
    collide(n,walls,facet(width+.092,d+.107));
  }
}

function cubeCabinets(g,m,walls,side,z){
  const n=frame(g,'Optical cube archive',side*5.67,z,side*Math.PI/2);
  const w=5.18,d=1.11;
  box(n,m.charcoal,0,1.44,0,w,2.88,d);
  box(n,m.bronze,0,.249,-.526,w+.02,.153,.18);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.258;
    box(n,m.wall,x,1.602,-.573,1.181,2.319,.099);
    box(n,m.glassDark,x,1.733,-.641,1.043,1.601,.038);
    for(const y of [1.236,1.682,2.126]){
      box(n,m.metal,x,y-.071,-.644,.942,.049,.185);
      for(const s of [-1,1]){
        box(n,(i+z)%3>1?m.wall:m.metal,x+s*.222,y+.052,-.736,.276,.207,.166);
        box(n,m.trim,x+s*.222,y+.033,-.827,.132,.046,.016);
      }
    }
    box(n,m.teal,x,2.675,-.656,.357,.031,.026);
  }
  collide(n,walls,facet(w+.063,d+.591));
}

function library(g,m,walls){
  rodBanks(g,m,walls);
  for(const s of [-1,1])for(const z of [6.05,12.80])cubeCabinets(g,m,walls,s,z);
  const catalog=console(g,m,walls,'Archival catalog desk',-3.60,4.98,-Math.PI/2,2.30,1.24);
  for(const x of [-.783,-.568,-.353]){
    box(catalog,m.bronze,x,.954,.116,.175,.111,.319);
    box(catalog,m.teal,x,1.022,.117,.082,.034,.222);
  }
  const cabinet=frame(g,'Optical retrieval drawers',0,16.711);
  box(cabinet,m.charcoal,0,1.177,.06,5.68,2.354,.664);
  for(let i=0;i<5;i++){
    const x=(i-2)*1.101;
    for(let j=0;j<4;j++){
      const y=.492+j*.493;
      box(cabinet,m.wall,x,y,-.321,1.029,.413,.156);
      box(cabinet,m.metal,x,y-.099,-.418,.761,.078,.045);
      box(cabinet,m.teal,x-.232,y+.068,-.413,.125,.049,.024);
    }
  }
  collide(cabinet,walls,facet(5.74,.923));
  for(const s of [-1,1]){
    box(g,m.charcoal,s*2.45,3.463,10.62,.695,.288,5.71);
    box(g,m.luminous,s*2.45,3.304,10.62,.218,.034,5.312);
    box(g,m.teal,s*.793,.008,10.66,.031,.009,5.50);
  }
}

function worktop(g,m,walls,name,x,z,a,w,d){
  const n=frame(g,name,x,z,a);
  slab(n,m.charcoal,facet(w-.109,d-.161,.19),.365,.730);
  slab(n,m.bronze,facet(w,d,.192),.753,.205,.029);
  slab(n,m.cream,facet(w-.124,d-.105,.175),.879,.057,.013);
  box(n,m.ink,0,.916,-.041,w*.732,.028,d*.702);
  for(let i=0;i<3;i++){
    const x=(i-1)*w*.248;
    box(n,i===1?m.bronze:m.metal,x,.976,-.123,w*.172,.102,d*.285);
    box(n,m.charcoal,x,1.036,-.106,w*.114,.050,d*.209);
    box(n,m.teal,x,1.066,-.125,w*.052,.023,d*.129);
  }
  for(const s of [-1,1]){
    box(n,m.teal,s*w*.288,.584,-d/2-.019,w*.139,.038,.018);
  }
  collide(n,walls,facet(w+.084,d+.095));
  return n;
}
function analyser(g,m,walls,x,z,side){
  const n=frame(g,'Peripheral isolation tester',x,z,side*Math.PI/2);
  const w=3.18,d=1.84;
  slab(n,m.charcoal,facet(w,d,.223),.189,.378);
  slab(n,m.bronze,facet(w-.073,d-.081,.183),.414,.170,.029);
  box(n,m.metal,0,.871,.129,w-.192,.756,d-.24);
  face(n,m.charcoal,[[-1.45,1.174],[1.45,1.174],[1.45,2.702],[1.158,2.887],[-1.154,2.887],[-1.45,2.702]],
    -.741,1.391);
  faceplate(n,m.glassDark,0,2.088,-.798,2.433,1.342,.087,.192);
  faceplate(n,m.metal,0,1.342,-.858,2.481,.239,.082);
  for(const s of [-1,1]){
    box(n,m.bronze,s*.853,2.078,-.843,.184,.886,.145);
    box(n,m.teal,s*.855,2.094,-.931,.058,.583,.028);
  }
  for(const [i,x] of [-.418,0,.418].entries()){
    const spindle=put(n,new T.CylinderGeometry(.177,.177,.121,12),m.bronze,x,2.176,-.873);
    spindle.rotation.x=-Math.PI/2;
    const sensor=put(n,new T.CylinderGeometry(.091,.095,.026,12),i===1?m.amber:m.teal,x,2.176,-.950);
    sensor.rotation.x=-Math.PI/2;
    box(n,m.trim,x,1.881,-.862,.132,.030,.024);
  }
  collide(n,walls,facet(w+.104,2.02));
}
function diagnostics(g,m,walls){
  const audit=worktop(g,m,walls,'Peripheral service bench',-4.35,5.30,-Math.PI/2,3.34,1.43);
  display(audit,m,0,1.412,.436,1.531,.479,8);
  const island=worktop(g,m,walls,'Open diagnostic assembly table',1.64,8.84,0,2.72,3.19);
  box(island,m.charcoal,0,1.176,.658,1.627,.482,1.036);
  box(island,m.metal,0,1.411,.644,1.497,.123,.970);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      box(island,i%3===0?m.bronze:m.metal,s*.521,1.498,.286+i*.168,.258,.045,.048);
    }
  }
  analyser(g,m,walls,4.68,13.59,1);
  analyser(g,m,walls,-5.54,12.13,-1);
  const parts=frame(g,'Service instrument drawers',6.08,6.36,Math.PI/2);
  box(parts,m.charcoal,0,1.091,0,4.82,2.182,1.03);
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const x=(i-2)*.915,y=.394+j*.442;
    box(parts,m.metal,x,y,-.555,.858,.347,.114);
    box(parts,m.bronze,x,y-.078,-.619,.538,.075,.038);
    box(parts,i%3?m.teal:m.amber,x-.187,y+.073,-.623,.118,.024,.018);
  }
  collide(parts,walls,facet(4.93,1.31));
  box(g,m.charcoal,1.57,3.384,8.84,3.26,.413,4.72);
  box(g,m.bronze,1.57,3.150,8.84,3.12,.100,4.57);
  box(g,m.luminous,1.57,3.088,8.84,2.654,.030,4.16);
  for(const x of [-.399,4.966]){
    for(let i=0;i<8;i++)box(g,m.brass,x,.008,6.48+i*.612,.049,.009,.338);
  }
}

const rooms={
  control:{
    title:'CPG Control',accent:'amber',furnish:control,
    path:[[0,0],[0,2.77],[-2.86,6.42],[-3.66,9.93],[-4.02,13.69],[0,14.33],
      [3.96,13.69],[3.36,9.71],[2.70,6.48],[0,2.77],[0,0]],
    views:[
      {name:'Processor telemetry desk',point:[-2.86,6.42],target:[-4.72,6.42],pitch:-.09},
      {name:'Three-core monitoring wall',point:[0,14.33],target:[0,16.40],pitch:.108},
    ],
  },
  library:{
    title:'Optical Archive',accent:'teal',furnish:library,
    path:[[0,0],[0,2.62],[-1.68,4.98],[0,6.96],[0,10.68],[0,13.85],[-3.61,14.20],
      [-3.66,7.43],[0,5.98],[0,2.62],[0,0]],
    views:[
      {name:'Archive catalog',point:[-1.68,4.98],target:[-3.60,4.98],pitch:-.139},
      {name:'Isolinear rod shelves',point:[0,10.68],target:[2.41,10.68],pitch:-.056},
    ],
  },
  diagnostics:{
    title:'Peripheral Diagnostics',accent:'teal',furnish:diagnostics,
    path:[[0,0],[0,2.67],[-2.62,5.30],[-1.85,7.10],[-1.85,11.22],[-1.23,14.48],
      [2.11,13.60],[3.81,11.14],[3.83,7.20],[2.28,5.41],[0,3.08],[0,0]],
    views:[
      {name:'Peripheral service bench',point:[-2.62,5.30],target:[-4.35,5.30],pitch:-.11},
      {name:'Isolation tester',point:[2.11,13.60],target:[4.68,13.59],pitch:.047},
    ],
  },
};

function roomFor(kind){
  if(!Object.hasOwn(rooms,kind))throw new RangeError('Unknown processor support room '+kind);
  return rooms[kind];
}

export function processorRoute(kind){
  const {path,views}=roomFor(kind);
  return {path,views};
}

export function processorSupport(m,kind){
  const {title,accent,furnish}=roomFor(kind);
  const g=group(title),walls=[];
  supplyShell(g,m,walls,title.toUpperCase(),m[accent]);
  furnish(g,m,walls);
  // Page 38 places the processors and CPG between Levels 14 and 21. The
  // rooms are fitted, and the status displays face the sealed inboard cores.
  return {mesh:batch(g),walls,...processorRoute(kind)};
}
