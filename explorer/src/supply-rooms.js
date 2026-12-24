import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {letters} from './fronts.js';

const half=7.60,depth=17.60,edge=7.375,entry=1.80,soffit=3.77,roof=3.96;
const octagon=(w,d,c)=>[
  [-w/2,-d/2+c],[-w/2+c,-d/2],[w/2-c,-d/2],[w/2,-d/2+c],
  [w/2,d/2-c],[w/2-c,d/2],[-w/2+c,d/2],[-w/2,d/2-c],
];

function place(g,name,x,z,angle=0){
  const n=group(name);
  n.position.set(x,0,z);
  n.rotation.y=angle;
  g.add(n);
  return n;
}
function footprint(g,walls,width,length,r=.044){
  const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
  const points=octagon(width,length,.089).map(([x,z])=>[
    g.position.x+c*x+s*z,g.position.z-s*x+c*z,
  ]);
  for(const [i,a] of points.entries())walls.push([...a,...points[(i+1)%points.length],r]);
}
function beam(g,m,a,b,r=.07,n=8){
  const from=new T.Vector3(...a),to=new T.Vector3(...b),v=to.clone().sub(from);
  const solid=put(g,new T.CylinderGeometry(r,r,v.length(),n),m,...from.addScaledVector(v,.5));
  solid.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
}
function sign(g,m,title,x,z,w,y,angle){
  const board=place(g,title,x,z,angle);
  box(board,m.bronze,0,y,0,w,.322,.082);
  box(board,m.charcoal,0,y,.044,w-.096,.242,.035);
  letters(board,title,m.trim,w-.32,y,.123,.066);
  for(const s of [-1,1])box(board,m.teal,s*(w*.5-.093),y,.069,.030,.111,.013);
}

export function supplyShell(g,m,walls,title,accent,knee=3.139){
  box(g,m.deck,0,-.075,depth/2,2*half,.15,depth);
  box(g,m.deck,0,-.075,-.025,2*entry,.15,.050);
  box(g,m.charcoal,0,(roof+soffit)/2,depth/2,2*half,roof-soffit,depth);
  box(g,m.wall,0,soffit/2,depth-.111,2*half,soffit,.222);
  walls.push([-edge,17.32,edge,17.32,.162]);
  for(const s of [-1,1]){
    box(g,m.wall,s*(half-.107),soffit/2,depth/2,.214,soffit,depth);
    box(g,m.charcoal,s*7.338,.203,depth/2,.167,.406,depth-.039);
    box(g,m.bronze,s*7.242,.448,depth/2,.098,.079,depth-.216);
    box(g,m.bronze,s*7.294,3.259,depth/2,.163,.196,depth-.074);
    walls.push([s*edge,.118,s*edge,17.32,.227]);
    box(g,m.wall,s*(half+entry)/2,soffit/2,.122,half-entry,soffit,.244);
    box(g,m.bronze,s*(entry+.149),1.433,.204,.299,2.866,.408);
    box(g,m.charcoal,s*(entry+.098),1.403,.424,.189,2.806,.077);
    box(g,accent,s*(entry+.115),1.541,.469,.045,1.747,.024);
    walls.push([s*(entry+.109),.182,s*edge,.182,.109]);
    walls.push([s*(entry+.111),.182,s*(entry+.111),.415,.109]);
    box(g,m.brass,s*1.937,.005,8.66,.049,.009,16.44);
    for(const z of [1.94,5.95,9.94,14.02]){
      box(g,accent,s*1.948,.008,z,.087,.008,.248);
      const rib=place(g,'Beveled structural rib',0,z);
      const p=[[7.105,0],[7.443,0],[7.443,3.768],[5.873,3.768],
        [5.873,3.452],[6.675,knee],[7.105,2.425]];
      face(rib,m.charcoal,p.map(([x,y])=>[s*x,y]),-.161,.322);
      face(rib,m.bronze,p.map(([x,y])=>[s*x,y]),-.188,.035);
      box(rib,m.luminous,s*6.502,3.454,0,.617,.034,.212);
      walls.push([s*7.24,z-.16,s*7.24,z+.16,.184]);
    }
  }
  box(g,m.wall,0,3.304,.142,2*entry,.938,.284);
  box(g,m.bronze,0,2.971,.294,3.71,.288,.349);
  box(g,m.charcoal,0,2.866,.478,3.54,.083,.105);
  box(g,m.luminous,0,2.837,.538,3.19,.015,.027);
  sign(g,m,title,0,16.59,4.23,3.276,Math.PI);
  for(const z of [2.04,6.01,9.97,14.07]){
    box(g,m.charcoal,0,3.665,z,11.89,.205,.361);
    box(g,m.metal,0,3.547,z,9.446,.084,.295);
    for(const s of [-1,1]){
      box(g,m.luminous,s*2.007,3.494,z,3.238,.036,.231);
      box(g,accent,s*4.336,3.497,z,.527,.027,.151);
    }
  }
  box(g,m.tile,0,.003,8.53,3.45,.006,16.36);
}

