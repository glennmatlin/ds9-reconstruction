import {wardPath} from './midcore-paths.js';
import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';

const half=9.40,depth=21.50,roof=3.42,entry=1.85;
const bayCenters=[4.28,7.23,10.18,13.13,16.08];
const wardDeck=new T.MeshStandardMaterial({
  name:'Recovery ward slate-blue deck',color:0x465f69,roughness:.88,metalness:.14,
});
const upholstery=new T.MeshStandardMaterial({
  name:'Recovery ward blue upholstery',color:0x507885,roughness:.88,
});
const linen=new T.MeshStandardMaterial({
  name:'Recovery ward clean linen',color:0xc0c3ac,roughness:.95,
});
const blanket=new T.MeshStandardMaterial({
  name:'Recovery ward folded cover',color:0x6e8885,roughness:.95,
});

function place(g,name,x,z,a=0){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=a;
  g.add(node);
  return node;
}

function bevel(w,h,c){
  const x=w/2,y=h/2;
  return [[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c]];
}

function plate(g,m,points,x,y,z,d){
  const profile=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
  return put(g,new T.ExtrudeGeometry(profile,{depth:d,bevelEnabled:false}),m,x,y,z);
}

function trace(g,m,[ax,ay],[bx,by],z,w,d){
  const o=box(g,m,(ax+bx)/2,(ay+by)/2,z,Math.hypot(bx-ax,by-ay),w,d);
  o.rotation.z=Math.atan2(by-ay,bx-ax);
}

function floor(g,m,x0,x1,z0,z1,y=0){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(
    [x0,y,z0,x0,y,z1,x1,y,z1,x1,y,z0],3));
  geo.setIndex([0,1,2,0,2,3]);
  geo.computeVertexNormals();
  return put(g,geo,m);
}

function rectangle(g,wall,halfX,halfZ,cx=0,cz=0,r=.04){
  const angle=g.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
  const p=[[-halfX,-halfZ],[halfX,-halfZ],[halfX,halfZ],[-halfX,halfZ]]
    .map(([u,v])=>[g.position.x+c*(cx+u)+s*(cz+v),g.position.z-s*(cx+u)+c*(cz+v)]);
  for(const [i,a] of p.entries())wall(...a,...p[(i+1)%p.length],r);
}

function title(g,m,label,x,y,z,width,reverse,h=.14){
  const sign=place(g,label,x,z,reverse?Math.PI:0);
  plate(sign,m.bronze,bevel(width,.435,.083),0,y,-.031,.051);
  plate(sign,m.charcoal,bevel(width-.109,.346,.061),0,y,.022,.023);
  plate(sign,m.glassDark,bevel(width-.216,.261,.053),0,y,.048,.009);
  letters(sign,label,m.trim,width-.425,y+.003,h,.059);
  for(const s of [-1,1])box(sign,m.teal,s*(width/2-.132),y,.060,.037,.129,.014);
}

