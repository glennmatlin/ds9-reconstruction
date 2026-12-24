import { CylinderGeometry } from 'three';
import { batch, box, group, put, slab } from './parts.js';

const half = 6.5, depth = 14.60, roof = 3.25, soffit = 3.07;
const entry = 1.60, sideWall = 6.385, rear = 14.485;

function outline(x, z, width, length, cut = .11) {
  const a = x - width / 2, b = x + width / 2, p = z - length / 2, q = z + length / 2;
  return [[a+cut,p],[b-cut,p],[b,p+cut],[b,q-cut],[b-cut,q],[a+cut,q],[a,q-cut],[a,p+cut]];
}

function closed(walls, plan, r = .028) {
  for (const [i,a] of plan.entries()) walls.push([...a,...plan[(i+1)%plan.length],r]);
}

function shell(g, m, walls, tone) {
  box(g,m.deck,0,-.075,depth/2,half*2,.15,depth);
  box(g,m.charcoal,0,(roof+soffit)/2,depth/2,half*2,roof-soffit,depth);
  box(g,m.wall,0,soffit/2,rear,2*half,soffit,.23);
  walls.push([-sideWall,rear,sideWall,rear,.155]);
  for (const s of [-1,1]) {
    box(g,m.wall,s*sideWall,soffit/2,depth/2,.23,soffit,depth);
    box(g,m.charcoal,s*(sideWall-.16),.134,depth/2,.126,.268,depth-.025);
    box(g,m.bronze,s*(sideWall-.22),.315,depth/2,.081,.107,depth-.16);
    box(g,tone,s*(sideWall-.124),2.572,depth/2,.037,.089,depth-.225);
    walls.push([s*sideWall,.11,s*sideWall,rear,.268]);
    box(g,m.wall,s*(half+entry)/2,soffit/2,.105,half-entry,soffit,.210);
    box(g,m.bronze,s*(entry+.136),1.335,.121,.272,2.67,.242);
    box(g,m.metal,s*(entry+.047),1.346,.251,.089,2.632,.064);
    box(g,tone,s*(entry+.162),1.782,.283,.037,.549,.024);
    walls.push([s*entry,.12,s*sideWall,.12,.099]);
    walls.push([s*entry,.12,s*entry,.296,.057]);
    for (const z of [2.51,6.44,10.38,13.67]) {
      box(g,m.charcoal,s*6.259,1.495,z,.266,2.99,.236);
      box(g,m.metal,s*6.090,1.481,z,.074,2.962,.133);
      box(g,m.bronze,s*6.043,2.737,z,.101,.315,.33);
    }
    box(g,m.brass,s*1.71,.004,7.16,.067,.008,13.92);
    for (const z of [.692,4.59,8.68,12.65]) box(g,m.ink,s*1.81,.005,z,.21,.01,.055);
  }
  box(g,m.charcoal,0,(2.67+soffit)/2,.112,2*entry,soffit-2.67,.223);
  box(g,m.bronze,0,2.781,.197,2*entry+.472,.204,.230);
  box(g,m.metal,0,2.728,.318,2*entry-.13,.072,.054);
  for (const z of [2.02,5.38,8.81,12.22]) {
    box(g,m.charcoal,0,2.988,z,12.64,.164,.283);
    box(g,m.bronze,0,2.889,z,10.72,.072,.204);
    for (const s of [-1,1]) {
      box(g,m.luminous,s*2.285,2.839,z,3.04,.037,.102);
      box(g,tone,s*4.88,2.852,z,.933,.031,.074);
    }
  }
}

function crate(g, m, x, y, z, width, height, length, color) {
  box(g,color,x,y+height/2,z,width,height,length);
  box(g,m.bronze,x,y+height-.061,z,width+.026,.122,length+.034);
  for (const s of [-1,1]) {
    const a = x+s*(width/2-.103);
    box(g,m.charcoal,a,y+height/2,z,.076,height+.025,length+.036);
    box(g,m.metal,a,y+height-.065,z,.109,.043,length+.048);
  }
  box(g,m.charcoal,x+width*.12,y+height*.53,z-length/2-.009,width*.32,.082,.027);
  box(g,m.trim,x+width*.18,y+height*.67,z-length/2-.031,width*.161,.033,.015);
}

