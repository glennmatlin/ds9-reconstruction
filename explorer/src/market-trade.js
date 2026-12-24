import * as T from 'three';
import {box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';

const padding=new T.MeshStandardMaterial({name:'Market slate upholstery',color:0x40525d,roughness:.93});
const matFloor=new T.MeshStandardMaterial({name:'Gym shock tile',color:0x3d494c,roughness:.99});
const shellCream=new T.MeshStandardMaterial({name:'EVA ceramic shell',color:0xc4b897,roughness:.66});
const samples=[0x5b4b46,0x687272,0x977c5c,0x565963].map((color,i)=>
  new T.MeshStandardMaterial({name:'Geological specimen '+(i+1),color,roughness:.91,flatShading:true}));
const signs={
  gravity:'GRAVITY SYSTEMS',
  eva:'EVA OUTFITTING',
  propulsion:'PROPULSION TRADE',
  mining:'MINERAL DEVELOPMENT',
  gym:'TRAINING GYM',
};

function unit(parent,name,x,z,a=0){
  const g=group(name);
  g.position.set(x,0,z);
  g.rotation.y=a;
  parent.add(g);
  return g;
}

function chamfer(w,h,c){
  const x=w/2,y=h/2;
  return [[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c]];
}
function plate(g,m,plan,x,y,z,depth){
  const shape=new T.Shape(plan.map(p=>new T.Vector2(...p)));
  return put(g,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),m,x,y,z);
}
function panel(g,m,w,h,c,x,y,z,d){
  return plate(g,m,chamfer(w,h,c),x,y,z,d);
}
function contact(g,wall,w,d,r=.040){
  const c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y);
  const points=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
    .map(([u,v])=>[g.position.x+c*u+s*v,g.position.z-s*u+c*v]);
  for(const [i,p] of points.entries())wall(...p,...points[(i+1)%points.length],r);
}
function pipe(g,m,r,a,b,edges=10){
  const start=new T.Vector3(...a),end=new T.Vector3(...b);
  const delta=end.clone().sub(start),center=start.addScaledVector(delta,.5);
  const mesh=put(g,new T.CylinderGeometry(r,r,delta.length(),edges),m,...center);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  return mesh;
}
function line(g,m,x1,y1,x2,y2,z,w=.012,d=.012){
  const b=box(g,m,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),w,d);
  b.rotation.z=Math.atan2(y2-y1,x2-x1);
}
function sign(g,m,text,x,y,z,w){
  const badge=unit(g,text,x,z,Math.PI);
  panel(badge,m.bronze,w,.347,.074,0,y,0,.058);
  panel(badge,m.charcoal,w-.083,.267,.052,0,y,.060,.022);
  letters(badge,text,m.trim,w-.27,y,.119,.084);
}

function light(g,m,x,z,w,d,color=m.luminous){
  box(g,m.charcoal,x,3.090,z,w+.21,.170,d+.18);
  box(g,m.bronze,x,3.002,z,w+.080,.049,d+.082);
  box(g,color,x,2.968,z,w,.039,d);
}
function console(g,m,w,y,z,variant=0){
  panel(g,m.bronze,w+.077,.466,.084,0,y,z-.027,.057);
  panel(g,m.charcoal,w+.01,.417,.068,0,y,z-.049,.026);
  panel(g,m.glassDark,w-.066,.337,.045,0,y,z-.057,.014);
  const signal=variant?[-.032,-.008,.026,-.017,.053,.085,-.032,.022,.026]
    :[.01,.026,-.041,.018,.076,.024,.017,-.026,.01];
  for(let i=1;i<signal.length;i++){
    const x=j=>w*(.67*j/(signal.length-1)-.335);
    line(g,m.teal,x(i-1),y+signal[i-1],x(i),y+signal[i],z-.066);
  }
  for(let i=0;i<6;i++){
    box(g,i===variant?m.amber:m.trim,(i-2.5)*w*.125,y-.111,z-.066,w*.061,.011,.011);
  }
}
function counter(g,m,wall,name,x,z,w,d,a=0){
  const n=unit(g,name,x,z,a);
  slab(n,m.charcoal,chamfer(w-.17,d-.115,.14),.43,.86);
  slab(n,m.bronze,chamfer(w-.07,d-.054,.17),.495,.526,.018);
  slab(n,m.metal,chamfer(w,d,.168),.876,.181,.025);
  slab(n,m.trim,chamfer(w-.14,d-.116,.145),.981,.042,.012);
  box(n,m.charcoal,0,.567,-d*.5-.004,w-.28,.177,.032);
  box(n,m.amber,0,.582,-d*.5-.026,w*.49,.018,.013);
  contact(n,wall,w+.050,d+.061);
  return n;
}