function shell(g,m,wall){
  floor(g,wardDeck,-half,half,0,depth);
  box(g,m.charcoal,0,3.366,depth/2,2*half,roof-3.312,depth);
  box(g,m.wall,0,1.661,depth-.094,2*half,3.322,.188);
  box(g,m.bronze,0,.29,depth-.224,2*half,.151,.062);
  wall(-9.24,21.29,9.24,21.29,.171);
  for(const s of [-1,1]){
    box(g,m.wall,s*(half-.093),1.661,depth/2,.186,3.322,depth);
    box(g,m.charcoal,s*9.243,.211,10.75,.141,.422,21.45);
    box(g,m.metal,s*9.199,.492,10.75,.107,.064,21.45);
    box(g,m.bronze,s*9.233,2.903,10.75,.117,.248,21.45);
    wall(s*9.12,0,s*9.12,21.29,.138);
    const w=half-entry;
    box(g,m.wall,s*(entry+w/2),1.651,.162,w,3.302,.268);
    box(g,m.rust,s*(entry+.163),1.323,.301,.322,2.646,.526);
    box(g,m.metal,s*(entry+.131),1.314,.592,.189,2.555,.064);
    box(g,m.luminous,s*(entry+.131),1.514,.630,.046,1.536,.015);
    wall(s*(entry+.112),.272,s*9.18,.272,.171);
    floor(g,m.tile,s*2.93-1.10,s*2.93+1.10,.02,19.12,.004);
    floor(g,m.brass,s*3.94-.021,s*3.94+.021,.024,19.12,.006);
    floor(g,m.ink,s*3.89-.017,s*3.89+.017,.04,19.08,.006);
  }
  box(g,m.wall,0,2.929,.217,2*entry,.744,.402);
  box(g,m.charcoal,0,2.674,.478,3.69,.212,.265);
  box(g,m.bronze,0,2.574,.622,3.70,.093,.076);
  box(g,m.amber,0,2.548,.663,3.43,.021,.018);
  title(g,m,'RECOVERY WARD',0,2.955,.128,5.02,true,.171);

  const ribProfile=[[-9.295,0],[-8.932,0],[-8.932,2.392],[-8.376,2.954],
    [-6.854,3.071],[6.854,3.071],[8.376,2.954],[8.932,2.392],[8.932,0],
    [9.295,0],[9.295,3.279],[-9.295,3.279]];
  const inset=[[-9.151,.041],[-9.076,.041],[-9.076,2.402],[-8.422,3.034],
    [-6.883,3.163],[6.883,3.163],[8.422,3.035],[9.076,2.401],[9.076,.041],
    [9.151,.041],[9.151,2.47],[8.508,3.12],[6.938,3.233],[-6.941,3.233],
    [-8.508,3.119],[-9.151,2.468]];
  for(const z of [2.63,5.79,8.74,11.69,14.64,17.60,20.76]){
    plate(g,m.charcoal,ribProfile,0,0,z-.153,.306);
    plate(g,m.bronze,inset,0,0,z-.171,.021);
    plate(g,m.metal,inset,0,0,z+.153,.021);
    for(const s of [-1,1]){
      box(g,m.charcoal,s*6.95,3.111,z,.393,.125,.385);
      box(g,m.luminous,s*6.95,3.040,z,.221,.029,.264);
      wall(s*9.119,z-.161,s*9.119,z+.161,.212);
    }
  }
  for(const s of [-1,1])for(const z of [3.34,7.29,11.28,15.24,19.14]){
    box(g,m.charcoal,s*3.23,3.267,z,1.55,.154,2.90);
    box(g,m.metal,s*3.23,3.170,z,1.29,.062,2.62);
    box(g,m.luminous,s*3.23,3.129,z,1.142,.028,2.46);
  }
}

function readout(g,m,width,y,z,face=1){
  plate(g,m.charcoal,bevel(width+.108,.570,.089),0,y,z-.033,.066);
  plate(g,m.metal,bevel(width+.039,.515,.063),0,y,z+.035,.025);
  plate(g,m.glassDark,bevel(width,.474,.048),0,y,z+.061,.013);
  for(const h of [-.118,0,.117]){
    box(g,m.metal,0,y+h,z+.075,width-.137,.010,.009);
  }
  const values=[.007,.018,.023,-.042,.098,.013,-.07,.010,.022,.011];
  for(let i=1;i<values.length;i++){
    const point=j=>[width*(j/(values.length-1)-.5)*.80,y+values[j]*face];
    trace(g,m.teal,point(i-1),point(i),z+.083,.014,.009);
  }
  for(let i=0;i<5;i++){
    box(g,i===2?m.amber:m.teal,(i-2)*width*.138,y-.151,z+.077,.044,.016,.016);
  }
}

function sceneBed(g,m,wall,side,z,index){
  const unit=place(g,'Recovery bed '+index,side*6.875,z,-side*Math.PI/2);
  const base=bevel(.716,1.682,.111);
  const cradle=bevel(1.118,2.514,.183);
  slab(unit,m.charcoal,base,.119,.238);
  slab(unit,m.metal,bevel(.682,1.436,.104),.364,.274,.033);
  slab(unit,m.bronze,bevel(.818,1.794,.154),.524,.138,.025);
  slab(unit,m.charcoal,cradle,.645,.132,.024);
  slab(unit,m.trim,bevel(1.030,2.431,.146),.731,.076,.015);
  slab(unit,upholstery,bevel(.921,2.149,.15),.809,.097,.038);
  slab(unit,blanket,bevel(.869,1.332,.111).map(([x,z])=>[x,z+.369]),.88,.039,.028);
  slab(unit,linen,bevel(.752,.460,.121).map(([x,z])=>[x,z-.648]),.911,.128,.051);
  box(unit,linen,0,.902,-.288,.877,.047,.136);
  for(const s of [-1,1]){
    box(unit,m.charcoal,s*.538,.739,.265,.064,.070,.867);
    box(unit,m.teal,s*.576,.750,.286,.016,.024,.410);
    box(unit,m.bronze,s*.552,.766,-.832,.085,.148,.282);
  }
  const monitor=group('Bedside diagnostic');
  monitor.position.set(.722,0,-1.083);
  unit.add(monitor);
  slab(monitor,m.charcoal,bevel(.419,.655,.075),.113,.19,.018);
  box(monitor,m.metal,0,.535,0,.341,.806,.291);
  box(monitor,m.bronze,0,.865,.071,.463,.117,.368);
  box(monitor,m.amber,-.074,.924,.196,.112,.027,.028);
  readout(monitor,m,.423,1.235,.097,index%3===0?-1:1);
  rectangle(unit,wall,.596,1.277,0,0,.041);
  rectangle(unit,wall,.276,.376,.722,-1.085,.051);
}