function staging(g, m, walls, x, z, width, length, compact = false) {
  closed(walls,outline(x,z,width,length,.085));
  const pallet = group('Pallet runners and sealed loads');
  g.add(pallet);
  for (const u of [-.31,0,.31]) box(pallet,m.charcoal,x+width*u,.057,z,width*.13,.114,length);
  for (let i=0;i<5;i++) box(pallet,m.metal,x,.137,z+(i-2)*length*.186,width,.056,length*.108);
  for (const s of [-1,1]) {
    crate(pallet,m,x+s*width*.232,.166,z+s*.075,width*.402,compact?.56:.79,length*.74,s<0?m.rust:m.wall);
  }
  if (!compact) crate(pallet,m,x+.121,.963,z+.012,width*.507,.49,length*.467,m.metal);
}

function status(g, m, x, y, z, angle = 0) {
  const panel = group('Freight equipment display');
  panel.position.set(x,y,z);
  panel.rotation.set(-.26,angle,0,'YXZ');
  g.add(panel);
  box(panel,m.metal,0,0,0,.62,.41,.135);
  box(panel,m.glassDark,0,0,.075,.537,.323,.027);
  for (const [i,width] of [.333,.309,.226,.355].entries()) {
    box(panel,i===1?m.amber:m.teal,-.201+width/2,.097-i*.062,.093,width,.021,.015);
  }
}

function inspection(g, m, walls, x, z, chilled = false) {
  const plan = outline(x,z,2.15,2.55,.15);
  closed(walls,plan);
  slab(g,m.charcoal,plan,.101,.202);
  slab(g,chilled?m.metal:m.rust,outline(x,z,2.02,2.40,.14),.52,.66);
  slab(g,m.bronze,plan,.884,.090);
  slab(g,m.metal,outline(x,z,2.08,2.51,.15),.972,.114);
  box(g,m.charcoal,x-1.050,.53,z,.072,.37,1.95);
  box(g,m.amber,x-1.093,.703,z,.026,.046,1.62);
  box(g,m.charcoal,x-.369,1.049,z+.238,1.193,.039,1.592);
  for (const dz of [-.68,.79]) box(g,m.brass,x-.369,1.071,z+dz,1.13,.013,.047);
  box(g,m.charcoal,x+.719,1.139,z+.823,.355,.211,.382);
  status(g,m,x+.695,1.40,z+.817,-Math.PI/2);
  crate(g,m,x+.381,1.036,z-.456,.783,.401,.622,chilled?m.metal:m.cream);
}

const roller = new CylinderGeometry(.064,.064,1.70,10).rotateZ(Math.PI/2);

function dispatch(g, m, walls) {
  const x=3.764,z=9.75;
  closed(walls,outline(x,z,2.335,3.70,.16));
  slab(g,m.charcoal,outline(x,z,2.17,3.56,.12),.161,.322);
  slab(g,m.rust,outline(x,z,2.26,3.61,.13),.510,.37);
  for (const s of [-1,1]) {
    box(g,m.bronze,x+s*1.021,.788,z,.178,.26,3.66);
    box(g,m.amber,x+s*1.078,.924,z,.057,.033,3.31);
  }
  for (let i=0;i<13;i++) put(g,roller,m.metal,x,.794,z+(i-6)*.264);
  for (const dz of [-1.61,1.61]) box(g,m.metal,x,.781,z+dz,1.87,.123,.218);
  crate(g,m,x,.860,z+.43,1.25,.488,1.18,m.wall);
  box(g,m.charcoal,x+1.011,.687,z-1.28,.248,.354,.271);
  status(g,m,x+1.012,1.13,z-1.26,Math.PI);
}

function rearPanels(g, m, walls, chilled) {
  const width = chilled?4.46:5.85;
  closed(walls,outline(0,14.21,width+.06,.35,.06));
  box(g,m.charcoal,0,1.419,14.24,width,2.838,.287);
  const count = chilled?6:5;
  for (let i=0;i<count;i++) {
    const w=width/count, x=(i+(1-count)/2)*w;
    box(g,chilled?m.metal:m.rust,x,1.344,14.07,w-.074,2.66,.092);
    box(g,m.bronze,x,2.619,14.012,w-.167,.103,.024);
    if (chilled) for (let row=0;row<7;row++) box(g,m.charcoal,x,1.614+row*.112,14.009,w-.178,.044,.051);
    else for (const y of [.81,1.86]) box(g,m.metal,x,y,14.011,w-.198,.048,.038);
  }
  box(g,chilled?m.teal:m.amber,0,2.755,14.059,width-.18,.036,.037);
}

