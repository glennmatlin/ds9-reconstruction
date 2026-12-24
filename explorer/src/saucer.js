import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {opsShafts} from './ops-fit.js';
import {letters} from './fronts.js';

const count=64,ceiling=3.33,thickness=.18;
const shafts=[
  ...opsShafts.map(([l,n,r,f])=>[l,r,n,f]),
  [-1.95,1.95,2.66,6.40],[-14.38,-7.50,1.55,5.15],
];
const west=[[-18.45,-7.42],[-12.0,-7.42],[-10.72,-6.95],[-10.72,.20],
  [-11.93,.90],[-18.43,.90],[-20.85,-1.22],[-20.4,-5.8]];
const east=[[10.82,2.6],[10.82,-5.9],[12.42,-7.82],[17.72,-7.82],
  [19.30,-5.27],[19.3,.87],[17.52,2.6]];
const westLower=[[-16.1,-8.1],[-12,-8.1],[-10.72,-6.86],[-10.72,.04],
  [-12,.96],[-16.6,.96],[-17.91,-.63],[-17.25,-5.88]];
const eastLower=[[10.75,3.42],[10.75,-5.87],[11.91,-7.0],[15.85,-7.0],
  [17.35,-4.84],[17.35,1.45],[16.12,3.42]];
export const saucerPlans={
  2:{
    radius:23.96,
    name:'Command support',
    rooms:[
      {name:'Command briefing',foot:[[-10.9,8.3],[-4.4,8.3],[-3.05,9.65],[-3.05,17.15],
        [-5.3,19.45],[-12.3,18.3],[-14.05,15.55],[-13.35,10.75]],door:0,kind:'brief'},
      {name:'Systems liaison',foot:[[3.33,8.2],[11.9,8.2],[14.7,10.85],[14.0,15.95],
        [10.97,18.64],[4.8,19.9],[3.33,18.18]],door:0,kind:'liaison'},
      {name:'Equipment service',foot:west,door:0,kind:'service'},
      {name:'Communications support',foot:east,door:6,kind:'comms'},
      {name:'Vertical services',foot:[[9.4,-9.05],[-9.4,-9.05],[-10.52,-10.72],[-8.7,-16.57],
        [-5.53,-20.32],[5.53,-20.32],[8.7,-16.57],[10.52,-10.72]],door:0,kind:'riser'},
    ],
    path:[[-6.4,4.235],[-7.65,6.83],[-7.65,10.54],[-7.65,6.83],[-3.65,6.83],
      [-3.65,-4.82],[-10.15,-8.27],[-15.225,-8.27],[-15.225,-5.66],[-15.225,-8.27],
      [-10.15,-8.27],[-8.54,-6.78],[0,-6.78],[0,-12.15],[0,-6.78],
      [3.65,-4.82],[3.65,4.58],[14.17,4.58],[14.17,.29],[14.17,4.58],
      [7.615,6.83],[7.615,10.58],[7.615,7.12],[4.46,7.12],[0,8.8]],
    views:[
      {name:'Command briefing',point:[-7.65,10.54],target:[-8.53,13.61],pitch:-.13},
      {name:'Systems liaison',point:[7.615,10.58],target:[9.07,14.15],pitch:-.10},
      {name:'Command risers',point:[0,-12.15],target:[0,-17.74],pitch:.04},
    ],
  },
  3:{
    radius:19.96,
    name:'Environmental support',
    rooms:[
      {name:'Atmospheric handling',foot:[[-8.7,7.4],[-3.48,7.4],[-2.65,8.65],[-2.65,15.55],
        [-4.4,17.34],[-9.55,16.32],[-11.30,14.39],[-11.75,10.25]],door:0,kind:'air'},
      {name:'Fluid conditioning',foot:[[3.22,7.42],[10.3,7.42],[12.75,9.68],[11.97,13.5],
        [8.85,16.35],[4.32,17.36],[3.22,15.97]],door:0,kind:'fluid'},
      {name:'Filter service',foot:westLower,door:0,kind:'filter'},
      {name:'Supply and recovery',foot:eastLower,door:6,kind:'supply'},
      {name:'Environment control',foot:[[5.5,-6.05],[-5.74,-6.05],[-7.9,-8.15],
        [-7.9,-13.7],[-4.5,-16.35],[4.8,-16.35],[7.9,-13.5],[7.9,-8.15]],
      door:0,kind:'control'},
    ],
    path:[[-6.4,4.235],[-6.09,6.63],[-6.09,10.25],[-6.09,6.63],[-3.65,6.63],
      [-3.65,-4.62],[-8.73,-6.86],[-9.12,-9.33],[-14.05,-9.33],[-14.05,-6.51],
      [-14.05,-9.33],[-9.12,-9.33],[-8.73,-6.86],[-7.21,-4.62],[-.12,-4.62],[-.12,-9.21],
      [-.12,-4.62],[3.7,-4.62],[3.7,4.72],[13.435,4.72],[13.435,1.62],
      [13.435,4.72],[6.76,6.41],[6.76,9.97],[6.76,6.60],[2.7,6.76],[2.7,8.24],[0,8.8]],
    views:[
      {name:'Atmospheric handling',point:[-6.09,10.25],target:[-6.82,15.06],pitch:.045},
      {name:'Fluid conditioning',point:[6.76,9.97],target:[7.13,13.92],pitch:.02},
      {name:'Environment control',point:[-.12,-9.21],target:[.04,-13.6],pitch:-.10},
    ],
  },
};