function bayBackdrop(g,m,wall,s,z){
  const unit=place(g,'Bed bay alcove',s*9.026,z,-s*Math.PI/2);
  const points=[[-1.337,.273],[1.336,.273],[1.336,2.314],
    [.960,2.732],[-.958,2.732],[-1.337,2.314]];
  plate(unit,m.charcoal,points,0,0,0,.052);
  plate(unit,m.bronze,points.map(([x,y])=>[x*.941,1.46+(y-1.46)*.94]),0,0,.055,.034);
  plate(unit,m.wall,points.map(([x,y])=>[x*.868,1.47+(y-1.47)*.861]),0,0,.091,.028);
  plate(unit,m.glassDark,bevel(.913,.537,.109),0,1.838,.122,.013);
  for(let i=0;i<9;i++){
    box(unit,i%2?m.metal:m.charcoal,(i-4)*.079,1.839,.144,.023,.343,.024);
  }
  for(const p of [-1,1]){
    trace(unit,m.metal,[p*1.123,.532],[p*1.123,2.21],.141,.075,.05);
    trace(unit,m.cream,[p*1.104,2.211],[p*.939,2.399],.154,.025,.024);
    box(unit,m.luminous,p*1.071,1.915,.173,.035,.421,.018);
    box(unit,m.amber,p*.781,1.181,.143,.051,.039,.023);
  }
  wall(s*8.867,z-1.335,s*8.867,z+1.335,.109);
}

function divider(g,m,wall,side,z){
  const unit=place(g,'Recovery bay divider',side*7.45,z,0);
  const points=[[-1.587,.145],[1.584,.145],[1.584,2.555],[1.292,2.722],
    [-.944,2.722],[-1.421,2.188],[-1.587,1.348]];
  plate(unit,m.charcoal,points.map(([x,y])=>[side*x,y]),0,0,-.085,.17);
  plate(unit,m.bronze,points.map(([x,y])=>[side*x*.938,1.42+(y-1.42)*.938]),0,0,-.098,.013);
  const inner=points.map(([x,y])=>[side*x*.878,1.43+(y-1.43)*.851]);
  plate(unit,m.metal,inner,0,0,-.115,.016);
  plate(unit,m.metal,inner,0,0,.086,.018);
  for(const s of [-1,1]){
    const bar=box(unit,m.bronze,side*.606,1.72,s*.120,.114,1.493,.038);
    bar.rotation.z=-side*.271;
  }
  wall(side*5.871,z,side*9.034,z,.104);
}

function desk(g,m,wall){
  const shape=[[-1.955,7.843],[-1.654,7.281],[1.656,7.281],[1.967,7.842],
    [1.967,10.616],[1.442,11.046],[-1.442,11.046],[-1.955,10.611]];
  const inset=f=>shape.map(([x,z])=>[x*f,9.16+(z-9.16)*f]);
  slab(g,m.charcoal,inset(.948),.345,.690);
  slab(g,m.bronze,inset(.969),.569,.298,.024);
  slab(g,m.metal,shape,.772,.159,.018);
  slab(g,m.trim,inset(.963),.867,.049,.016);
  slab(g,m.glassDark,inset(.801),.912,.031,.009);
  for(const [i,a] of shape.entries())wall(...a,...shape[(i+1)%shape.length],.036);
  for(const x of [-.708,.703]){
    const screen=place(g,'Central observation console',x,8.774,0);
    screen.position.y=1.041;
    screen.rotation.x=-1.04;
    readout(screen,m,.927,0,0);
  }
  for(let i=0;i<11;i++){
    box(g,i%4===2?m.amber:m.teal,(i-5)*.259,.938,8.145,.151,.024,.058);
    box(g,m.metal,(i-5)*.259,.938,7.996,.144,.021,.052);
  }
  box(g,m.charcoal,0,.589,7.254,2.266,.343,.073);
  const marker=place(g,'Observation desk plaque',0,7.205,Math.PI);
  letters(marker,'OBSERVATION',m.trim,1.88,.607,.161,.008);
}