function receiving(g, m, walls) {
  inspection(g,m,walls,3.768,3.37);
  dispatch(g,m,walls);
  staging(g,m,walls,-3.923,4.91,2.37,2.21);
  staging(g,m,walls,-4.144,8.24,2.59,2.37);
  staging(g,m,walls,-4.564,11.88,2.24,2.04,true);
  staging(g,m,walls,4.616,13.00,2.17,1.80,true);
  rearPanels(g,m,walls,false);
  box(g,m.tile,0,.003,7.11,3.24,.006,13.42);
  for (const z of [2.49,10.86,12.32]) {
    for (const s of [-1,1]) box(g,m.cream,s*.53,.006,z,.72,.007,.049).rotation.y=s*.59;
  }
  return receivingRoutes.receiving;
}

function grille(g, m, walls, a, b, shutter = false) {
  const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
  const unit = group(shutter?'Locked merchant cage leaf':'Merchant cage partition');
  unit.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  unit.rotation.y = -Math.atan2(b[1]-a[1],b[0]-a[0]);
  g.add(unit);
  const n = Math.ceil(length/.23);
  for (let i=0;i<=n;i++) {
    const x=(i/n-.5)*length;
    box(unit,i===0||i===n?m.bronze:m.metal,x,1.312,0,i===0||i===n?.126:.032,2.616,i===0||i===n?.17:.046);
  }
  for (const y of [.17,.86,1.74,2.58]) box(unit,y===.86?m.metal:m.bronze,0,y,0,length+.092,.064,.129);
  if (shutter) {
    box(unit,m.charcoal,0,.468,0,length-.24,.58,.084);
    const latch = Math.min(.69,length*.34);
    box(unit,m.bronze,latch,1.275,0,.306,.366,.181);
    box(unit,m.glassDark,latch,1.293,-.104,.226,.182,.039);
    box(unit,m.amber,latch,1.293,-.127,.109,.022,.021);
  }
  walls.push([...a,...b,.113]);
}

function leased(g, m, walls) {
  const edge=2.10, end=6.075;
  for (const s of [-1,1]) {
    const a=s*edge,b=s*end;
    for (const z of [2.42,5.52,8.70]) grille(g,m,walls,[a,z],[b,z]);
    for (const [low,high] of [[2.42,5.52],[5.52,8.70]]) grille(g,m,walls,[a,low],[a,high],true);
    staging(g,m,walls,s*4.528,3.97,2.41,1.97);
    staging(g,m,walls,s*4.31,7.02,2.17,2.02,true);
  }
  staging(g,m,walls,-4.13,11.60,2.24,2.61);
  // The rear inspection pen is open to the aisle.
  for (const z of [9.49,13.70]) grille(g,m,walls,[edge,z],[end,z]);
  grille(g,m,walls,[edge,9.49],[edge,10.84]);
  grille(g,m,walls,[edge,12.71],[edge,13.70]);
  box(g,m.bronze,edge,2.525,11.775,.184,.17,1.87);
  box(g,m.amber,edge-.124,2.568,11.775,.043,.048,1.67);
  staging(g,m,walls,5.238,11.75,1.22,1.67,true);
  box(g,m.tile,0,.003,7.264,3.14,.006,13.388);
  return receivingRoutes.leased;
}

function chillDoor(g, m, walls) {
  const z=4.12, gap=1.57;
  for (const s of [-1,1]) {
    const x=s*(gap+half)/2;
    box(g,m.metal,x,soffit/2,z,half-gap,soffit,.299);
    box(g,m.charcoal,s*(gap+.113),1.294,z,.226,2.589,.399);
    box(g,m.bronze,s*(gap+.093),1.323,z+.221,.179,2.646,.073);
    box(g,m.teal,s*(gap+.078),1.363,z-.210,.060,.627,.032);
    box(g,m.charcoal,s*(gap+.704),1.574,z-.162,.312,.564,.177);
    box(g,m.teal,s*(gap+.704),1.686,z-.265,.177,.021,.035);
    walls.push([s*gap,z,s*sideWall,z,.189]);
  }
  box(g,m.charcoal,0,2.790,z,2*gap,.554,.368);
  box(g,m.metal,0,2.702,z-.205,2*gap-.104,.109,.095);
  for (let i=0;i<12;i++) {
    box(g,m.charcoal,(i-5.5)*.205,2.608,z+.207,.144,.176,.054);
  }
}

