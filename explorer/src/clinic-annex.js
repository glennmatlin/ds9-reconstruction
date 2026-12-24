import { CylinderGeometry,MeshStandardMaterial,TorusGeometry } from 'three';
import { box,group,put,slab } from './parts.js';
import { letters } from './fronts.js';
import { clinicBed,clinicConsole,clinicLamp } from './infirmary.js';
import { clinicGate } from './clinic-visit.js';

const [inner,outer]=clinicGate;
export const clinicOutline=[outer,[-17.56,2.06],[-26.79,2.06],[-27.68,2.69],
  [-27.68,4.61],[-26.95,4.78],[-25.40,5.14],[-24.30,5.38],[-22.95,5.65],[-19.14,6.35],
  [-18.46,6.04],[-17.31,4.61],inner];
const privacy=new MeshStandardMaterial({name:'Blue medical privacy glass',color:0x75a9b1,
  transparent:true,opacity:.25,depthWrite:false,side:2,roughness:.31});
const floorBlue=new MeshStandardMaterial({name:'Infirmary slate floor',color:0x536675,roughness:.83});
const clean=new MeshStandardMaterial({name:'Infirmary ceramic panels',color:0xb5baba,roughness:.73,metalness:.10});

function beam(g,m,[x,z],[u,v],y,h,d){
  const bar=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),h,d);
  bar.rotation.y=-Math.atan2(v-z,u-x);
}

function chamfer(x,z,w,d,c){
  const a=x-w/2,b=x+w/2,n=z-d/2,f=z+d/2;
  return [[a+c,n],[b-c,n],[b,n+c],[b,f-c],[b-c,f],[a+c,f],[a,f-c],[a,n+c]];
}

function footprint(wall,x,z,w,d){
  const p=chamfer(x,z,w,d,.070);
  for(const [i,a] of p.entries())wall(...a,...p[(i+1)%p.length],.035);
}

function opening(g,m,a,b,label){
  const node=group(label);
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]);
  node.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  node.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  g.add(node);
  box(node,m.metal,0,2.712,0,w+.20,.332,.226);
  box(node,m.charcoal,0,2.805,-.122,w-.082,.253,.037);
  const sign=group(label+' lettering');
  sign.position.z=-.145;sign.rotation.y=Math.PI;node.add(sign);
  letters(sign,label,m.luminous,w-.210,2.806,.116,0);
  for(const s of [-1,1]){
    box(node,m.bronze,s*(w/2+.019),1.253,0,.144,2.506,.227);
    box(node,clean,s*(w/2-.016),1.38,0,.071,2.10,.244);
    const trim=box(node,m.teal,s*(w/2-.055),1.46,-.102,.020,1.63,.025);
    trim.rotation.z=-s*.008;
    box(node,m.metal,s*(w/2-.066),2.426,0,.127,.344,.227).rotation.z=-s*.617;
  }
  box(node,m.trim,0,.004,0,w-.07,.008,.181);
}

function ring(g,m){
  const frame=group('Octagonal surgical ceiling frame');
  g.add(frame);
  const outline=chamfer(-21.23,4.017,5.15,2.80,.54);
  for(const [i,a] of outline.entries()){
    const b=outline[(i+1)%outline.length];
    beam(frame,m.charcoal,a,b,2.838,.295,.333);
    beam(frame,clean,a,b,2.669,.112,.274);
    beam(frame,m.bronze,a,b,2.609,.039,.243);
    const ends=[.12,.88].map(t=>a.map((v,j)=>v+(b[j]-v)*t));
    beam(frame,m.luminous,...ends,2.579,.025,.067);
    box(frame,m.metal,a[0],2.72,a[1],.29,.260,.29);
  }
  for(const [a,b] of [
    [[-23.05,4.13],[-22.36,4.64]],[[-19.04,4.15],[-19.78,4.64]],
    [[-22.66,5.55],[-21.95,5.29]],[[-19.92,5.55],[-20.22,5.29]],
  ])beam(frame,m.bronze,a,b,2.818,.104,.144);
  const raft=chamfer(-20.87,4.767,1.86,1.35,.254);
  slab(frame,m.metal,raft,2.835,.175);
  slab(frame,m.charcoal,chamfer(-20.87,4.767,1.66,1.12,.208),2.726,.076);
  for(const x of [-21.31,-20.43]){
    put(frame,new CylinderGeometry(.176,.176,.12,20),m.metal,x,2.667,4.767);
    put(frame,new CylinderGeometry(.116,.129,.054,20),m.luminous,x,2.594,4.767);
  }
  for(const z of [4.49,5.24])box(frame,m.luminous,-20.87,2.682,z,1.07,.024,.076);
}

function isolation(g,m,wall){
  const node=group('Intensive-care observation divider');
  g.add(node);
  const x=-21.76,a=2.061,b=2.994,z=(a+b)/2;
  wall(x,a,x,b,.093);
  box(node,m.charcoal,x,.191,z,.181,.382,b-a);
  box(node,m.bronze,x,.414,z,.201,.065,b-a);
  box(node,privacy,x,1.441,z,.046,1.914,b-a-.118);
  box(node,m.metal,x,2.460,z,.143,.160,b-a);
  box(node,m.metal,x,2.797,z,.104,.101,b-a);
  for(const d of [a,b]){
    box(node,clean,x,1.538,d,.191,3.076,.133);
    box(node,m.teal,x+.099,1.721,d,.022,1.23,.034);
  }
  const title=group('Intensive care');
  title.position.set(-23.13,0,3.38);
  g.add(title);
  box(title,m.bronze,0,2.638,0,1.537,.312,.176);
  box(title,m.charcoal,0,2.633,.094,1.396,.221,.026);
  letters(title,'INTENSIVE CARE',m.luminous,1.281,2.627,.094,.111);
}

