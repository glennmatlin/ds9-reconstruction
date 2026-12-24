import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';

const half=10.10,depth=17.0,height=8.18,opening=2.10;
const inner=9.92;
const seam=[
  [-inner,7.83],[-7.28,8.71],[-4.44,8.98],[-1.48,9.11],[1.48,9.11],
  [4.44,8.98],[7.28,8.71],[inner,7.83],
];
const glass=new T.MeshStandardMaterial({
  name:'Low-gravity chamber clear laminate',color:0x80abb0,metalness:.04,roughness:.24,
  transparent:true,opacity:.115,depthWrite:false,side:T.DoubleSide,
});
const emitterCopper=new T.MeshStandardMaterial({
  name:'Isolated Cardassian emitter copper',color:0x819b72,metalness:.26,roughness:.59,
});
const chamberDeck=new T.MeshStandardMaterial({
  name:'Reinforced teal test-volume decking',color:0x354a4a,roughness:.83,metalness:.14,
});

export const labPath=[
  [0,-2.40],[0,.60],[0,3.25],[-4.12,4.63],[-4.12,6.99],[-3.18,7.04],
  [0,7.34],[4.74,6.83],[4.31,4.29],[0,3.11],[0,-2.40],
];
export const labViews=[
  {name:'Observation chamber',point:[.045,3.34],target:[.37,13.65],pitch:.125},
  {name:'Environmental controls',point:[4.31,4.29],target:[7.70,3.85],pitch:-.09},
];

function place(g,name,x,z,a=0){
  const unit=group(name);
  unit.position.set(x,0,z);
  unit.rotation.y=a;
  g.add(unit);
  return unit;
}

function bevel(w,h,c){
  const x=w/2,y=h/2;
  return [[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c]];
}

function shape(g,m,points,x,y,z,depth){
  const profile=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
  return put(g,new T.ExtrudeGeometry(profile,{depth,bevelEnabled:false}),m,x,y,z);
}

function plate(g,m,w,h,c,x,y,z,d){
  return shape(g,m,bevel(w,h,c),x,y,z,d);
}

function trace(g,m,[ax,ay],[bx,by],z,w,d){
  const o=box(g,m,(ax+bx)/2,(ay+by)/2,z,Math.hypot(bx-ax,by-ay),w,d);
  o.rotation.z=Math.atan2(by-ay,bx-ax);
}

function collision(g,wall,[[a,b],[c,d]],r){
  const angle=g.rotation.y,x=Math.cos(angle),z=Math.sin(angle);
  wall(g.position.x+x*a+z*b,g.position.z-z*a+x*b,
    g.position.x+x*c+z*d,g.position.z-z*c+x*d,r);
}

function floor(g,m,x,z,w,d,y){
  const mesh=put(g,new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),m,x,y,z);
  return mesh;
}

function header(g,m,x,y,z,title,span,reverse=false){
  const sign=group(title);
  sign.position.set(x,y,z);
  sign.rotation.y=reverse?Math.PI:0;
  g.add(sign);
  plate(sign,m.bronze,span,.637,.115,0,0,-.036,.061);
  plate(sign,m.charcoal,span-.113,.532,.085,0,0,.026,.024);
  plate(sign,m.glassDark,span-.27,.425,.057,0,0,.052,.011);
  letters(sign,title,m.trim,span-.61,.003,.192,.070);
  for(const s of [-1,1])box(sign,m.teal,s*(span/2-.15),0,.072,.037,.219,.011);
}