function monitor(g,m,x,y,z,w){
  const panel=group('Inspection readout');
  panel.position.set(x,y,z);
  panel.rotation.x=-.277;
  g.add(panel);
  box(panel,m.charcoal,0,0,0,w,.429,.102);
  box(panel,m.metal,0,0,-.066,w-.081,.355,.056);
  box(panel,m.glassDark,0,.009,-.098,w-.148,.290,.029);
  for(let i=0;i<6;i++){
    const u=(i-2.5)*w*.104;
    box(panel,i%4===2?m.amber:m.teal,u,.027,-.119,w*.060,.086+(i%3)*.020,.012);
    box(panel,m.trim,u,-.082,-.120,w*.054,.015,.013);
  }
}
function bench(g,m,walls,name,x,z,side,accent,width=2.05){
  const n=place(g,name,x,z,side*Math.PI/2),d=.93;
  slab(n,m.charcoal,octagon(width-.134,d-.089,.131),.379,.758);
  slab(n,m.bronze,octagon(width,d,.118),.824,.191,.021);
  slab(n,m.metal,octagon(width-.097,d-.075,.115),.942,.051,.008);
  box(n,m.charcoal,0,.572,-.461,width*.712,.159,.062);
  box(n,accent,0,.598,-.502,width*.424,.029,.021);
  box(n,m.bronze,width*.256,1.011,.108,.312,.128,.319);
  monitor(n,m,width*.256,1.246,.096,.684);
  box(n,m.ink,-width*.218,1.005,-.045,width*.312,.035,.538);
  footprint(n,walls,width+.064,d+.145);
  return n;
}
function crate(g,m,x,y,z,w,h,d,material){
  box(g,material,x,y+h/2,z,w,h,d);
  box(g,m.charcoal,x,y+.064,z,w+.028,.124,d+.033);
  box(g,m.bronze,x,y+h-.044,z,w+.037,.088,d+.044);
  box(g,m.charcoal,x,y+h*.56,z-d/2-.010,w*.42,.127,.028);
  box(g,m.trim,x+.071,y+h*.56,z-d/2-.031,w*.17,.034,.012);
}
function rack(g,m,walls,x,z,side){
  const n=place(g,'Sealed nutrient stock racks',x,z,side*Math.PI/2);
  const run=5.36,d=1.31;
  box(n,m.charcoal,0,.107,0,run,.214,d);
  box(n,m.bronze,0,3.071,0,run,.167,d);
  box(n,m.wall,0,1.589,.578,run-.06,2.824,.132);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.33;
    for(const [j,y] of [.35,1.243,2.097].entries()){
      box(n,m.metal,x,y-.044,0,1.283,.079,d-.077);
      box(n,m.amber,x+.396,y-.013,-.651,.135,.019,.021);
      for(const s of [-1,1])
        crate(n,m,x+s*.281,y,.013,.484,j===1?.441:.571,.893,(i+j)%3?m.wall:m.metal);
    }
  }
  for(let i=0;i<=4;i++)box(n,m.bronze,(i-2)*1.33,1.601,-.602,.118,2.891,.168);
  footprint(n,walls,run+.06,d+.087);
}
function pallet(g,m,walls,x,z,accent){
  const n=place(g,'Staged ingredient pallet',x,z);
  const w=2.10,d=1.68;
  for(const s of [-1,1])box(n,m.charcoal,s*.67,.095,0,.299,.19,d);
  for(let i=0;i<5;i++)box(n,m.metal,0,.184,(i-2)*.297,w,.077,.227);
  for(const s of [-1,1]){
    crate(n,m,s*.469,.221,s*.092,.798,.664,1.178,s===1?m.wall:m.rust);
    box(n,accent,s*.651,.451,-.649,.174,.048,.026);
  }
  footprint(n,walls,w+.059,d+.046);
}
function back(g,m,walls,name,accent){
  const n=place(g,name,0,17.04);
  box(n,m.charcoal,0,1.488,.068,6.74,2.976,.537);
  for(let i=0;i<5;i++){
    const x=(i-2)*1.312;
    box(n,m.bronze,x,1.467,-.240,1.218,2.743,.194);
    box(n,m.glassDark,x,1.621,-.347,.877,1.153,.032);
    for(let j=0;j<5;j++)box(n,j===4?accent:m.metal,x,1.263+j*.162,-.366,.655,.033,.022);
  }
  box(n,m.bronze,0,.391,-.256,6.54,.243,.188);
  footprint(n,walls,6.80,.772);
}