function supply(g,m,wall,side){
  const x=side*6.25;
  const isClean=side<0;
  const alcove=place(g,isClean?'Clean supply alcove':'Patient support alcove',x,18.503,0);
  for(const s of [-1,1]){
    box(alcove,m.wall,s*1.683,1.657,0,1.392,3.314,.185);
    box(alcove,m.bronze,s*1.024,1.340,-.001,.201,2.680,.267);
    box(alcove,m.teal,s*1.019,1.516,-.154,.046,1.432,.022);
  }
  box(alcove,m.charcoal,0,2.940,0,2.005,.678,.224);
  title(alcove,m,isClean?'CLEAN SUPPLY':'PATIENT SUPPORT',0,2.978,-.125,3.66,true,.137);
  for(const s of [-1,1]){
    const a=x+s*1.024,b=x+s*2.385;
    wall(a,18.503,b,18.503,.141);
  }
  wall(side*3.864,18.503,side*3.864,21.29,.153);
  box(g,m.wall,side*3.864,1.655,19.903,.227,3.31,2.80);
  const cabinet=place(g,isClean?'Shelved medical stock':'Patient service counter',x,20.649,Math.PI);
  box(cabinet,m.charcoal,0,.598,0,4.02,1.196,.655);
  box(cabinet,m.bronze,0,.804,.358,3.816,.704,.199);
  box(cabinet,m.trim,0,1.220,.081,4.14,.098,.812);
  if(isClean){
    box(cabinet,m.charcoal,0,2.073,-.062,4.067,1.395,.096);
    for(const h of [1.692,2.183,2.671]){
      box(cabinet,m.metal,0,h,.117,3.828,.065,.472);
      for(let i=0;i<6;i++){
        const u=(i-2.5)*.525;
        box(cabinet,i%3?m.wall:upholstery,u,h+.123,.193,.333,.176,.274);
        box(cabinet,m.trim,u,h+.143,.337,.134,.029,.022);
      }
    }
  }else{
    readout(cabinet,m,1.567,2.04,.068);
    for(const s of [-1,1]){
      const bottle=put(cabinet,new T.CylinderGeometry(.084,.094,.196,10),m.metal,s*1.42,1.360,.222);
      bottle.name='Patient support dispenser';
      box(cabinet,m.wall,s*1.483,1.378,.063,.283,.220,.238);
    }
  }
  rectangle(cabinet,wall,2.08,.456,0,.07,.041);
}

export function recoveryWard(m){
  const g=group('Noncritical care and recovery ward');
  const walls=[];
  const wall=(...e)=>walls.push(e);
  shell(g,m,wall);
  for(const s of [-1,1]){
    for(const [i,z] of bayCenters.entries()){
      bayBackdrop(g,m,wall,s,z);
      sceneBed(g,m,wall,s,z,i+1+(s===1?bayCenters.length:0));
    }
    for(const z of [5.755,8.705,11.655,14.605,17.555])divider(g,m,wall,s,z);
    supply(g,m,wall,s);
  }
  desk(g,m,wall);
  // Printed p. 101 identifies two Level 13 noncritical-care wards. The
  // faceted infirmary on p. 102 informs the surfaces and equipment vocabulary.
  // Bed count, observation island and fitted room layout are reconstructed.
  return {
    mesh:batch(g),walls,beds:2*bayCenters.length,
    path:wardPath,
    views:[
      {name:'Observation desk',point:[0,4.43],target:[0,9.16],pitch:-.10},
      {name:'Recovery beds',point:[3.72,12.17],target:[6.83,13.13],pitch:-.14},
      {name:'Ward support',point:[6.25,17.99],target:[6.49,20.37],pitch:-.065},
    ],
  };
}