const along=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];
const loop=(r)=>Array.from({length:count},(_,i)=>{
  const q=2*Math.PI*i/count;
  return [r*Math.cos(q),r*Math.sin(q)];
});
function pathFor(shape,points){
  for(const [i,[x,z]] of points.entries()){
    if(i===0)shape.moveTo(x,-z);
    else shape.lineTo(x,-z);
  }
  shape.closePath();
  return shape;
}
function perforated(g,m,outline,y,h){
  const shape=pathFor(new T.Shape(),outline);
  for(const [x,u,z,v] of shafts)
    shape.holes.push(pathFor(new T.Path(),[[x,z],[x,v],[u,v],[u,z]]));
  const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
  geo.rotateX(-Math.PI/2);
  put(g,geo,m,0,y,0);
}

function align(g,name,a,b){
  const node=group(name);
  node.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  node.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
  g.add(node);
  return node;
}
function line(g,m,a,b,y,h,d,outset=0){
  const o=box(g,m,0,y,outset,Math.hypot(b[0]-a[0],b[1]-a[1]),h,d);
  const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
  o.position.x=(a[0]+b[0])/2+outset*Math.sin(angle);
  o.position.z=(a[1]+b[1])/2+outset*Math.cos(angle);
  o.rotation.y=angle;
  return o;
}

function shell(g,m,wall,r){
  const outside=loop(r),inside=loop(r-.23);
  perforated(g,m.deck,outside,-thickness,thickness);
  perforated(g,m.charcoal,outside,ceiling,thickness);
  for(const [i,a] of outside.entries()){
    const j=(i+1)%count,b=inside[i],c=inside[j];
    slab(g,m.wall,[a,outside[j],c,b],ceiling/2,ceiling);
    line(g,m.metal,b,c,.192,.154,.111,.04);
    line(g,m.bronze,b,c,2.99,.20,.167,.044);
    line(g,m.charcoal,b,c,2.731,.085,.103,.032);
    const f=align(g,'Hull ring panel',b,c);
    box(f,i%2?m.charcoal:m.bronze,0,1.254,.008,.170,2.34,.269);
    if(i%4===0){
      box(f,m.amber,.275,1.68,.094,.203,.045,.025);
      box(f,m.metal,.275,1.68,.059,.265,.11,.078);
    }
    wall(...b,...c,.165);
  }
}