function storage(g,m,wall,x,z,w,d,count,a=0){
  const n=unit(g,'Stock cabinetry',x,z,a);
  box(n,m.charcoal,0,1.21,0,w,2.42,d);
  const step=w/count;
  for(let i=0;i<count;i++){
    const u=(i-(count-1)/2)*step;
    box(n,m.bronze,u,1.339,-d/2-.023,step-.072,1.965,.062);
    box(n,m.wall,u,1.288,-d/2-.054,step-.192,1.801,.043);
    box(n,m.charcoal,u,1.974,-d/2-.079,step-.22,.295,.022);
    for(let j=0;j<5;j++){
      box(n,m.metal,u,1.882+j*.046,-d/2-.093,step-.259,.012,.017);
    }
    box(n,i%3===0?m.amber:m.teal,u,2.243,-d/2-.071,step*.38,.031,.026);
    box(n,m.metal,u+.101,.876,-d/2-.093,.087,.302,.061);
  }
  box(n,m.bronze,0,.255,-d/2-.024,w+.053,.145,.093);
  contact(n,wall,w+.056,d+.244);
  return n;
}
function titleRail(g,m,title){
  sign(g,m,title,0,2.778,7.969,4.18);
  for(const s of [-1,1]){
    box(g,m.charcoal,s*2.183,2.772,7.961,.123,.385,.134);
    box(g,m.amber,s*2.183,2.765,7.879,.038,.173,.025);
  }
}

function torus(g,m,x,y,z,r,d,arc=Math.PI*2){
  return put(g,new T.TorusGeometry(r,d,8,36,arc),m,x,y,z);
}
function gravity(g,m,wall){
  const n=unit(g,'Gravity calibration frame',0,5.55);
  slab(n,m.charcoal,chamfer(2.54,1.25,.26),.201,.402);
  slab(n,m.bronze,chamfer(2.41,1.13,.24),.384,.176,.02);
  for(const s of [-1,1]){
    const column=box(n,m.metal,s*.858,1.06,-.024,.231,1.423,.441);
    column.rotation.z=s*.238;
    box(n,m.charcoal,s*.837,.564,-.317,.402,.299,.343);
    box(n,m.amber,s*.837,.595,-.493,.108,.062,.021);
  }
  torus(n,m.charcoal,0,1.599,.053,.895,.179);
  torus(n,m.bronze,0,1.599,-.096,.895,.105);
  torus(n,m.metal,0,1.599,-.163,.781,.042);
  for(let i=0;i<10;i++){
    const a=torus(n,i%5===2?m.amber:m.teal,0,1.599,-.194,.741,.014,.283);
    a.rotation.z=i*Math.PI*.20+.095;
  }
  const weight=put(n,new T.CylinderGeometry(.251,.320,.246,10),m.metal,0,1.208,.02);
  weight.rotation.z=.12;
  box(n,m.bronze,0,.684,.01,.358,.521,.394);
  box(n,m.teal,0,1.027,-.118,.168,.026,.075);
  contact(n,wall,2.54,1.25);
  const controls=counter(g,m,wall,'Field instruments',2.62,2.40,1.53,.73,Math.PI/2);
  console(controls,m,.94,1.24,.02,2);
  storage(g,m,wall,-2.857,5.20,3.27,.574,4,-Math.PI/2);
  storage(g,m,wall,2.86,5.75,2.27,.577,3,Math.PI/2);
  light(g,m,0,4.32,1.64,3.18);
  for(const s of [-1,1])light(g,m,s*2.47,6.17,.278,2.15,m.teal);
  return {
    path:[[0,.7],[0,2.75],[0,3.54],[-1.92,4.05],[-1.92,6.89],
      [1.92,6.89],[1.92,4.08],[0,3.54],[0,.7]],
    view:[0,3.54],target:[0,5.55],pitch:.015,
  };
}