function shell(g,m,wall){
  floor(g,m.deck,0,depth/2,2*half,depth,0);
  floor(g,chamberDeck,0,13.25,2*inner,7.46,.005);
  box(g,m.charcoal,0,height-.10,depth/2,2*half,.20,depth);
  box(g,m.wall,0,3.966,16.92,2*half,7.932,.16);
  wall(-inner,16.86,inner,16.86,.118);
  for(const s of [-1,1]){
    box(g,m.wall,s*(half-.10),3.995,8.5,.20,7.99,17);
    box(g,m.charcoal,s*(half-.223),.13,8.41,.102,.26,16.82);
    box(g,m.bronze,s*(half-.235),.442,8.40,.094,.063,16.80);
    wall(s*9.75,0,s*9.75,17,.105);
    const w=half-opening;
    box(g,m.wall,s*(opening+w/2),3.999,.121,w,7.998,.222);
    box(g,m.bronze,s*(opening+.096),1.613,.226,.184,3.226,.261);
    box(g,m.charcoal,s*(opening+.071),1.658,.370,.128,3.193,.091);
    box(g,m.teal,s*(opening+.074),1.67,.425,.044,2.53,.025);
    wall(s*(opening+.085),.236,s*inner,.236,.125);
    for(let i=0;i<5;i++){
      const z=1.69+2.94*i;
      const support=place(g,'Ribbed shell plate',s*9.83,z,-s*Math.PI/2);
      plate(support,m.charcoal,2.78,6.57,.358,0,3.65,0,.026);
      plate(support,i%2?m.bronze:m.metal,2.61,6.34,.327,0,3.65,.028,.035);
      shape(support,m.wall,[[-1.20,.49],[1.19,.49],[1.19,2.94],[.81,3.42],[-.81,3.42],
        [-1.20,2.93]],0,0,.066,.024);
      shape(support,m.rust,[[-1.22,3.40],[-.76,3.81],[-.31,6.59],[-.57,6.75],[-1.21,6.46]],
        0,0,.069,.024);
      shape(support,m.metal,[[.07,4.02],[.75,4.02],[1.19,4.36],[1.19,6.43],
        [.91,6.67],[.24,6.67]],0,0,.067,.018);
      for(const y of [1.102,2.878,4.77,6.317]){
        box(support,m.charcoal,.078,y,.108,2.214,.052,.031);
      }
      for(let vane=0;vane<8;vane++){
        box(support,m.charcoal,-.67+vane*.135,5.548,.098,.061,.788,.022);
      }
      box(support,i%4===0?m.amber:m.metal,-.764,2.423,.117,.078,.693,.032);
    }
  }
  box(g,m.wall,0,(3.30+8.01)/2,.18,opening*2,8.01-3.30,.36);
  box(g,m.charcoal,0,3.429,.357,4.24,.254,.16);
  box(g,m.metal,0,3.347,.458,4.21,.081,.189);
  box(g,m.amber,0,3.331,.554,3.45,.028,.023);
  header(g,m,0,3.815,.096,'LOW-GRAVITY LAB',5.36,true);
  for(const s of [-1,1]){
    floor(g,m.tile,s*1.48,3.89,1.11,7.78,.006);
    floor(g,m.brass,s*1.98,3.89,.06,7.78,.009);
    floor(g,m.ink,s*2.127,3.89,.047,7.78,.008);
  }
  for(let track=0;track<7;track++){
    const z=.37+track*1.09;
    floor(g,m.ink,0,z,4.27,.019,.009);
  }
}

function solidInfill(g,m,w,service){
  box(g,m.wall,0,2.91,0,w,5.81,.188);
  plate(g,m.charcoal,w-.212,2.63,.237,0,1.695,-.133,.036);
  plate(g,m.bronze,w-.361,2.44,.192,0,1.695,-.153,.023);
  plate(g,service?m.wall:m.glassDark,w-.47,2.23,.169,0,1.695,-.171,.021);
  for(const s of [-1,1]){
    trace(g,m.charcoal,[s*(w*.31),.585],[s*.190,2.78],-.187,.036,.014);
  }
  if(service){
    box(g,m.charcoal,0,1.697,-.184,.033,2.09,.023);
    for(const s of [-1,1]){
      box(g,m.metal,s*.414,1.514,-.195,.102,.356,.051);
      box(g,m.amber,s*.367,1.519,-.222,.029,.243,.014);
    }
  }else{
    for(let i=0;i<10;i++){
      const y=.80+i*.184;
      box(g,i===7?m.teal:m.metal,.113,y,-.209,w*.624,.042,.025);
    }
  }
  const sign=group('Volume access sign');
  sign.position.set(0,3.236,-.16);
  sign.rotation.y=Math.PI;
  g.add(sign);
  plate(sign,m.charcoal,w-.40,.33,.052,0,0,0,.032);
  letters(sign,service?'CHAMBER ACCESS':'SERVICES',m.trim,w-.60,0,.123,.034);
}