function partition(g,m,wall,a,b,r=.145){
  line(g,m.wall,a,b,ceiling/2,ceiling,.168);
  for(const sign of [-1,1]){
    line(g,m.rust,a,b,.217,.204,.058,sign*.094);
    line(g,m.charcoal,a,b,2.983,.235,.075,sign*.110);
    line(g,m.bronze,a,b,2.83,.040,.065,sign*.121);
  }
  wall(...a,...b,r);
}
function placard(g,m,label,d,y,z,angle){
  const face=group(label);
  face.position.set(0,y,z);
  face.rotation.y=angle;
  g.add(face);
  box(face,m.bronze,0,0,0,d,.353,.097);
  box(face,m.charcoal,0,0,.056,d-.104,.273,.032);
  letters(face,label,m.trim,d-.427,0,.134,.078);
  for(const s of [-1,1])box(face,m.teal,s*(d*.5-.112),0,.078,.042,.138,.012);
}

function portal(g,m,wall,a,b,label,width=2.26){
  const size=Math.hypot(a[0]-b[0],a[1]-b[1]),f=width/size;
  const left=along(a,b,(1-f)/2),right=along(a,b,(1+f)/2);
  partition(g,m,wall,a,left);partition(g,m,wall,right,b);
  const fob=align(g,label,a,b);
  box(fob,m.charcoal,0,2.979,0,width+.08,.702,.187);
  box(fob,m.bronze,0,2.718,0,width+.139,.285,.318);
  box(fob,m.luminous,0,2.561,0,width-.311,.024,.178);
  for(const s of [-1,1]){
    box(fob,m.bronze,s*(width*.5+.076),1.368,0,.148,2.735,.328);
    box(fob,m.charcoal,s*(width*.5+.053),1.358,0,.053,2.584,.363);
    box(fob,m.amber,s*(width*.5+.053),1.47,-.191,.027,.715,.022);
    box(fob,m.amber,s*(width*.5+.053),1.47,.191,.027,.715,.022);
  }
  placard(fob,m,label.toUpperCase(),Math.min(size-.14,width+.71),2.968,-.142,Math.PI);
}

function shaftEnclosures(g,m,wall,number){
  const seal=(x,u,z,v,front)=>{
    const pad=.127,end=v+(front?.220:pad);
    partition(g,m,wall,[x-pad,z-pad],[x-pad,end]);
    partition(g,m,wall,[u+pad,z-pad],[u+pad,end]);
    partition(g,m,wall,[x-pad,z-pad],[u+pad,z-pad]);
    if(front)portal(g,m,wall,[u+.38,end],[x-.38,end],'Turbolift 0'+number,3.44);
    else partition(g,m,wall,[x-pad,end],[u+pad,end]);
  };
  seal(...shafts[0],false);seal(...shafts[1],false);seal(...shafts[2],true);
  const name=align(g,'Saucer landing identification',[-1.70,7.96],[1.70,7.96]);
  box(name,m.brass,0,.005,0,3.40,.01,.043);
  box(name,m.tile,0,.003,-.694,3.40,.006,1.348);
  box(name,m.luminous,0,3.245,.44,2.80,.033,.148);
}

function room(g,m,wall,r){
  const node=group(r.name);g.add(node);
  const center=r.foot.reduce(([x,z],[u,v])=>[x+u/r.foot.length,z+v/r.foot.length],[0,0]);
  const offset=amount=>r.foot.map(p=>along(center,p,amount));
  slab(node,m.tile,offset(.868),.002,.004);
  for(const [i,p] of r.foot.entries()){
    const q=r.foot[(i+1)%r.foot.length];
    if(i===r.door)portal(node,m,wall,p,q,r.name);
    else partition(node,m,wall,p,q);
  }
  for(const [i,p] of offset(.81).entries()){
    const q=offset(.81)[(i+1)%r.foot.length];
    line(node,m.charcoal,p,q,3.266,.116,.31);
    line(node,m.metal,p,q,3.198,.047,.264);
    line(node,m.luminous,along(p,q,.075),along(p,q,.925),3.162,.029,.112);
  }
  const poly=offset(.94);
  for(const [i,p] of poly.entries())line(node,m.brass,p,poly[(i+1)%poly.length],.005,.005,.022);
  return node;
}