function displayShell(g,m,x,y,z,variant){
  const outline=[[-.365,-.417],[-.433,.201],[-.324,.332],[-.213,.369],
    [-.192,.282],[.192,.282],[.213,.369],[.324,.332],[.433,.201],[.365,-.417]];
  plate(g,variant?m.cream:shellCream,outline,x,y,z,.173);
  panel(g,m.charcoal,.492,.484,.088,x,y-.092,z-.056,.069);
  panel(g,variant?m.rust:m.metal,.411,.325,.063,x,y-.091,z-.089,.039);
  box(g,m.teal,x,y-.061,z-.093,.166,.033,.017);
  for(const s of [-1,1]){
    box(g,m.bronze,x+s*.316,y-.252,z-.032,.109,.244,.057);
    box(g,shellCream,x+s*.273,y-.352,z-.061,.138,.099,.048);
  }
}
function rackFixture(g,m,wall,x,z,variant){
  const n=unit(g,'Open EVA hardware rack',x,z,-Math.PI/2);
  panel(n,m.charcoal,1.878,2.534,.211,0,1.397,.286,.129);
  panel(n,m.rust,1.710,2.354,.151,0,1.386,.233,.061);
  panel(n,m.glassDark,1.490,2.009,.124,0,1.357,.182,.066);
  for(const s of [-1,1]){
    box(n,m.bronze,s*.798,1.355,.071,.145,2.174,.573);
    box(n,m.luminous,s*.779,1.602,-.222,.036,1.313,.034);
  }
  box(n,m.metal,0,2.19,-.012,1.41,.073,.423);
  box(n,m.metal,0,1.064,-.013,1.40,.073,.415);
  displayShell(n,m,0,1.642,-.079,variant);
  for(const s of [-1,1]){
    box(n,m.charcoal,s*.308,.54,-.021,.262,.582,.385);
    box(n,shellCream,s*.310,.392,-.109,.272,.374,.420);
    box(n,m.bronze,s*.310,.627,-.137,.102,.243,.087);
  }
  contact(n,wall,1.9,.843);
}
function helmet(g,m,x,y,z){
  const dome=put(g,new T.SphereGeometry(1,14,10),shellCream,x,y+.142,z);
  dome.scale.set(.254,.304,.248);
  const visor=put(g,new T.SphereGeometry(1,14,8),m.glassDark,x,y+.154,z-.103);
  visor.scale.set(.223,.198,.186);
  const lower=put(g,new T.CylinderGeometry(.222,.185,.101,14),m.metal,x,y-.075,z);
  lower.scale.z=.86;
  for(const s of [-1,1]){
    put(g,new T.CylinderGeometry(.077,.084,.062,10),m.bronze,x+s*.253,y+.111,z)
      .rotation.z=Math.PI/2;
    box(g,m.teal,x+s*.118,y+.032,z-.246,.061,.020,.026);
  }
}
function eva(g,m,wall){
  for(const [i,z] of [3.22,5.38].entries())rackFixture(g,m,wall,-2.842,z,i);
  const vitrine=unit(g,'Helmet display and fitting samples',2.775,4.82,Math.PI/2);
  box(vitrine,m.charcoal,0,1.129,.308,3.528,2.258,.209);
  box(vitrine,m.bronze,0,.181,-.008,3.53,.362,.752);
  for(const y of [1.007,1.909]){
    box(vitrine,m.bronze,0,y,-.035,3.532,.102,.712);
    box(vitrine,m.luminous,0,y-.041,-.388,3.034,.022,.036);
  }
  for(const x of [-1.01,0,1.01])helmet(vitrine,m,x,1.22,-.033);
  contact(vitrine,wall,3.58,.856);
  const fit=counter(g,m,wall,'Fit testing counter',-.73,5.23,1.89,.785);
  console(fit,m,1.04,1.233,.01,3);
  storage(g,m,wall,0,7.655,3.94,.742,4);
  light(g,m,-1.82,4.73,1.41,4.31);
  light(g,m,1.95,4.73,1.19,4.31);
  return {
    path:[[0,.7],[0,2.77],[.14,3.7],[1.13,4.77],[1.23,6.78],[-2.06,6.78],
      [-2.06,4.39],[-.9,3.34],[0,2.77],[0,.7]],
    view:[.14,3.7],target:[-2.82,5.23],pitch:-.02,
  };
}