function partition(g,m,wall){
  for(let i=1;i<seam.length;i++){
    const [ax,az]=seam[i-1],[bx,bz]=seam[i];
    const dx=bx-ax,dz=bz-az;
    const w=Math.hypot(dx,dz)+.006;
    const pane=place(g,'Low-gravity pressure partition',(ax+bx)/2,(az+bz)/2,-Math.atan2(dz,dx));
    wall(ax,az,bx,bz,.19);
    box(pane,m.charcoal,0,7.40,0,w,1.38,.28);
    box(pane,m.bronze,0,6.676,0,w,.108,.348);
    box(pane,m.luminous,0,6.608,-.114,w-.188,.031,.073);
    if(i===1||i===seam.length-1){
      solidInfill(pane,m,w,i===1);
      box(pane,m.charcoal,0,6.29,0,w,.955,.28);
      continue;
    }
    const frame=[[-w/2+.12,.725],[w/2-.12,.725],[w/2-.12,5.847],
      [w/2-.46,6.726],[-w/2+.46,6.726],[-w/2+.12,5.847]];
    box(pane,m.charcoal,0,.351,0,w,.70,.24);
    const upper=[[ -w/2,5.82],[-w/2+.41,6.773],[w/2-.41,6.773],[w/2,5.82],
      [w/2,6.86],[-w/2,6.86]];
    shape(pane,m.wall,upper,0,0,-.16,.32);
    const paneWidth=w/2-.056;
    const lower=[[-paneWidth,.660],[paneWidth,.660],[paneWidth,3.45],[-paneWidth,3.45]];
    const top=[[-paneWidth,3.45],[paneWidth,3.45],[paneWidth,5.88],
      [paneWidth-.395,6.805],[-paneWidth+.395,6.805],[-paneWidth,5.88]];
    for(const polygon of [lower,top]){
      put(pane,new T.ShapeGeometry(new T.Shape(polygon.map(([x,y])=>new T.Vector2(x,y)))),glass,0,0,.007);
    }
    for(let j=0;j<frame.length;j++){
      const a=frame[j],b=frame[(j+1)%frame.length];
      trace(pane,m.charcoal,a,b,-.102,.199,.193);
      trace(pane,m.metal,a,b,-.217,.103,.061);
    }
    for(const side of [-1,1]){
      box(pane,m.bronze,side*(w/2-.047),3.445,0,.117,6.890,.31);
      box(pane,m.brass,side*(w/2-.088),3.139,-.194,.037,4.56,.028);
    }
    box(pane,m.bronze,0,3.450,0,w,.113,.171);
    box(pane,m.metal,0,3.465,-.103,w-.031,.057,.058);
    box(pane,m.teal,0,.606,-.161,w-.36,.039,.027);
  }
  const cross=place(g,'Pressure boundary plate',0,8.786,Math.PI);
  header(cross,m,0,4.02,0,'LOW-GRAVITY CHAMBER',3.43);
}

function perimeter(g,m){
  for(const z of [2.10,6.20,10.20,14.84]){
    box(g,m.rust,0,7.741,z,19.88,.511,.485);
    box(g,m.charcoal,0,7.478,z,19.50,.181,.381);
    for(const s of [-1,1]){
      const beam=box(g,m.bronze,s*8.923,7.06,z,2.24,.414,.543);
      beam.rotation.z=s*.641;
      box(g,m.metal,s*8.87,6.942,z,1.73,.083,.478).rotation.z=s*.641;
      box(g,m.charcoal,s*5.16,7.322,z,5.934,.22,.915);
      box(g,m.luminous,s*5.16,7.199,z,5.241,.045,.392);
      for(const x of [-2.522,2.522])box(g,m.bronze,s*5.16+x,7.170,z,.086,.126,.612);
    }
  }
  for(const z of [1.20,3.75,6.32,9.58,12.56,15.42]){
    box(g,m.charcoal,0,7.961,z,5.85,.095,1.19);
    for(let i=0;i<6;i++)box(g,m.metal,0,7.889,z-.401+i*.159,5.55,.045,.037);
  }
}