function instrument(g,m,x,z){
  box(g,m.charcoal,x,.156,z,2.22,.312,.732);
  box(g,clean,x,.558,z,2.24,.710,.663);
  slab(g,m.metal,chamfer(x,z,2.32,.790,.09),.938,.096);
  for(const u of [-.692,0,.692]){
    box(g,m.bronze,x+u,.593,z+.336,.592,.537,.026);
    box(g,m.trim,x+u,.694,z+.358,.196,.036,.023);
  }
}

function lab(g,m,wall){
  const node=group('Diagnostic and research center');
  g.add(node);
  const x=-26.07,z=2.61;
  footprint(wall,x,z,2.34,.82);
  instrument(node,m,x,z);
  box(node,m.charcoal,x,1.63,z-.204,2.13,.885,.209);
  box(node,m.metal,x,1.64,z-.081,1.96,.766,.048);
  box(node,m.glassDark,x,1.64,z-.050,1.84,.645,.027);
  for(const [i,u] of [-.70,-.50,-.30,-.1,.1,.3,.5,.7].entries()){
    const h=.074+((i*3)%6)*.039;
    box(node,i===4?m.amber:m.teal,x+u,1.48+h/2,z-.029,.111,h,.014);
  }
  for(const d of [-.08,.11,.31])box(node,m.trim,x,1.662+d*.64,z-.027,1.68,.012,.009);
  for(const [i,u] of [-.81,-.59,-.37,.54,.76].entries()){
    put(node,new CylinderGeometry(.058,.057,.129,10),i%2?m.trim:m.teal,x+u,1.056,z+.162);
    put(node,new CylinderGeometry(.058,.058,.034,10),m.metal,x+u,1.139,z+.162);
  }

  const benchX=-25.56,benchZ=4.543;
  footprint(wall,benchX,benchZ,1.515,.63);
  box(node,clean,benchX,.464,benchZ,1.457,.928,.566);
  slab(node,m.trim,chamfer(benchX,benchZ,1.491,.610,.09),.952,.080);
  for(const u of [-.517,-.172,.172,.517]){
    box(node,m.bronze,benchX+u,.558,benchZ-.292,.299,.361,.037);
    box(node,m.metal,benchX+u,.615,benchZ-.317,.203,.028,.023);
  }
  const reader=group('Lab optical reader');
  reader.position.set(benchX-.32,0,benchZ);reader.rotation.y=Math.PI;node.add(reader);
  box(reader,m.charcoal,0,1.044,0,.668,.107,.414);
  box(reader,m.metal,0,1.27,-.102,.462,.472,.239);
  put(reader,new TorusGeometry(.109,.028,7,20),m.bronze,0,1.365,.043);
  box(reader,m.glassDark,0,1.365,.035,.196,.166,.027);
  box(reader,m.teal,0,1.362,.056,.091,.032,.017);
  box(node,m.glassDark,benchX+.43,1.027,benchZ-.02,.423,.056,.303);
  for(const u of [-.103,0,.103])box(node,m.teal,benchX+.43+u,1.060,benchZ-.02,.031,.014,.179);
  for(const d of [3.13,4.59]){
    box(node,m.charcoal,-26.06,3.017,d,2.19,.162,.378);
    box(node,m.luminous,-26.06,2.916,d,1.89,.050,.239);
  }
}

export function clinicAnnex(g,m,wall,partition){
  const room=group('Infirmary surgical and research annex');
  g.add(room);
  slab(room,floorBlue,clinicOutline,-.080,.16);
  slab(room,m.charcoal,clinicOutline,3.169,.100);
  for(let i=1;i<clinicOutline.length;i++)partition(room,m,clinicOutline[i-1],clinicOutline[i],true,wall);
  opening(room,m,outer,inner,'SURGICAL WARD');
  const labX=-24.30;
  partition(room,m,[labX,2.06],[labX,3.10],true,wall);
  partition(room,m,[labX,4.92],[labX,5.38],true,wall);
  opening(room,m,[labX,3.10],[labX,4.92],'RESEARCH');
  ring(room,m);
  isolation(room,m,wall);
  clinicBed(room,m,wall,-20.87,4.82,0,true,'Surgical biobed');
  clinicBed(room,m,wall,-23.10,2.759,Math.PI/2,false,'Intensive-care biobed');
  clinicBed(room,m,wall,-19.22,5.01,.139,false,'Observation biobed');
  const monitor=group('Intensive-care monitor');
  monitor.position.set(-21.858,1.505,2.584);room.add(monitor);
  box(monitor,m.bronze,0,0,0,.158,.630,.732);
  box(monitor,m.glassDark,-.092,.019,0,.038,.489,.611);
  for(const [i,z] of [-.219,-.096,.027,.150].entries())
    box(monitor,i===2?m.amber:m.teal,-.115,-.087+i*.048,z,.017,.037,.090);
  wall(-21.969,2.206,-21.969,2.962,.065);
  clinicConsole(room,m,wall,-20.08,2.49,0);
  clinicLamp(room,m,-23.10,2.759,Math.PI/2,false);
  clinicLamp(room,m,-19.24,5.05,0,false);
  slab(room,m.ink,chamfer(-20.77,3.411,6.08,.079,.035),.004,.008);
  lab(room,m,wall);
  return room;
}