function axial(g,m,a,b,h,x,y,z,theta=0,arc=Math.PI*2){
  return put(g,new T.CylinderGeometry(a,b,h,24,1,false,theta,arc),m,x,y,z)
    .rotateZ(Math.PI/2);
}
function propulsion(g,m,wall){
  const n=unit(g,'Sectioned commercial drive assembly',0,6.884);
  slab(n,m.charcoal,chamfer(4.25,1.184,.234),.157,.314);
  slab(n,m.bronze,chamfer(4.17,1.086,.22),.355,.18,.019);
  for(const s of [-1,1]){
    box(n,m.metal,s*1.134,.682,.031,.512,.493,.478);
    const bar=box(n,m.bronze,s*.991,.807,-.016,.282,.49,.183);
    bar.rotation.z=s*.462;
  }
  axial(n,m.charcoal,.455,.532,.449,-1.508,1.378,0);
  axial(n,m.metal,.494,.565,.114,-1.711,1.378,0);
  axial(n,m.bronze,.543,.468,.182,-1.268,1.378,0);
  axial(n,m.bronze,.344,.344,2.49,-.068,1.378,0);
  axial(n,m.metal,.558,.611,2.373,.036,1.378,0,Math.PI*1.43,Math.PI*1.23);
  axial(n,m.charcoal,.607,.587,.163,.934,1.378,0,Math.PI*1.43,Math.PI*1.23);
  axial(n,m.charcoal,.637,.588,.545,1.473,1.378,0);
  axial(n,m.metal,.638,.625,.074,1.751,1.378,0);
  axial(n,m.bronze,.173,.228,2.414,-.270,1.378,-.446,0,Math.PI);
  for(let i=0;i<12;i++){
    axial(n,i%4===0?m.teal:m.brass,.397,.397,.023,(i-5.5)*.164,1.378,0,Math.PI*.70,Math.PI*1.18);
  }
  for(const y of [1.03,1.72])pipe(n,m.rust,.047,[-1.286,y,-.461],[1.324,y,-.461],8);
  contact(n,wall,4.31,1.394);
  const desk=counter(g,m,wall,'Parts quotation counter',2.41,3.62,2.28,1.12,Math.PI/2);
  console(desk,m,1.39,1.231,.053,1);
  storage(g,m,wall,-2.836,4.77,3.80,.689,3,-Math.PI/2);
  light(g,m,0,6.70,4.35,.82);
  light(g,m,0,2.86,1.21,2.48);
  return {
    path:[[0,.7],[0,2.71],[-1.06,3.97],[-1.16,5.13],[0,5.16],
      [1.42,5.16],[1.42,2.05],[0,1.65],[0,.7]],
    view:[0,5.16],target:[0,6.884],pitch:-.06,
  };
}