function instrument(g,m,w){
  plate(g,m.charcoal,w,1.56,.187,0,1.405,0,.041);
  plate(g,m.bronze,w-.16,1.407,.145,0,1.407,.044,.037);
  plate(g,m.glassDark,w-.30,1.252,.116,0,1.415,.086,.022);
  const frame=group('Diagnostics readout');
  frame.position.set(-w*.228,1.47,.116);
  g.add(frame);
  put(frame,new T.RingGeometry(.319,.333,24),m.metal,0,0,0);
  put(frame,new T.RingGeometry(.243,.25,24),m.teal,0,0,.003);
  put(frame,new T.RingGeometry(.154,.162,20),m.bronze,0,0,.005);
  trace(frame,m.teal,[-.244,-.014],[.244,-.014],.007,.012,.008);
  trace(frame,m.teal,[0,-.244],[0,.244],.009,.011,.007);
  for(let j=0;j<5;j++){
    const y=1.729-j*.155;
    box(g,m.charcoal,w*.201,y,.120,w*.359,.077,.022);
    box(g,j===3?m.amber:m.teal,w*.173,y,.136,w*(.19-j*.009),.023,.017);
    box(g,m.metal,w*.336,y,.132,.083,.031,.018);
  }
  letters(g,'MAT ISOLATED',m.amber,w*.45,.976,.095,.13);
}

function sample(g,m){
  const sample=group('Inactive gravity-mat service sample');
  sample.position.set(.83,1.012,.125);
  g.add(sample);
  box(sample,m.charcoal,0,.027,0,.672,.056,.912);
  box(sample,m.bronze,0,.063,0,.590,.041,.828);
  const rings=new T.RingGeometry(.024,.032,12).rotateX(-Math.PI/2);
  for(let col=-2;col<=2;col++)for(let row=-2;row<=2;row++){
    const x=col*.105,z=row*.151;
    box(sample,m.metal,x,.096,z,.0967,.022,.1486);
    put(sample,rings,emitterCopper,x,.111,z);
  }
  box(sample,m.brass,-.279,.087,0,.026,.068,.826);
}

function controlDeck(g,m,wall){
  const right=place(g,'Environmental control bench',7.53,4.22,-Math.PI/2);
  box(right,m.charcoal,0,.442,-.096,3.04,.88,.816);
  box(right,m.bronze,0,.725,.178,3.014,.280,.399);
  box(right,m.trim,0,.982,.192,3.22,.111,.686);
  instrument(right,m,2.76);
  sample(right,m);
  for(const side of [-1,1]){
    box(right,m.rust,side*1.041,.328,.34,.872,.471,.084);
    box(right,m.brass,side*1.042,.429,.387,.491,.044,.046);
  }
  for(let i=0;i<8;i++){
    box(right,i%3===1?m.amber:m.teal,-1.14+i*.133,1.051,.455,.079,.027,.075);
  }
  for(const [a,b] of [[[-1.61,-.517],[1.61,-.517]],[[1.61,-.517],[1.61,.537]],
    [[1.61,.537],[-1.61,.537]],[[-1.61,.537],[-1.61,-.517]]])collision(right,wall,[a,b],.048);
  const cabinet=place(g,'Gravity systems service cabinet',-8.07,4.92,Math.PI/2);
  box(cabinet,m.charcoal,0,1.28,0,2.23,2.56,.812);
  plate(cabinet,m.bronze,2.082,2.408,.134,0,1.29,.408,.036);
  plate(cabinet,m.wall,1.925,2.231,.119,0,1.29,.449,.028);
  for(const s of [-1,1]){
    box(cabinet,m.charcoal,s*.691,1.504,.486,.266,.974,.043);
    for(let i=0;i<8;i++){
      box(cabinet,m.metal,s*.691,1.155+i*.097,.519,.209,.039,.033);
    }
    box(cabinet,m.amber,s*.674,2.076,.502,.14,.046,.028);
    box(cabinet,m.rust,s*.325,1.47,.512,.052,.34,.057);
  }
  for(const [a,b] of [[[-1.12,-.42],[1.12,-.42]],[[1.12,-.42],[1.12,.55]],
    [[1.12,.55],[-1.12,.55]],[[-1.12,.55],[-1.12,-.42]]])collision(cabinet,wall,[a,b],.042);
}

