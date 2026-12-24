import { CylinderGeometry, MeshStandardMaterial, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { batch, box, group, put, slab } from './parts.js';

const levels = {
  18:['Compute distribution','compute'],
  19:['Core diagnostics','compute'],
  20:['Timing and control','compute'],
  21:['Buffer monitoring','compute'],
  22:['Reference calibration','calibration'],
  23:['Atmospheric analysis','air',35],
  24:['Air sample records','air',35],
  25:['Materials laboratory','lab'],
  26:['Water assay','fluids'],
  27:['Fluid distribution','fluids'],
  28:['Drive diagnostics','mechanical'],
  29:['Actuator diagnostics','mechanical'],
  30:['Atmosphere sampling','air',35],
  31:['Conveyor diagnostics','mechanical'],
  32:['Fluid sampling','fluids'],
  33:['Bearing diagnostics','mechanical'],
  34:['Framework diagnostics','mechanical'],
  35:['Reserve gas samples','air',34],
  36:['Trace gas analysis','air',34],
};

export const instrumentNames = Object.fromEntries(Object.entries(levels).map(([n,[name]]) => [n,name]));

function fixture(g,walls,name,x,z,w,d) {
  const n=group(name);
  n.position.set(x,0,z);
  g.add(n);
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,r=.031;
  walls.push([a,c,b,c,r],[b,c,b,e,r],[b,e,a,e,r],[a,e,a,c,r]);
  return n;
}

function outline(w,d,c=.097) {
  const x=w/2,z=d/2;
  return [[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c]];
}

function bench(g,m,walls,name,x,z,w,d,tone=m.rust) {
  const n=fixture(g,walls,name,x,z,w,d);
  slab(n,m.charcoal,outline(w-.077,d-.089),.128,.256);
  slab(n,tone,outline(w-.112,d-.132),.557,.700);
  slab(n,m.bronze,outline(w,d),.954,.112);
  slab(n,m.metal,outline(w-.073,d-.084),1.045,.068);
  box(n,m.charcoal,0,.594,-d/2+.041,w-.258,.404,.055);
  for (const p of [-.31,-.103,.103,.31]) {
    box(n,m.bronze,p*w,.579,-d/2+.008,w*.162,.245,.026);
    box(n,m.trim,p*w,.607,-d/2-.007,w*.072,.027,.012);
  }
  return n;
}

function display(g,m,x,y,z,w,h,accent=m.teal,mode=0) {
  const panel=group('Recessed instrument display');
  panel.position.set(x,y,z);
  panel.rotation.x=.22;
  g.add(panel);
  box(panel,m.charcoal,0,0,0,w,h,.126);
  box(panel,m.bronze,0,0,-.074,w-.084,h-.078,.043);
  box(panel,m.glassDark,0,0,-.104,w-.159,h-.176,.030);
  for (let i=0;i<7;i++) {
    const u=(i-3)*w*.109;
    const span=h*(.13+((i*3+mode)%5)*.072);
    box(panel,i===mode%7?m.amber:accent,u,-h*.165+span/2,-.125,w*.045,span,.014);
  }
  box(panel,m.trim,0,-h*.240,-.128,w*.688,.015,.011);
  return panel;
}

function cabinet(g,m,walls,name,x,z,w,d,mode,tone=m.teal) {
  const n=fixture(g,walls,name,x,z,w,d);
  box(n,m.charcoal,0,.107,0,w,.214,d);
  box(n,m.wall,0,1.562,.111,w-.09,2.708,d-.255);
  box(n,m.metal,0,2.982,0,w,.202,d);
  const modules=w>4?4:3;
  for (let i=0;i<modules;i++) {
    const span=w/modules,u=(i-(modules-1)/2)*span;
    box(n,m.bronze,u,1.514,-d/2+.117,span-.087,2.514,.185);
    box(n,m.glassDark,u,1.878,-d/2+.015,span-.159,1.217,.056);
    for (let j=0;j<6;j++) {
      box(n,j===(mode+i)%6?tone:m.metal,u,1.483+j*.141,-d/2-.018,span*(.47+.032*(j%3)),.044,.029);
    }
    box(n,m.charcoal,u,.716,-d/2+.026,span-.186,.523,.071);
    box(n,tone,u,.819,-d/2-.015,span*.249,.021,.019);
  }
  return n;
}

function compute(g,m,walls,n) {
  const work=bench(g,m,walls,'Computer support console',-2.72,2.788,5.21,1.692,m.rust);
  for (const [i,x] of [-1.63,0,1.63].entries()) {
    box(work,m.charcoal,x,1.155,.293,.92,.176,.613);
    display(work,m,x,1.684,.325,1.464,1.083,m.teal,n+i);
    for (let j=0;j<4;j++) box(work,j===2?m.amber:m.trim,x+(j-1.5)*.132,1.106,-.380,.077,.020,.057);
  }
  cabinet(g,m,walls,'Faceted control and logic banks',2.93,2.987,4.872,1.511,n);
}

function drum(g,m,x,y,z,r,depth,color=m.bronze) {
  const shape=new CylinderGeometry(r,r,depth,16).rotateX(Math.PI/2);
  return put(g,shape,color,x,y,z);
}

function calibration(g,m,walls) {
  const arm=bench(g,m,walls,'Calibration reference bench',-2.730,2.866,5.35,1.78,m.wall);
  box(arm,m.charcoal,0,1.290,.189,3.851,.402,.836);
  for (const s of [-1,1]) {
    box(arm,m.bronze,s*1.605,2.031,.179,.37,1.843,.774);
    box(arm,m.metal,s*1.574,2.941,.187,.539,.153,.813);
    box(arm,m.amber,s*1.588,2.210,-.223,.116,.519,.038);
  }
  box(arm,m.charcoal,0,2.971,.184,3.19,.211,.808);
  put(arm,new TorusGeometry(.649,.048,6,24),m.bronze,0,2.055,.025);
  put(arm,new TorusGeometry(.374,.018,5,20),m.teal,0,2.055,-.05);
  drum(arm,m.metal,0,2.055,.047,.146,.183,m.metal);
  box(arm,m.luminous,0,2.809,.183,2.939,.032,.491);
  const station=bench(g,m,walls,'Reference console',2.76,2.637,4.46,1.373,m.wall);
  display(station,m,.305,1.465,.309,2.81,.715,m.amber,3);
}

const sampleGeometry=new CylinderGeometry(.0026,.0026,.021,8);
const sampleMaterial=new MeshStandardMaterial({
  name:'Pale glass sample vessels',color:0xa0dfd6,roughness:.33,metalness:.11,
});

function air(g,m,walls,n) {
  const work=bench(g,m,walls,'Air analysis and sample bench',-2.77,2.798,5.30,1.652,m.wall);
  display(work,m,-1.413,1.438,.310,2.192,.662,m.teal,n);
  display(work,m,1.436,1.440,.304,2.107,.669,m.teal,n+2);
  const x=.073,z=-.443;
  box(work,m.bronze,x,1.104,z,1.053,.049,.519);
  box(work,m.charcoal,x,1.139,z,.979,.031,.462);
  for (const s of [-1,1]) {
    box(work,m.metal,x+s*.489,1.158,z,.044,.037,.474);
    box(work,m.bronze,x,1.154,z+s*.229,.960,.039,.041);
  }
  const count=levels[n][2],copies=[];
  for (let i=0;i<count;i++) {
    const u=x+(i%7-3)*.046,d=z+(Math.floor(i/7)-2)*.047;
    copies.push(sampleGeometry.clone().translate(work.position.x+u,1.1645,work.position.z+d));
  }
  for (const u of [-.325,.339]) {
    box(work,m.glassDark,x+u,1.157,z,.176,.015,.153);
    box(work,m.teal,x+u,1.168,z,.112,.011,.032);
  }
  cabinet(g,m,walls,'Sealed sample archives',2.895,2.915,4.876,1.61,n);
  const samples=mergeGeometries(copies,true);
  for (const copy of copies) copy.dispose();
  const result=put(g,samples,sampleMaterial);
  result.name='Nonstandard gas sample vials';
  return result;
}

function lab(g,m,walls) {
  const work=bench(g,m,walls,'Optical materials bench',-2.88,2.826,5.26,1.706,m.wall);
  box(work,m.charcoal,-.588,1.209,-.170,2.151,.238,.991);
  for (const s of [-1,1]) {
    box(work,m.bronze,-.588+s*.888,1.793,.032,.211,1.386,.576);
    box(work,m.teal,-.588+s*.888,1.990,-.269,.043,.412,.026);
  }
  box(work,m.charcoal,-.588,2.465,.020,2.071,.200,.712);
  drum(work,m.bronze,-.588,1.93,.052,.395,.261,m.bronze);
  drum(work,m.metal,-.588,1.93,-.111,.302,.097,m.metal);
  drum(work,m.glassDark,-.588,1.93,-.166,.214,.029,m.glassDark);
  box(work,m.trim,-.588,1.368,.037,.843,.083,.575);
  display(work,m,1.499,1.561,.066,1.349,.589,m.teal,3);
  const samples=bench(g,m,walls,'Sealed materials sample desk',2.89,2.84,4.75,1.67,m.wall);
  for (let i=0;i<6;i++) {
    const x=(i-2.5)*.566;
    box(samples,i%2?m.bronze:m.metal,x,1.244,.084,.424,.286+(i%3)*.047,.564);
    box(samples,m.glassDark,x,1.248,-.204,.315,.128,.033);
  }
}

function fluids(g,m,walls,n) {
  const station=fixture(g,walls,'Closed fluid manifold stand',-2.76,2.883,5.52,1.741);
  box(station,m.charcoal,0,.188,0,5.39,.376,1.724);
  box(station,m.bronze,0,.401,0,5.45,.211,1.635);
  box(station,m.metal,0,1.698,.414,5.31,2.521,.579);
  for (const [i,x] of [-1.73,-.575,.575,1.73].entries()) {
    box(station,m.charcoal,x,1.292,.093,.693,1.519,.855);
    drum(station,m.bronze,x,1.381,-.389,.392,.195,m.bronze);
    drum(station,m.glassDark,x,1.381,-.507,.268,.051,m.glassDark);
    box(station,i%2===n%2?m.amber:m.teal,x,1.378,-.540,.281,.039,.021);
    box(station,m.metal,x,2.346,.172,.211,.525,.871);
  }
  for (const y of [2.594,2.802]) box(station,m.bronze,0,y,.235,4.914,.092,.739);
  const work=bench(g,m,walls,'Fluid inspection controls',2.95,2.815,4.706,1.735,m.wall);
  display(work,m,-.565,1.481,.246,2.556,.718,m.teal,n);
  box(work,m.metal,1.341,1.227,.083,.604,.296,.749);
  box(work,m.glassDark,1.341,1.269,-.299,.483,.151,.031);
}

function mechanical(g,m,walls,n) {
  const n0=fixture(g,walls,'Mechanical inspection fixture',-2.89,2.857,5.36,1.766);
  box(n0,m.charcoal,0,.154,0,5.33,.308,1.747);
  box(n0,m.bronze,0,.438,0,5.315,.272,1.656);
  for (const s of [-1,1]) {
    box(n0,m.charcoal,s*1.56,1.342,.12,.748,1.711,1.50);
    box(n0,m.bronze,s*1.56,1.374,-.659,.612,1.387,.093);
    drum(n0,m.metal,s*1.562,1.567,-.727,.369,.076,m.metal);
    drum(n0,m.charcoal,s*1.562,1.567,-.778,.239,.049,m.charcoal);
  }
  box(n0,m.metal,0,1.555,.13,2.88,.471,.534);
  for (let i=0;i<5;i++) box(n0,m.bronze,(i-2)*.426,1.579,.13,.111,.653,.689);
  box(n0,m.charcoal,0,2.577,.319,4.409,.416,.522);
  for (const s of [-1,1]) box(n0,m.amber,s*1.391,2.370,.078,1.216,.039,.055);
  const work=bench(g,m,walls,'Diagnostic controls and spare housings',2.91,2.803,4.807,1.671,m.rust);
  display(work,m,-.788,1.464,.246,2.34,.717,m.amber,n);
  for (const x of [.728,1.491]) {
    box(work,m.charcoal,x,1.247,.124,.577,.325,.824);
    drum(work,m.metal,x,1.340,-.306,.201,.072,m.metal);
  }
}

const rooms = {
  compute:[compute,'Computer support console','Control and logic banks',[2.92,2.81],.058],
  calibration:[calibration,'Calibration reference bench','Reference console',[2.98,2.70],-.034],
  air:[air,'Nonstandard gas sample tray','Sample archive',[2.93,2.81],.038],
  lab:[lab,'Optical materials bench','Materials sample desk',[2.89,2.64],-.119],
  fluids:[fluids,'Closed fluid manifold','Fluid inspection controls',[2.58,2.63],-.064],
  mechanical:[mechanical,'Mechanical inspection fixture','Diagnostic controls',[2.12,2.64],-.087],
};

function route(family) {
  const [,first,second,target,pitch]=rooms[family];
  const views=[
    family==='air'
      ? {name:first,point:[-2.697,1.24],target:[-2.697,2.355],pitch:-.408}
      : {name:first,point:[-3.58,1.16],target:[-2.92,2.55],pitch:family==='calibration'?.211:.081},
    {name:second,point:[3.43,1.19],target:[...target],pitch},
  ];
  return {path:[[0,1.12],[-5.10,1.10],views[0].point,[.10,1.12],views[1].point,
    [5.09,1.13],[0,1.12]],views};
}

export const instrumentRoute=n=>route(levels[n][1]);

export function shaftInstruments(m,n) {
  if (!Object.hasOwn(levels,n)) throw new RangeError('Unknown shaft instrument room '+n);
  const [name,family]=levels[n],g=group(name),walls=[];
  const samples=rooms[family][0](g,m,walls,Number(n));
  if (samples) samples.removeFromParent();
  const mesh=batch(g);
  if (samples) mesh.add(samples);
  return {mesh,walls,...route(family)};
}