function warehouse(g,m,walls){
  for(const s of [-1,1])for(const z of [6.69,13.04])rack(g,m,walls,s*5.80,z,s);
  pallet(g,m,walls,4.11,4.42,m.amber);
  pallet(g,m,walls,-3.95,12.88,m.amber);
  bench(g,m,walls,'Nutrient intake inspection',-3.53,4.68,-1,m.amber);
  bench(g,m,walls,'Nutrient allotment inspection',3.69,12.49,1,m.amber);
  back(g,m,walls,'Nutrient inventory cabinets',m.amber);
}
function pumpSkid(g,m,walls,side){
  const n=place(g,'Transfer-pump skid',side*4.745,10.52,side*Math.PI/2);
  const w=6.26,d=2.18;
  slab(n,m.charcoal,octagon(w,d,.265),.115,.230);
  box(n,m.bronze,0,.273,0,w-.041,.132,d-.092);
  for(const x of [-1.73,0,1.73]){
    box(n,m.charcoal,x,.646,.08,1.155,.693,1.405);
    box(n,m.metal,x,.829,.07,1.088,.487,1.31);
    beam(n,m.bronze,[x,.956,-.575],[x,.956,.447],.386,12);
    beam(n,m.charcoal,[x,.956,-.638],[x,.956,-.531],.421,12);
    beam(n,m.metal,[x,.956,-.647],[x,.956,-.579],.266,12);
    box(n,m.rust,x,.712,.601,.619,.914,.351);
    for(const s of [-1,1]){
      beam(n,m.metal,[x+s*.489,1.047,-.211],[x+s*.489,1.812,-.211],.091);
      box(n,m.teal,x+s*.475,1.171,-.421,.079,.056,.138);
    }
  }
  for(const [y,z] of [[1.66,-.721],[1.91,-.237],[2.20,.476]]){
    beam(n,m.metal,[-2.876,y,z],[2.864,y,z],.124,10);
    for(const x of [-2.59,-.873,.869,2.55]){
      beam(n,m.bronze,[x-.077,y,z],[x+.077,y,z],.161,10);
    }
  }
  footprint(n,walls,w+.085,d+.081);
}
function pump(g,m,walls){
  for(const s of [-1,1]){
    pumpSkid(g,m,walls,s);
    bench(g,m,walls,s<0?'Blend pump inspection':'Transfer pump inspection',
      s*3.21,s<0?4.71:13.31,s,m.teal);
  }
  for(const z of [10.99,14.82]){
    for(const y of [3.289,3.542]){
      beam(g,m.metal,[-5.57,y,z],[5.57,y,z],.102,10);
      for(const x of [-3.17,0,3.17])beam(g,m.bronze,[x-.16,y,z],[x+.16,y,z],.146,10);
    }
  }
  back(g,m,walls,'Fluid routing valves',m.teal);
}
function fan(g,m,walls,side,z){
  const n=place(g,'Faceted air-handling cabinet',side*5.36,z,side*Math.PI/2);
  const w=3.51,d=1.64;
  box(n,m.charcoal,0,1.492,.057,w,2.984,d-.097);
  face(n,m.bronze,octagon(w-.148,2.554,.265).map(([x,y])=>[x,y+1.544]),-.807,.090);
  face(n,m.wall,octagon(w-.314,2.328,.234).map(([x,y])=>[x,y+1.544]),-.843,.036);
  const round=(mat,r,depth,z)=>put(n,new T.CylinderGeometry(r,r,depth,16),mat,-.435,1.572,z)
    .rotateX(Math.PI/2);
  round(m.charcoal,.928,.102,-.868);
  const guard=put(n,new T.TorusGeometry(.832,.044,5,18),m.metal,-.435,1.572,-.929);
  guard.scale.z=.75;
  for(let i=0;i<8;i++){
    const t=i*Math.PI/4;
    const blade=box(n,m.bronze,-.435+Math.cos(t)*.428,1.572+Math.sin(t)*.428,-.939,.549,.126,.052);
    blade.rotation.z=t+.329;
  }
  round(m.metal,.189,.086,-.965);
  for(let i=0;i<9;i++)box(n,m.charcoal,1.043,1.115+i*.117,-.882,.568,.048,.063);
  box(n,m.teal,1.044,2.276,-.917,.224,.038,.027);
  box(n,m.metal,.821,3.21,.071,1.118,.412,1.120);
  footprint(n,walls,w+.092,1.96);
}
function air(g,m,walls){
  for(const s of [-1,1]){
    fan(g,m,walls,s,7.698);
    fan(g,m,walls,s,12.782);
    bench(g,m,walls,s<0?'Air intake inspection':'Mixing plenum inspection',
      s*3.23,s<0?4.66:13.11,s,m.teal);
  }
  for(const z of [8.55,13.63]){
    box(g,m.charcoal,0,3.535,z,11.793,.444,.851);
    box(g,m.metal,0,3.439,z,11.48,.306,.747);
    box(g,m.bronze,0,3.268,z,11.36,.077,.548);
    for(const x of [-2.5,0,2.5])box(g,m.teal,x,3.215,z,.347,.038,.078);
  }
  back(g,m,walls,'Return-air grille',m.teal);
}
function conveyor(g,m,walls,x,z,side,w,d){
  const n=place(g,'Nutrient sorting roller line',x,z,side*Math.PI/2);
  slab(n,m.charcoal,octagon(w,d,.168),.138,.276);
  box(n,m.rust,0,.519,0,w-.151,.397,d-.147);
  for(const s of [-1,1]){
    box(n,m.bronze,0,.733,s*(d/2-.112),w,.173,.196);
    box(n,m.amber,0,.822,s*(d/2-.083),w-.416,.035,.039);
    box(n,m.charcoal,-.386,1.394,s*.786,.298,1.561,.216);
  }
  for(let i=0;i<17;i++){
    const u=(i-8)*(w-.42)/17;
    beam(n,m.metal,[u,.756,-d/2+.109],[u,.756,d/2-.109],.075,8);
  }
  box(n,m.bronze,-.386,2.229,0,.395,.312,d-.044);
  box(n,m.luminous,-.386,2.038,0,.205,.075,d-.431);
  crate(n,m,w*.274,.834,.027,.839,.421,.966,m.wall);
  footprint(n,walls,w+.063,d+.042);
}
function sorting(g,m,walls){
  conveyor(g,m,walls,4.46,7.47,1,5.88,1.91);
  conveyor(g,m,walls,-4.68,10.40,-1,4.96,1.86);
  bench(g,m,walls,'Sorting intake inspection',-3.45,4.68,-1,m.amber);
  bench(g,m,walls,'Sorting dispatch inspection',3.66,12.62,1,m.amber);
  pallet(g,m,walls,-4.33,14.55,m.amber);
  pallet(g,m,walls,5.47,14.44,m.amber);
  back(g,m,walls,'Sorted load dispatch cabinets',m.amber);
}