function coldRack(g, m, walls, side) {
  const x=side*4.96,z=8.68,length=5.76;
  closed(walls,outline(x,z,1.91,length));
  box(g,m.charcoal,x,.145,z,1.889,.29,length);
  box(g,m.metal,x+side*.875,1.426,z,.143,2.626,length);
  box(g,m.bronze,x,2.713,z,1.91,.184,length);
  box(g,m.teal,x-side*.809,2.632,z,.047,.048,length-.23);
  for (let bay=0;bay<4;bay++) {
    const d = z+(bay-1.5)*length/4;
    if (bay%3===1) {
      box(g,m.wall,x,1.546,d,1.619,2.126,length/4-.107);
      box(g,m.charcoal,x-side*.842,1.504,d,.118,1.98,1.096);
      box(g,m.metal,x-side*.918,1.619,d+.27,.033,.653,.108);
      box(g,m.teal,x-side*.911,2.203,d-.131,.036,.033,.205);
    } else {
      for (const y of [.531,1.260,1.962]) {
        box(g,m.metal,x,y,d,1.743,.086,length/4-.070);
        for (const s of [-1,1]) crate(g,m,x+side*.159,y+.050,d+s*.303,1.020,.358,.462,s<0?m.trim:m.metal);
      }
    }
  }
  for (let i=0;i<=4;i++) {
    const d=z+(i/4-.5)*(length-.105);
    box(g,m.bronze,x-side*.866,1.435,d,.156,2.576,.089);
  }
}

function chilled(g, m, walls) {
  inspection(g,m,walls,-3.783,2.125,true);
  staging(g,m,walls,4.25,2.13,2.49,1.87,true);
  chillDoor(g,m,walls);
  coldRack(g,m,walls,-1);
  coldRack(g,m,walls,1);
  inspection(g,m,walls,3.099,12.767,true);
  rearPanels(g,m,walls,true);
  box(g,m.tile,0,.003,9.31,7.79,.006,10.35);
  for (const s of [-1,1]) {
    box(g,m.charcoal,s*2.29,2.819,9.32,.503,.322,9.31);
    box(g,m.metal,s*2.29,2.651,9.32,.353,.048,9.25);
    for (const z of [5.75,8.22,10.72,12.83]) {
      box(g,m.teal,s*2.29,2.620,z,.087,.025,.182);
    }
  }
  return receivingRoutes.chilled;
}

export const receivingRoutes={
  receiving:{
    path:[[0,0],[0,2.58],[-1.92,4.26],[-1.95,8.25],[-2.07,11.68],[0,12.86],
      [1.92,11.54],[1.92,8.79],[1.78,6.44],[0,2.58],[0,0]],
    views:[
      {name:'Merchant receiving',point:[0,2.58],target:[3.82,3.29],pitch:-.174},
      {name:'Freight staging',point:[-2.07,11.68],target:[-4.27,8.37],pitch:-.092},
      {name:'Roller dispatch bed',point:[1.92,8.79],target:[3.79,10.22],pitch:-.156},
    ],
  },
  leased:{
    path:[[0,0],[0,2.01],[.02,4.33],[-.19,8.35],[-.83,11.82],[0,13.06],
      [1.11,12.02],[1.16,11.73],[3.62,11.73],[1.16,11.73],[.12,8.92],[0,4.33],[0,0]],
    views:[
      {name:'Leased merchant cages',point:[.02,4.33],target:[-2.1,5.64],pitch:-.018},
      {name:'Merchant inspection pen',point:[1.16,11.73],target:[5.24,11.75],pitch:-.233},
      {name:'Inside the inspection pen',point:[3.62,11.73],target:[.10,10.98],pitch:.038},
    ],
  },
  chilled:{
    path:[[0,0],[0,2.45],[0,4.77],[-1.74,6.46],[-2.10,9.32],[-1.62,12.55],
      [-.42,12.71],[1.35,11.09],[1.64,8.47],[1.53,6.24],[0,4.66],[0,2.45],[0,0]],
    views:[
      {name:'Chilled store threshold',point:[0,4.77],target:[0,12.79],pitch:.086},
      {name:'Chilled merchant racks',point:[-2.10,9.32],target:[-4.97,8.72],pitch:-.099},
      {name:'Cooling plenum',point:[-.42,12.71],target:[0,14.05],pitch:.087},
    ],
  },
};

const rooms = {
  receiving: ['Commercial receiving and distribution',receiving,'amber'],
  leased: ['Leased merchant storage',leased,'amber'],
  chilled: ['Chilled merchant store',chilled,'teal'],
};

export function commercialReceiving(m, kind) {
  const [name,furnish,tone] = rooms[kind];
  const g = group(name), walls=[];
  shell(g,m,walls,m[tone]);
  const route = furnish(g,m,walls);
  return {mesh:batch(g),walls,...route};
}