function mineral(g,m,wall){
  const n=unit(g,'Geological sample gallery',0,7.67);
  box(n,m.charcoal,0,1.189,.14,4.91,2.32,.488);
  for(const [i,x] of [-1.618,0,1.618].entries()){
    const area=unit(n,'Ore assay display',x,0);
    panel(area,m.bronze,1.51,1.997,.133,0,1.226,-.139,.051);
    panel(area,m.glassDark,1.403,1.765,.092,0,1.283,-.160,.044);
    box(area,m.metal,0,.827,-.231,1.32,.108,.593);
    box(area,m.luminous,0,1.939,-.239,1.053,.043,.142);
    for(const [j,t] of [-.317,.02,.309].entries()){
      const rock=put(area,new T.DodecahedronGeometry(.212,0),samples[(j+i)%4],t,1.027,-.335);
      rock.rotation.set(.91+i*.44,j*1.124,.436+j*.532);
      rock.scale.set(1+j*.085,.63+i*.125,.77+j*.10);
    }
    box(area,m.rust,0,.625,-.409,.652,.149,.072);
    for(let j=0;j<6;j++)box(area,m.trim,(j-2.5)*.075,.622,-.451,.045,.014,.016);
  }
  contact(n,wall,4.96,1.10);
  const desk=counter(g,m,wall,'Mining contract desk',-2.145,3.25,2.33,1.187,-Math.PI/2);
  console(desk,m,1.42,1.228,.063,4);
  const map=unit(g,'Sample shipment register',2.74,3.67,Math.PI/2);
  panel(map,m.charcoal,2.91,2.36,.167,0,1.406,.338,.136);
  panel(map,m.bronze,2.71,2.15,.13,0,1.406,.274,.074);
  panel(map,m.glassDark,2.49,1.708,.098,0,1.542,.234,.056);
  const route=[[-.956,1.06],[-.63,1.16],[-.32,1.58],[.07,1.49],
    [.37,1.76],[.62,1.72],[.95,2.13]];
  for(const [i,[x,y]] of route.entries()){
    box(map,i%3===0?m.amber:m.teal,x,y,.205,.115,.077,.054);
    if(i)line(map,m.brass,...route[i-1],x,y,.202,.034,.028);
  }
  box(map,m.bronze,0,.41,.114,2.21,.494,.513);
  contact(map,wall,2.95,.963);
  const assay=counter(g,m,wall,'Sample catalog island',.79,5.79,1.01,.877);
  const mineralSample=put(assay,new T.DodecahedronGeometry(.233,0),samples[1],0,1.173,-.022);
  mineralSample.scale.set(1.31,.77,.707);
  light(g,m,0,6.976,4.08,.73);
  light(g,m,0,3.19,1.38,3.18);
  return {
    path:[[0,.7],[0,2.24],[0,3.76],[-.86,4.99],[-1.12,6.58],[.32,6.72],
      [1.88,6.52],[1.78,5.14],[.75,4.47],[0,3.76],[0,.7]],
    view:[0,3.76],target:[0,7.67],pitch:-.07,
  };
}