function chamber(g,m){
  const bed=place(g,'Empty chamber deck fixtures',0,12.92);
  const foot=[[-4.43,-2.42],[4.42,-2.42],[5.22,-1.60],[5.22,1.67],
    [4.27,2.63],[-4.25,2.63],[-5.22,1.66],[-5.22,-1.57]];
  slab(bed,m.charcoal,foot,.1385,.243,.017);
  slab(bed,m.metal,foot.map(([x,z])=>[x*.970,z*.959]),.270,.079,.015);
  slab(bed,m.deck,foot.map(([x,z])=>[x*.953,z*.932]),.326,.053,.015);
  const ring=new T.RingGeometry(1.344,1.38,48).rotateX(-Math.PI/2);
  put(bed,ring,m.brass,0,.365,0);
  put(bed,new T.RingGeometry(1.429,1.447,48).rotateX(-Math.PI/2),m.bronze,0,.365,0);
  for(const s of [-1,1]){
    floor(bed,m.rust,s*3.78,0,.114,3.58,.365);
    floor(bed,m.brass,s*3.67,0,.042,3.58,.367);
    for(let i=0;i<5;i++){
      box(bed,m.charcoal,s*(1.91+i*.382),.375,1.581,.291,.053,.244);
      box(bed,emitterCopper,s*(1.91+i*.382),.410,1.581,.162,.018,.121);
    }
    box(g,m.charcoal,s*5.62,5.942,13.05,.262,.49,5.52);
    box(g,m.bronze,s*5.42,5.701,13.05,.204,.338,5.62);
    for(const z of [10.60,14.92]){
      put(g,new T.CylinderGeometry(.119,.145,1.365,12),m.metal,s*5.61,6.841,z);
      box(g,m.charcoal,s*4.78,5.531,z,1.69,.131,.278);
    }
  }
  box(g,m.charcoal,0,5.481,13.04,10.52,.59,.958);
  box(g,m.metal,0,5.176,13.04,10.74,.189,.744);
  box(g,m.bronze,0,5.059,13.041,8.85,.152,.582);
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.804;
    box(g,m.charcoal,x,4.966,13.041,.495,.091,.389);
    box(g,i===4||i===5?m.amber:m.luminous,x,4.906,13.041,.362,.032,.253);
  }
  const back=place(g,'Sealed test-volume service rack',0,16.54,Math.PI);
  for(let bay=-1;bay<=1;bay++){
    const x=bay*4.30;
    plate(back,m.charcoal,3.69,3.28,.251,x,2.184,0,.158);
    plate(back,m.bronze,3.47,3.048,.208,x,2.184,.163,.073);
    plate(back,m.glassDark,3.19,2.758,.196,x,2.184,.241,.038);
    for(let i=0;i<12;i++){
      box(back,i%3===0?m.metal:m.charcoal,x+(i-5.5)*.241,2.406,.294,.107,1.681,.029);
    }
    box(back,m.metal,x,1.108,.305,2.792,.13,.112);
    box(back,m.amber,x,1.141,.366,2.113,.041,.024);
  }
}

export function environmentLab(m,wall){
  const g=group('Low-gravity environmental laboratory');
  shell(g,m,wall);
  perimeter(g,m);
  partition(g,m,wall);
  controlDeck(g,m,wall);
  chamber(g,m);
  // The manual identifies six converted Lower Core areas and the 5×5
  // gravity mats. The partition and equipment placement are fitted geometry.
  const fitted=batch(g);
  const glassBatch=fitted.children.find(mesh=>mesh.material===glass);
  glassBatch.castShadow=false;
  glassBatch.receiveShadow=false;
  return fitted;
}