function bond(wall,x,z,w,d){
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
  wall(a,c,b,c,.039);wall(b,c,b,e,.039);
  wall(b,e,a,e,.039);wall(a,e,a,c,.039);
}
function fixture(g,name,x,z,face=0){
  const n=group(name);n.position.set(x,0,z);n.rotation.y=face;g.add(n);return n;
}
function console(g,m,wall,x,z,w,face=0){
  const n=fixture(g,'Standing console',x,z,face),c=Math.abs(Math.cos(face)),s=Math.abs(Math.sin(face));
  slab(n,m.charcoal,[[-w*.5,-.47],[w*.5,-.47],[w*.5,.315],
    [w*.42,.46],[-w*.42,.46],[-w*.5,.315]],.063,.126);
  box(n,m.bronze,0,.494,-.07,w-.15,.839,.69);
  box(n,m.cream,0,.963,0,w,.151,.96);
  const stations=Math.max(2,Math.floor(w/.63));
  for(let i=0;i<stations;i++){
    const u=(i-(stations-1)/2)*.51;
    const screen=box(n,m.glassDark,u,1.062,-.12,.411,.051,.46);
    screen.rotation.x=-.16;
    box(n,m.teal,u,1.096,-.166,.285,.017,.053);
    box(n,m.amber,u-.124,1.082,.107,.027,.028,.034);
    for(const k of [-1,0,1])box(n,m.trim,u+k*.077,1.082,.157,.040,.019,.036);
  }
  bond(wall,x,z,c*w+s*.96,s*w+c*.96);
}
function bank(g,m,wall,x,z,w,d,count,face=0){
  const n=fixture(g,'Service cabinet bank',x,z,face),c=Math.abs(Math.cos(face)),s=Math.abs(Math.sin(face));
  box(n,m.charcoal,0,1.42,0,w,2.84,d);
  for(let i=0;i<count;i++){
    const u=((i+.5)/count-.5)*w,k=w/count;
    box(n,m.bronze,u,1.49,d/2+.014,k-.085,2.523,.058);
    box(n,m.metal,u,1.13,d/2+.048,k-.211,1.43,.028);
    box(n,m.glassDark,u,2.136,d/2+.053,k-.210,.488,.04);
    for(let j=0;j<6;j++)box(n,j%3===1?m.bronze:m.charcoal,u,.669+j*.169,d/2+.069,k-.28,.048,.019);
    box(n,i%3===0?m.amber:m.teal,u,2.142,d/2+.082,k*.45,.032,.013);
  }
  bond(wall,x,z,c*w+s*(d+.18),s*w+c*(d+.18));
}

function column(g,m,wall,x,z,r,palette,machine){
  const n=fixture(g,machine?'Fluid storage column':'Air-handling riser',x,z);
  const cylinder=(mat,y,top,bot,h)=>put(n,new T.CylinderGeometry(top,bot,h,12),mat,0,y,0);
  cylinder(m.charcoal,.17,r+.072,r+.072,.34);
  cylinder(m.bronze,.405,r*.95,r+.06,.17);
  cylinder(palette,1.505,r*.881,r*.881,2.09);
  cylinder(m.charcoal,2.626,r*.89,r*.91,.207);
  cylinder(m.bronze,2.845,r*.56,r*.86,.232);
  cylinder(m.metal,3.109,r*.56,r*.56,.296);
  for(const s of [-1,1]){
    box(n,m.bronze,s*r*.617,1.109,-r*.655,.099,1.421,.15);
    box(n,m.glassDark,s*r*.236,1.33,-r*.874,.11,.95,.102);
    box(n,m.teal,s*r*.236,1.317,-r*.928,.039,.828,.018);
  }
  wall(x,z,x,z,r+.077);
}