function trainer(g,m,wall){
  const n=unit(g,'Cable resistance trainer',-2.163,5.67);
  slab(n,m.charcoal,chamfer(1.32,2.42,.187),.098,.196);
  for(const s of [-1,1]){
    box(n,m.bronze,s*.516,1.145,.754,.190,2.130,.221);
    box(n,m.metal,s*.613,1.139,.735,.064,2.076,.196);
    box(n,m.ink,s*.319,1.145,.911,.111,1.72,.136);
    pipe(n,m.brass,.018,[s*.436,.923,.558],[s*.438,2.313,.536],8);
    pipe(n,m.metal,.039,[s*.438,2.313,.536],[s*.438,2.313,.318],8);
    box(n,m.charcoal,s*.438,.925,.510,.135,.133,.081);
  }
  box(n,m.charcoal,0,2.282,.753,1.279,.177,.257);
  box(n,m.amber,0,2.280,.612,.430,.042,.031);
  box(n,m.metal,0,.304,-.338,.724,.308,.893);
  slab(n,padding,chamfer(.544,1.052,.114),.56,.141,.022);
  box(n,m.bronze,0,.771,.369,.466,.363,.167).rotation.x=-.21;
  contact(n,wall,1.39,2.48);
}
function stepper(g,m,wall,x,z,rowing=false){
  const n=unit(g,rowing?'Rowing ergometer':'Endurance treadmill',x,z);
  const w=rowing?.823:1.321,d=rowing?1.981:2.205;
  slab(n,m.charcoal,chamfer(w,d,.174),.108,.216);
  slab(n,m.bronze,chamfer(w-.161,d-.159,.137),.174,.104,.019);
  for(const s of [-1,1]){
    box(n,m.metal,s*w*.394,.266,.019,.079,.092,d-.256);
    const support=box(n,m.bronze,s*w*.335,.629,.617,.114,.863,.147);
    support.rotation.x=-.22;
    pipe(n,m.metal,.058,[s*w*.335,.971,.682],[s*w*.335,.971,.128]);
  }
  if(rowing){
    box(n,m.metal,0,.311,-.239,.117,.126,1.166);
    slab(n,padding,chamfer(.401,.342,.073),.467,.106,.022);
    put(n,new T.CylinderGeometry(.265,.264,.235,16),m.rust,.006,.512,.604)
      .rotation.z=Math.PI/2;
  }else{
    box(n,padding,0,.269,-.091,w-.31,.049,d-.367);
    for(let j=0;j<15;j++)box(n,m.ink,0,.296,-.842+j*.105,w-.344,.012,.024);
  }
  box(n,m.charcoal,0,1.017,.596,w*.72,.152,.389).rotation.x=-.238;
  box(n,m.teal,0,1.113,.556,w*.426,.018,.073).rotation.x=-.238;
  contact(n,wall,w+.026,d+.026);
}
function gym(g,m,wall){
  trainer(g,m,wall);
  stepper(g,m,wall,2.26,3.12);
  stepper(g,m,wall,2.32,6.265,true);
  slab(g,matFloor,chamfer(2.51,5.208,.289).map(([x,z])=>[x,z+4.628]),.002,.004);
  for(const s of [-1,1]){
    box(g,m.brass,s*1.07,.0075,4.634,.037,.009,4.743);
    for(let i=0;i<4;i++)box(g,m.rust,s*.831,.0075,3.2+i*.731,.092,.009,.033);
  }
  const shelves=unit(g,'Training lockers and free weights',0,7.623);
  box(shelves,m.charcoal,0,1.191,.162,4.46,2.382,.516);
  for(const x of [-1.53,1.53]){
    box(shelves,m.bronze,x,1.246,-.133,1.147,2.164,.192);
    box(shelves,m.wall,x,1.251,-.239,.988,1.993,.054);
    box(shelves,m.metal,x+.284,1.373,-.282,.109,.341,.069);
  }
  box(shelves,m.bronze,0,.721,-.191,1.701,.163,.602);
  for(const x of [-.547,0,.547]){
    pipe(shelves,m.metal,.046,[x-.211,.902,-.312],[x+.211,.902,-.312]);
    for(const s of [-1,1])put(shelves,new T.CylinderGeometry(.145,.145,.079,8),
      m.ink,x+s*.158,.902,-.312).rotation.z=Math.PI/2;
  }
  contact(shelves,wall,4.51,1.02);
  for(const s of [-1,1])light(g,m,s*1.12,4.32,.70,5.52);
  return {
    path:[[0,.7],[0,2.52],[-.85,3.54],[0,4.56],[-.72,5.63],[-.64,6.74],
      [.72,6.74],[.83,5.43],[.58,4.63],[.70,3.26],[0,2.4],[0,.7]],
    view:[0,4.56],target:[-1.97,5.77],pitch:-.025,
  };
}

const trades={gravity,eva,propulsion,mining:mineral,gym};

export function furnishTrade(g,m,id,wall){
  const build=trades[id];
  if(!Object.hasOwn(trades,id))throw new RangeError('Unknown trade room '+id);
  titleRail(g,m,signs[id]);
  return build(g,m,wall);
}
