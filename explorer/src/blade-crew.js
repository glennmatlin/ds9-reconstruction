import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {locate} from './ring-layout.js';
import {vessel} from './consumable-vessels.js';

const airPose={x:9.06,y:0,z:-3.16,angle:-Math.PI/2};
const airTarget=[airPose.x,airPose.z];

function place(g,name,x,z,a=0){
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
function obstacle(g,walls,w,d,r=.039){
  const pose={x:g.position.x,z:g.position.z,angle:g.rotation.y};
  const points=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(p=>locate(pose,...p));
  for(const [k,p] of points.entries())walls.push([...p,...points[(k+1)%4],r]);
}
function span(g,m,a,b,w,d){
  const u=new T.Vector3(...a),v=new T.Vector3(...b).sub(u);
  const solid=box(g,m,...u.addScaledVector(v,.5),w,v.length(),d);
  solid.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
}
function tube(g,m,a,b,r){
  const u=new T.Vector3(...a),v=new T.Vector3(...b).sub(u);
  const solid=put(g,new T.CylinderGeometry(r,r,v.length(),8),m,...u.addScaledVector(v,.5));
  solid.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
}

function support(g,m,walls,accent){
  box(g,m.charcoal,0,3.629,-3.981,23.13,.372,.294);
  box(g,m.bronze,0,3.558,-3.808,23.09,.108,.082);
  for(const x of [-10.39,-4.63,1.14,6.89,11.29]){
    const post=place(g,'Canted pylon deck support',x,-3.923);
    box(post,m.charcoal,0,1.241,0,.320,2.482,.367);
    box(post,m.bronze,0,1.566,.187,.169,1.217,.066);
    box(post,accent,0,1.616,.233,.052,.342,.024);
    obstacle(post,walls,.326,.373);
    span(g,m.metal,[x,2.425,-3.877],[x,3.819,-2.79],.315,.329);
    span(g,m.bronze,[x,2.620,-3.67],[x,3.733,-2.81],.111,.128);
    box(g,m.charcoal,x,3.866,-1.497,.312,.238,4.384);
    box(g,m.metal,x,3.728,-1.214,.219,.049,3.813);
    box(g,m.cream,x,3.694,-.981,.122,.027,2.989);
  }
}
function monitor(g,m,x,y,z,w,h,faceColor=m.teal){
  box(g,m.charcoal,x,y,z,w+.081,h+.073,.098);
  box(g,m.bronze,x,y,z+.058,w+.022,h+.017,.041);
  box(g,m.glassDark,x,y,z+.085,w-.070,h-.067,.024);
  for(let i=0;i<5;i++){
    const px=x+(i-2)*w*.149;
    box(g,i===3?m.amber:faceColor,px,y+.031,z+.102,w*.091,h*(.28+(i%3)*.060),.010);
    box(g,m.trim,px,y-h*.263,z+.103,w*.084,.015,.010);
  }
}
function work(g,m,walls,name,x,z,w,d,accent){
  const n=place(g,name,x,z);
  slab(n,m.charcoal,facet(w-.105,d-.071),.353,.706);
  slab(n,m.bronze,facet(w,d,.152),.757,.140,.020);
  slab(n,m.metal,facet(w-.104,d-.093),.858,.059,.010);
  box(n,accent,0,.576,d/2+.006,w*.513,.045,.028);
  obstacle(n,walls,w+.072,d+.100);
  return n;
}
function transferDesk(g,m,walls,name,x,z,accent,w=2.61){
  const n=work(g,m,walls,name,x,z,w,1.21,accent);
  const top=group('Canted service readout');
  top.position.set(0,1.087,-.092);
  top.rotation.x=.278;
  n.add(top);
  monitor(top,m,0,.067,0,w*.765,.454,accent);
  for(let i=0;i<5;i++)box(n,m.trim,(i-2)*.204,.906,.410,.097,.022,.043);
  return n;
}
function structure(g,m,walls){
  const frame=place(g,'Removable rib inspection frame',-6.51,-2.288);
  box(frame,m.charcoal,0,.145,0,6.78,.290,2.042);
  for(const s of [-1,1]){
    box(frame,m.metal,s*2.817,1.45,-.390,.321,2.611,.441);
    box(frame,m.bronze,s*2.796,2.786,-.397,.479,.193,.438);
    span(frame,m.metal,[s*2.561,.329,-.352],[-s*.327,2.807,-.351],.170,.185);
    box(frame,m.charcoal,s*2.27,.414,.501,.438,.492,.382);
    box(frame,m.amber,s*2.291,.543,.700,.210,.041,.024);
  }
  box(frame,m.charcoal,0,2.836,-.382,5.95,.314,.561);
  box(frame,m.bronze,0,2.681,-.057,5.47,.077,.128);
  for(const x of [-1.52,0,1.52]){
    box(frame,m.metal,x,2.247,-.304,.163,1.014,.195);
    box(frame,m.bronze,x,1.712,-.263,.497,.147,.290);
  }
  obstacle(frame,walls,6.86,2.12);
  transferDesk(g,m,walls,'Framework stress inspection',1.91,-1.782,m.amber);
}
function ore(g,m,walls){
  const chute=place(g,'Closed ore feed and sample grate',-5.89,-2.275);
  slab(chute,m.charcoal,facet(6.97,2.23,.279),.14,.28);
  face(chute,m.bronze,[[-3.25,.81],[-3.25,2.291],[-2.666,2.638],[-1.976,2.465],
    [-.772,1.737],[2.326,1.407],[3.333,1.101],[3.333,.606],[-.619,.608]],-.892,1.78);
  face(chute,m.charcoal,[[-3.038,.928],[-3.038,2.224],[-2.630,2.444],[-2.021,2.29],
    [-.816,1.564],[2.213,1.243],[3.072,1.014],[3.072,.749],[-.619,.747]],.889,.055);
  box(chute,m.metal,.070,.902,.985,6.21,.184,.186);
  for(let j=0;j<13;j++)box(chute,m.bronze,(j-6)*.452,1.017,1.02,.094,.098,.136);
  box(chute,m.amber,0,1.968,.919,.322,.057,.031);
  obstacle(chute,walls,7.02,2.24);
  const bench=work(g,m,walls,'Ore sample assessment',1.94,-1.899,3.18,1.30,m.amber);
  for(const [i,x] of [-.990,-.258,.474].entries()){
    const token=put(bench,new T.DodecahedronGeometry(.264,0),i===1?m.bronze:m.metal,x,1.089,-.024);
    token.scale.set(1.26,.65,.88);
    token.rotation.y=i*1.5;
    box(bench,m.charcoal,x,.916,.002,.474,.053,.513);
  }
  monitor(bench,m,1.044,1.264,-.111,.539,.414,m.amber);
}

function rest(g,m,walls){
  const lounge=place(g,'Crew respite banquette',-6.35,-2.60);
  slab(lounge,m.charcoal,facet(6.30,1.81,.255),.176,.352);
  slab(lounge,m.bronze,facet(6.22,1.738,.214),.365,.217);
  for(const x of [-2.082,0,2.082]){
    slab(lounge,m.wall,facet(1.971,1.210,.197).map(([u,z])=>[u+x,z+.172]),.576,.231,.059);
    const back=box(lounge,m.wall,x,.994,-.629,1.964,.713,.351);
    back.rotation.x=.165;
    box(lounge,m.cream,x,1.299,-.667,1.738,.084,.129);
  }
  box(lounge,m.bronze,0,1.524,-.782,6.139,.137,.146);
  obstacle(lounge,walls,6.37,1.89);
  const table=place(g,'Low respite table',-5.88,-.680);
  slab(table,m.charcoal,facet(1.769,.929,.21),.245,.490);
  slab(table,m.metal,facet(2.053,1.073,.245),.510,.102,.024);
  obstacle(table,walls,2.102,1.13);
  const berth=place(g,'Fold-down rest berth',1.826,-2.44);
  slab(berth,m.charcoal,facet(3.22,1.549,.173),.223,.446);
  slab(berth,m.bronze,facet(3.268,1.602,.221),.476,.212,.029);
  slab(berth,m.wall,facet(2.95,1.365,.189),.658,.142,.032);
  slab(berth,m.cream,facet(.571,1.105,.129).map(([x,z])=>[x-1.052,z]),.776,.094,.027);
  box(berth,m.charcoal,0,.982,-.719,2.785,.117,.142);
  box(berth,m.teal,0,1.065,-.711,1.588,.041,.058);
  obstacle(berth,walls,3.36,1.704);
}

function watch(g,m,walls){
  const c=place(g,'Pylon watch stations',-5.17,-2.168);
  const plan=[[-3.68,.468],[-2.72,-.945],[2.67,-.945],[3.68,.472],
    [3.68,.812],[2.93,1.052],[-2.91,1.052],[-3.68,.809]];
  slab(c,m.charcoal,plan.map(p=>p.map(v=>v*.946)),.366,.732);
  slab(c,m.bronze,plan,.801,.185,.024);
  for(const x of [-2.19,0,2.20]){
    const surface=place(c,'Inboard watch readout',x,.013,x*.079);
    monitor(surface,m,0,1.197,0,1.573,.554);
    box(surface,m.teal,0,.936,.611,1.158,.025,.077);
  }
  obstacle(c,walls,7.45,2.12);
  const display=place(g,'Shielded watch telemetry',-5.27,-3.572);
  box(display,m.charcoal,0,1.65,-.174,6.55,2.593,.713);
  for(const x of [-2.07,0,2.07])monitor(display,m,x,1.92,.224,1.893,.982);
  obstacle(display,walls,6.62,1.082);
  transferDesk(g,m,walls,'Watch intercom',2.776,-1.916,m.teal,2.181);
}
function air(g,m,walls){
  const n=place(g,'Atmospheric recirculation equipment',-6.38,-2.766);
  box(n,m.charcoal,0,1.204,.042,6.17,2.408,1.773);
  box(n,m.bronze,0,1.221,.945,6.14,2.111,.163);
  for(const x of [-1.545,1.545]){
    box(n,m.glassDark,x,1.257,1.038,2.625,1.902,.045);
    const torus=put(n,new T.TorusGeometry(.694,.057,5,16),m.metal,x,1.28,1.085);
    torus.scale.z=.88;
    for(let j=0;j<7;j++){
      const t=j*Math.PI*2/7;
      box(n,m.bronze,x+.312*Math.cos(t),1.28+.312*Math.sin(t),1.085,.454,.104,.068).rotation.z=t+.23;
    }
    put(n,new T.CylinderGeometry(.167,.167,.117,10),m.teal,x,1.28,1.11)
      .rotation.x=Math.PI/2;
  }
  box(n,m.metal,0,2.659,.055,6.10,.558,1.613);
  for(const x of [-1.545,1.545]){
    box(n,m.charcoal,x,2.472,.09,1.212,.326,1.484);
    box(n,m.teal,x,2.628,.932,.467,.031,.026);
  }
  obstacle(n,walls,6.23,2.34);
  transferDesk(g,m,walls,'Air service manifold inspection',1.81,-2.07,m.teal,2.31);
  for(const y of [2.96,3.217])tube(g,m.metal,[-3.82,y,-3.42],[9.62,y,-3.42],.079);
}
function dispatch(g,m,walls){
  const n=place(g,'Dispatch loading rollers',-5.725,-1.816);
  slab(n,m.charcoal,facet(7.79,1.740,.245),.205,.41);
  box(n,m.bronze,0,.482,0,7.646,.275,1.681);
  for(const s of [-1,1]){
    box(n,m.bronze,0,.766,s*.711,7.548,.173,.235);
    box(n,m.amber,0,.870,s*.796,6.891,.039,.041);
    box(n,m.metal,-.768,1.419,s*.699,.231,1.597,.252);
  }
  for(let i=0;i<14;i++)tube(n,m.metal,[(i-6.5)*.515,.729,-.620],[(i-6.5)*.515,.729,.620],.083);
  box(n,m.charcoal,-.767,2.27,0,.308,.263,1.684);
  box(n,m.teal,-.767,2.127,0,.145,.046,1.184);
  box(n,m.wall,1.917,1.077,.071,1.184,.546,1.096);
  box(n,m.charcoal,1.917,1.089,.634,1.10,.164,.073);
  obstacle(n,walls,7.848,1.821);
  transferDesk(g,m,walls,'Dispatch inspection terminal',1.85,-1.916,m.amber);
}

const layouts={
  structure:{name:'Structural servicing',tone:'amber',fit:structure,views:[
    {name:'Rib inspection frame',point:[-6.58,1.12],target:[-6.51,-2.288],pitch:.076},
    {name:'Framework stress inspection',point:[1.88,.64],target:[1.91,-1.782],pitch:-.152},
  ]},
  ore:{name:'Ore handling support',tone:'amber',fit:ore,views:[
    {name:'Ore feed housing',point:[-6.38,.58],target:[-5.89,-2.275],pitch:-.048},
    {name:'Ore sample assessment',point:[1.92,.61],target:[1.94,-1.899],pitch:-.191},
  ]},
  rest:{name:'Crew rest section',tone:'teal',fit:rest,views:[
    {name:'Crew banquette',point:[-6.38,1.13],target:[-6.35,-2.60],pitch:-.137},
    {name:'Fold-down rest berth',point:[1.78,.57],target:[1.826,-2.44],pitch:-.220},
  ]},
  watch:{name:'Pylon watch section',tone:'teal',fit:watch,views:[
    {name:'Watch stations',point:[-5.22,.75],target:[-5.17,-2.168],pitch:-.049},
    {name:'Watch intercom',point:[2.66,.61],target:[2.776,-1.916],pitch:-.149},
  ]},
  air:{name:'Atmospheric servicing',tone:'teal',fit:air,views:[
    {name:'Recirculation equipment',point:[-6.44,.62],target:[-6.38,-2.766],pitch:.035},
    {name:'Compact air reserve',point:[8.94,.46],target:airTarget,pitch:-.192},
  ]},
  dispatch:{name:'Cargo dispatch section',tone:'amber',fit:dispatch,views:[
    {name:'Dispatch loading rollers',point:[-6.07,.69],target:[-5.725,-1.816],pitch:-.116},
    {name:'Dispatch inspection terminal',point:[1.81,.65],target:[1.85,-1.916],pitch:-.138},
  ]},
};
function layout(kind){
  if(!Object.hasOwn(layouts,kind))throw new RangeError('Unknown pylon deck fit-out '+kind);
  return layouts[kind];
}
export function bladeCrewRoute(kind){
  const {views}=layout(kind);
  const [left,right]=views.map(v=>v.point);
  return {views,path:[[3,2],[0,2.59],[left[0]-.83,2.21],left,
    [left[0]+.72,.30],[right[0]-.79,.30],right,[right[0]+.86,1.97],[3,2]]};
}

export function bladeCrew(m,kind){
  const {name,tone,fit}=layout(kind);
  const g=group(name),walls=[];
  support(g,m,walls,m[tone]);
  fit(g,m,walls);
  const tank=vessel(m,'air');
  tank.mesh.position.set(airPose.x,airPose.y,airPose.z);
  tank.mesh.rotation.y=airPose.angle;
  g.add(tank.mesh);
  for(const [x,z,u,d,r] of tank.walls)walls.push([...locate(airPose,x,z),...locate(airPose,u,d),r]);
  return {mesh:batch(g),walls,...bladeCrewRoute(kind),airPose:{...airPose}};
}