function briefing(g,m,wall){
  const x=-9.0,z=13.75;
  const shape=[[-1.09,-1.72],[-.70,-2.18],[.70,-2.18],[1.09,-1.72],
    [1.09,1.72],[.70,2.18],[-.70,2.18],[-1.09,1.72]];
  const n=fixture(g,'Briefing table',x,z);
  slab(n,m.charcoal,shape.map(p=>p.map(v=>v*.72)),.413,.826);
  slab(n,m.bronze,shape,.894,.145,.043);
  slab(n,m.glassDark,shape.map(p=>p.map(v=>v*.87)),1.016,.025);
  for(const s of [-1,1]){
    for(const k of [-1.43,0,1.43]){
      const a=s*1.67,b=k;
      box(n,m.metal,a,.367,b,.485,.733,.553);
      box(n,m.wall,a,.535,b,.520,.110,.628);
      box(n,m.bronze,a+s*.199,.728,b,.155,.359,.619);
      bond(wall,x+a,z+b,.572,.655);
    }
    box(n,m.teal,s*.67,1.04,0,.067,.018,2.86);
  }
  bond(wall,x,z,2.28,4.47);
  bank(g,m,wall,-8.39,17.33,4.35,.68,5,Math.PI);
}
function furnish(g,m,wall,kind){
  switch(kind){
  case 'brief': briefing(g,m,wall);break;
  case 'liaison':
    console(g,m,wall,9.07,14.15,2.70,Math.PI);
    bank(g,m,wall,5.70,14.78,4.2,.64,5,Math.PI*.5);
    bank(g,m,wall,9.14,17.38,3.87,.64,4,Math.PI);
    break;
  case 'service':
    bank(g,m,wall,-15.31,-1.06,6.32,.82,6,Math.PI);
    console(g,m,wall,-18.56,-4.23,1.69,Math.PI/2);
    break;
  case 'comms':
    bank(g,m,wall,14.10,-5.22,4.68,.84,5);
    console(g,m,wall,17.10,-2.05,2.19,-Math.PI/2);
    break;
  case 'riser':
    for(const s of [-1,1]){
      for(const z of [-13.6,-16.45,-18.12])column(g,m,wall,s*3.12,z,.55,m.metal,false);
      bank(g,m,wall,s*6.34,-13.83,5.21,.81,6,-s*Math.PI*.5);
    }
    console(g,m,wall,0,-17.74,2.28,Math.PI);
    break;
  case 'air':
    bank(g,m,wall,-9.61,12.66,3.60,.85,4,Math.PI*.5);
    for(const x of [-8.15,-6.82,-5.48])column(g,m,wall,x,15.12,.51,m.metal,false);
    console(g,m,wall,-3.93,12.32,2.49,-Math.PI/2);
    break;
  case 'fluid':
    for(const x of [5.67,8.62])column(g,m,wall,x,13.92,.94,m.metal,true);
    console(g,m,wall,10.72,10.68,2.10,-Math.PI/2);
    break;
  case 'control':
    bank(g,m,wall,0,-15.28,5.20,.76,7);
    console(g,m,wall,.04,-13.60,3.02);
    for(const s of [-1,1])bank(g,m,wall,s*5.53,-11.32,3.61,.79,4,-s*Math.PI*.5);
    break;
  case 'filter':
    bank(g,m,wall,-13.92,-.65,5.13,.88,6,Math.PI);
    console(g,m,wall,-15.23,-4.12,1.63,Math.PI/2);
    break;
  case 'supply':
    bank(g,m,wall,14.0,-4.96,4.68,.88,5);
    console(g,m,wall,15.84,-.54,2.19,-Math.PI/2);
    break;
  }
}

export function saucerDeck(m,number){
  const plan=saucerPlans[number];
  if(!plan)throw new RangeError('Saucer deck must be Level 2 or 3');
  const g=group(plan.name),walls=[];
  const wall=(...edge)=>walls.push(edge);
  shell(g,m,wall,plan.radius);
  shaftEnclosures(g,m,wall,number);
  for(const r of plan.rooms)furnish(room(g,m,wall,r),m,wall,r.kind);
  // The manual names the Level 3 atmosphere and fluid systems. Its Ops
  // cutaway supplies forms and finishes. Both support deck plans are fitted.
  return {mesh:batch(g),walls,path:plan.path,views:plan.views};
}