const rooms={
  warehouse:['Nutrient warehouse','NUTRIENT WAREHOUSE','amber',warehouse,[
    {name:'Nutrient intake',point:[-1.76,4.68],target:[-3.53,4.68],pitch:-.126},
    {name:'Nutrient allotment',point:[1.78,12.49],target:[3.69,12.49],pitch:-.135},
  ]],
  pump:['Fluid mixing and pumps','FLUID MIXING','teal',pump,[
    {name:'Blend pump station',point:[-1.64,4.71],target:[-3.21,4.71],pitch:-.126},
    {name:'Transfer pump station',point:[1.65,13.31],target:[3.21,13.31],pitch:-.126},
  ]],
  air:['Atmospheric handling','AIR HANDLING','teal',air,[
    {name:'Intake monitoring station',point:[-1.64,4.66],target:[-3.23,4.66],pitch:-.121},
    {name:'Mixing plenum station',point:[1.65,13.11],target:[3.23,13.11],pitch:-.107},
  ]],
  sorting:['Nutrient sorting and dispatch','SORTING AND DISPATCH','amber',sorting,[
    {name:'Sorting intake',point:[-1.76,4.68],target:[-3.45,4.68],pitch:-.131},
    {name:'Dispatch inspection',point:[1.77,12.62],target:[3.66,12.62],pitch:-.143},
  ]],
};

export function supplyRoom(m,kind){
  if(!Object.hasOwn(rooms,kind))throw new RangeError('Unknown supply room '+kind);
  const [name,title,tone,furnish]=rooms[kind];
  const g=group(name),walls=[];
  supplyShell(g,m,walls,title,m[tone]);
  furnish(g,m,walls);
  return {mesh:batch(g),walls,...supplyRoute(kind)};
}

export function supplyRoute(kind){
  const views=rooms[kind][4];
  // The manual names nutrient warehouses, fluid mixing and atmospheric
  // handling. These layouts and the sorting stations are architectural fits.
  const path=[[0,0],[0,2.49],views[0].point,[-1.72,8.67],[-1.70,13.85],
    [0,15.31],views[1].point,[1.72,7.72],[1.56,4.42],[0,2.49],[0,0]];
  return {path,views};
}
