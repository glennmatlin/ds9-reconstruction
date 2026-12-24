import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {portholes as ports,portHeight,segments as circles} from './freight-windows.js';
import {letters} from './fronts.js';
import {exitOffset,exitHalf} from './port-four-plan.js';

const half=11.4, depth=25.60, deck=3.72, gallery=18;
const stairX=7.55, stairHalf=1.24, toe=10.9, steps=22;
const tread=(gallery-toe)/steps, rise=deck/steps;
const roof=12.68, shoulder=9.38;
const modulePitch=3.20, modules=8;

export function cargoHeight([x,z]) {
  if(z>=gallery&&z<=depth&&Math.abs(x)<=half)return deck;
  if(z<=toe||z>=gallery||Math.abs(x-stairX)>stairHalf)return 0;
  return deck*(z-toe)/(gallery-toe);
}

const stairs=[[stairX,9.6],[stairX,10.93],[stairX,13.3],[stairX,16.3],[stairX,18.8],[stairX,20.25]];
export const cargoPath=[
  [0,-2.4],[0,2.35],[0,7.25],[-3.26,11.3],[-3.24,14.64],[2.22,14.52],[3.49,9.61],
  ...stairs,[1.8,20.25],[-6.76,20.25],[-6.76,22.7],[-.5,22.7],[7.55,22.3],
  ...stairs.slice().reverse(),[3.37,9.48],[0,6.55],[0,1.2],[0,-2.4],
];

export const cargoViews=[
  {name:'Cargo Bay Four',point:[0,2.35],target:[1.0,19.8],pitch:.20},
  {name:'Freight handling',point:[-3.24,14.64],target:[7.45,18.0],pitch:.19},
  {name:'Freight gallery',point:[6.0,21.1],target:[-4.5,23.7],pitch:.105},
];

const point=p=>new T.Vector3(...p);
const face2D=points=>new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
const portPoints=(cx,r)=>Array.from({length:circles},(_,i)=>{
  const a=i*2*Math.PI/circles;
  return new T.Vector2(cx+r*Math.cos(a),portHeight+r*Math.sin(a));
});

function beam(g,m,name,a,b,width,thickness){
  const start=point(a),end=point(b),axis=end.clone().sub(start);
  const p=start.clone().lerp(end,.5);
  const mesh=box(g,m,p.x,p.y,p.z,width,axis.length()+.004,thickness);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  mesh.name=name;
  return mesh;
}

function rail(g,m,name,a,b,r=.036){
  const start=point(a),end=point(b),axis=end.clone().sub(start);
  const mesh=put(g,new T.CylinderGeometry(r,r,axis.length()+.01,8),m,...start.lerp(end,.5));
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  mesh.name=name;
}

function floorMark(g,m,x,z,w,d,y=.006){
  return box(g,m,x,y,z,w,.008,d);
}

function returnWall(g,m,wall,clear){
  const center=exitOffset,pocket=2.08,outer=half-.234;
  const panel=(start,end,y0,y1,a=0,b=.208)=>
    box(g,m.wall,(start+end)/2,(y0+y1)/2,(a+b)/2,end-start,y1-y0,b-a);
  panel(-half,center-pocket,0,shoulder);
  panel(center+pocket,-clear,0,shoulder);
  panel(center-pocket,center+pocket,2.77,shoulder);
  for(const s of [-1,1]){
    const [a,b]=[center+s*pocket,center+s*exitHalf].sort((x,y)=>x-y);
    panel(a,b,0,2.77,0,.018);panel(a,b,0,2.77,.182,.208);
    panel(a,b,2.61,2.77,.018,.182);
  }
  wall(-outer,0,center-exitHalf,0,.075);
  wall(center+exitHalf,0,-clear,0,.075);
}

function roomShell(g,m,wall){
  box(g,m.deck,0,-.10,depth/2,2*half,.20,depth);
  // Shared wall and sloping roof panels seal the tall physical volume.
  for(const s of [-1,1]){
    box(g,m.charcoal,s*(half-.117),shoulder/2,depth/2,.234,shoulder,depth);
    wall(s*(half-.234),0,s*(half-.234),depth,.075);
    beam(g,m.charcoal,'Sloped cargo hold roof',[s*(half-.17),shoulder-.09,depth/2],
      [s*5.29,roof-.095,depth/2],.24,depth-.018);
  }
  box(g,m.charcoal,0,roof-.095,depth/2,10.82,.19,depth);
  const cap=[[-half+.04,shoulder-.18],[-5.26,roof-.10],[5.26,roof-.10],[half-.04,shoulder-.18]];
  const gable=new T.ExtrudeGeometry(face2D(cap),{depth:.16,bevelEnabled:false});
  put(g,gable,m.charcoal,0,0,.012);
  put(g,gable,m.charcoal,0,0,depth-.16);

  const clear=2.10;
  for(const s of [-1,1]){
    if(s<0)returnWall(g,m,wall,clear);
    else{
      box(g,m.wall,s*(half+clear)/2,shoulder/2,.104,half-clear,shoulder,.208);
      wall(s*clear,0,s*(half-.234),0,.075);
    }
    wall(s*2.27,.236,s*2.51,.236,.207);
    box(g,m.rust,s*2.277,1.49,.235,.334,2.98,.37);
    box(g,m.teal,s*2.172,1.47,.418,.055,1.92,.053);
    box(g,m.brass,s*2.51,1.49,.235,.068,2.40,.271);
  }
  box(g,m.wall,0,(shoulder+3.30)/2,.125,4.20,shoulder-3.30,.164);
  box(g,m.charcoal,0,3.786,.259,4.84,.813,.285);
  box(g,m.glassDark,0,3.792,.41,4.60,.57,.058);
  box(g,m.bronze,0,3.413,.244,4.47,.182,.284);
  letters(g,'CARGO BAY FOUR',m.luminous,3.91,3.783,.25,.448);
  const outward=group('Cargo Bay Four outward number');
  outward.rotation.y=Math.PI;outward.position.z=.056;g.add(outward);
  box(outward,m.charcoal,0,3.789,.019,4.44,.555,.024);
  letters(outward,'CARGO BAY FOUR',m.luminous,3.87,3.789,.24,.037);

  for(const s of [-1,1]){
    floorMark(g,m.cream,2.68*s,9.13,.18,17.86);
    floorMark(g,m.rust,2.51*s,8.93,.043,17.46);
  }
  floorMark(g,m.ink,0,9.11,4.29,.079);
  let z=.55;
  for(let i=0;i<17;i++,z+=.93){
    floorMark(g,m.ink,0,z,5.24,.025);
    for(const s of [-1,1])floorMark(g,i%4===0?m.amber:m.bronze,s*3.26,z,.64,.040);
  }
}

function liner(g,m,s,z0){
  const left=z0+.58,right=z0+modulePitch-.58,low=.54,high=2.08;
  const plate=(mat,a,b,h0,h1,u=11.079,thickness=.128)=>
    box(g,mat,s*u,(h0+h1)/2,(a+b)/2,thickness,h1-h0,b-a);
  plate(m.wall,z0,left,0,8.74);
  plate(m.wall,right,z0+modulePitch,0,8.74);
  plate(m.wall,left,right,0,low);
  plate(m.wall,left,right,high,8.74);
  plate(m.charcoal,left,right,low,high,11.151,.019);
  for(const z of [left,right])box(g,m.metal,s*11.081,(high+low)/2,z,.123,high-low,.090);
  for(const y of [low,high])plate(m.metal,left,right,y-.038,y+.038,11.082,.120);
  const mid=(left+right)/2;
  plate(m.charcoal,left+.125,mid+.235,low+.127,high-.148,11.129,.061);
  plate(m.wall,mid+.290,right-.125,low+.128,high-.149,11.128,.053);
  for(let i=0;i<6;i++)plate(m.metal,left+.214,mid+.112,.782+i*.168,.827+i*.168,11.082,.031);
  plate(m.bronze,mid+.420,right-.287,1.566,1.700,11.085,.037);
  for(const y of [2.82,5.63,8.74])plate(m.metal,left,right,y-.052,y+.052,11.013,.083);
}

function ribs(g,m,wall){
  // The north wall breaks in the Stage 4 drawing average 3.196 m.
  // Carry that rhythm through the fitted 25.60 m room and retain its
  // crowned section, clear hoist span and unbroken aft window bulkhead.
  for(let i=0;i<modules;i++){
    const z=i*modulePitch;
    for(const sign of [-1,1])liner(g,m,sign,z);
    if(i===0)continue;
    for(const s of [-1,1]){
      const foot=z>=gallery?deck:0;
      const x=s*10.932;
      wall(x,z-.219,x,z+.219,.228);
      box(g,m.charcoal,x,(foot+7.21)/2,z,.450,7.21-foot,.486);
      box(g,m.metal,s*10.692,(foot+7.19)/2,z,.051,7.08-foot,.373);
      const frame=[[s*10.93,7.18],[s*10.29,9.27],[s*6.35,11.64],[s*5.07,12.04]];
      for(let j=1;j<frame.length;j++){
        const [a,h]=frame[j-1],[b,k]=frame[j];
        beam(g,m.charcoal,'Raked freight frame',[a,h,z],[b,k,z],.519,.486);
        beam(g,m.metal,'Freight frame cover',[a,h,z-.257],[b,k,z-.257],.371,.047);
      }
      box(g,m.wall,x,foot+.32,z,.485,.55,.524);
    }
    box(g,m.charcoal,0,12.046,z,10.24,.386,.486);
    box(g,m.metal,0,11.895,z-.258,10.23,.096,.048);
  }
  for(const x of [-5.05,0,5.05]){
    beam(g,m.charcoal,'Longitudinal upper truss chord',[x,12.153,.14],[x,12.153,25.45],.271,.244);
  }
  for(let i=0;i<modules;i++){
    const a=i*modulePitch+.20,b=(i+1)*modulePitch-.20;
    for(const s of [-1,1]){
      beam(g,m.metal,'Overhead diagonal brace',[s*.125,12.16,i%2?a:b],[s*4.99,12.16,i%2?b:a],.173,.177);
    }
  }
}

function undercroft(g,m,wall){
  const recess=.182;
  box(g,m.charcoal,0,deck/2,(gallery+depth+recess)/2,2*half,deck,depth-gallery-recess)
    .name='Solid freight platform plinth';
  box(g,m.charcoal,stairX,deck/2,gallery+recess/2,2*stairHalf,deck,recess);
  box(g,m.tile,0,deck-.032,(gallery+depth)/2,2*half,.064,depth-gallery).name='Freight gallery deck';
  for(const [a,b] of [[-half,stairX-stairHalf],[stairX+stairHalf,half]]){
    wall(a,gallery,b,gallery,.083);
    box(g,m.bronze,(a+b)/2,deck-.278,gallery+.012,b-a,.434,.22);
    box(g,m.rust,(a+b)/2,deck-.618,gallery+.018,b-a,.25,.114);
    const left=Math.max(-half+.090,a), right=Math.min(half-.090,b);
    for(const h of [.57,1.04])rail(g,h>.9?m.metal:m.bronze,'Gallery guardrail',
      [left,deck+h,gallery+.063],[right,deck+h,gallery+.063],h>.9?.051:.036);
    const n=Math.ceil((b-a)/1.45);
    for(let i=0;i<=n;i++){
      const x=left+(right-left)*i/n;
      rail(g,m.metal,'Gallery stanchion',[x,deck+.02,gallery+.063],[x,deck+1.04,gallery+.063],.039);
    }
    const nPanels=Math.floor((b-a)/1.30);
    const pitch=(b-a)/nPanels;
    const face=(mat,x1,x2,y1,y2,dz,thickness)=>
      box(g,mat,(x1+x2)/2,(y1+y2)/2,gallery+dz,x2-x1,y2-y1,thickness);
    face(m.wall,a,b,0,.48,.083,.168);
    face(m.wall,a,b,2.49,deck,.083,.168);
    for(let i=0;i<nPanels;i++){
      const start=a+i*pitch,end=start+pitch,x=(start+end)/2;
      face(m.wall,start,start+.208,.48,2.49,.086,.168);
      face(m.wall,end-.208,end,.48,2.49,.086,.168);
      face(m.wall,start+.208,end-.208,.61,2.37,.153,.036);
      face(m.charcoal,start+.278,end-.278,1.659,2.249,.129,.031);
      for(let j=0;j<4;j++)face(m.metal,start+.350,end-.350,1.745+j*.121,1.776+j*.121,.113,.024);
      box(g,m.metal,x,.836,gallery+.125,pitch*.39,.070,.069);
    }
  }
  for(const s of [-1,1]){
    const x=stairX+s*stairHalf;
    wall(x,toe,x,gallery,.109);
    for(const h of [.54,1.04])rail(g,h>1?m.metal:m.bronze,'Inclined stair rail',
      [x,h,toe+.02],[x,deck+h,gallery-.012],h>1?.046:.034);
    for(let i=0;i<=4;i++){
      const t=i/4, y=deck*t, z=toe+(gallery-toe)*t;
      rail(g,m.metal,'Stair upright',[x,y+.045,z],[x,y+1.03,z],.041);
    }
  }
  for(let n=0;n<steps;n++){
    const y=(n+.5)*rise, z=toe+(n+.5)*tread;
    box(g,m.charcoal,stairX,y/2,z,2*stairHalf,y,tread+.001).name='Solid stair riser';
    box(g,m.metal,stairX,y-.019,z,2*stairHalf-.048,.038,tread-.023).name='Freight stair tread';
    box(g,m.brass,stairX,y-.002,z-tread*.457,2*stairHalf-.29,.011,.031).name='Tread edge';
    for(const s of [-1,1])if(n%3===0){
      box(g,m.amber,stairX+s*.994,y-.002,z-tread*.31,.13,.014,.073);
    }
  }
}

function portWall(g,m,cool,wall){
  const screen=face2D([[-half,0],[half,0],[half,shoulder],[5.29,roof-.095],
    [-5.29,roof-.095],[-half,shoulder]]);
  for(const cx of ports)screen.holes.push(new T.Path(portPoints(cx,1.64).reverse()));
  put(g,new T.ExtrudeGeometry(screen,{depth:.106,bevelEnabled:false}),m.wall,0,0,25.007);
  put(g,new T.ShapeGeometry(screen),m.charcoal,0,0,25.318);
  wall(-half,24.745,half,24.745,.085);
  for(const cx of ports){
    // The 697 still shows the opening and bevel. The diameter, count
    // and splayed recess through the hull are fitted.
    const collar=new T.RingGeometry(1.58,1.88,circles);
    put(g,collar,m.bronze,cx,portHeight,24.938);
    const liner=new T.RingGeometry(1.572,1.672,circles);
    put(g,liner,m.trim,cx,portHeight,24.923);
    const edge=new T.TorusGeometry(1.607,.031,6,circles);
    put(g,edge,m.metal,cx,portHeight,24.898);
    put(g,new T.RingGeometry(1.486,1.572,circles),m.ink,cx,portHeight,25.189);
    const bevel=put(g,new T.CylinderGeometry(1.486,1.576,.268,circles,1,true),m.trim,cx,portHeight,25.052);
    bevel.rotation.x=Math.PI/2;
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4;
      const x=cx+1.772*Math.cos(a), y=portHeight+1.772*Math.sin(a);
      const nut=put(g,new T.CylinderGeometry(.054,.054,.071,6),i===7?m.amber:m.metal,x,y,24.916);
      nut.rotation.x=Math.PI/2;
    }
    box(g,m.glassDark,cx,5.30,24.958,2.35,.155,.075);
    for(let i=-3;i<=3;i++)box(g,i===0?cool:m.amber,cx+i*.288,5.30,24.91,.19,.057,.046);
  }
  for(const x of [-10.22,-5.12,0,5.12,10.22]){
    beam(g,m.charcoal,'Round-port bulkhead rib',[x,deck,24.81],[x,9.28,24.81],.282,.247);
    beam(g,m.metal,'Port mullion inlay',[x,deck+.42,24.666],[x,9.13,24.666],.112,.051);
  }
}

function container(g,m,wall,x,z,w,d,h,stacks){
  wall(x-w/2,z-d/2,x+w/2,z-d/2,.07);
  wall(x+w/2,z-d/2,x+w/2,z+d/2,.07);
  wall(x+w/2,z+d/2,x-w/2,z+d/2,.07);
  wall(x-w/2,z+d/2,x-w/2,z-d/2,.07);
  for(let i=0;i<stacks;i++){
    const y=i*h;
    box(g,m.charcoal,x,y+h/2+.02,z,w,h-.04,d);
    box(g,i%2?m.wall:m.rust,x,y+h*.52,z,w-.071,h*.78,d-.071);
    for(const s of [-1,1]){
      box(g,m.metal,x+s*(w/2-.047),y+h/2,z,.082,h-.026,d);
      box(g,m.bronze,x,y+h/2,z+s*(d/2-.041),w-.15,.228,.091);
      for(const k of [-1,1]){
        box(g,m.charcoal,x+k*(w/2-.175),y+h/2,z+s*(d/2-.041),.11,h-.04,.095);
      }
      for(let j=0;j<5;j++)box(g,m.trim,x+s*(w/2+.006),y+h*.47,z+(j-2)*d*.134,.034,h*.39,.061);
      box(g,m.glassDark,x-s*.497,y+h*.68,z+s*(d/2+.009),.56,.255,.04);
      box(g,i===0?m.amber:m.teal,x-s*.6,y+h*.674,z+s*(d/2+.035),.242,.045,.02);
    }
  }
}

export function cargoFour(m,wall) {
  const g=group('Cargo Bay Four');
  const cool=m.luminous.clone();
  cool.name='Blue-white freight truss lamps';
  cool.color.setHex(0xc8e7ff);
  cool.emissive.setHex(0x99ccff);
  roomShell(g,m,wall);
  ribs(g,m,wall);
  undercroft(g,m,wall);
  portWall(g,m,cool,wall);
  for(const args of [[-8.28,4.73,3.12,3.62,1.48,2],[8.06,5.48,3.08,3.24,1.41,2],
    [-8.61,11.46,3.41,3.08,1.28,2]])container(g,m,wall,...args);

  // The manual's antigrav loading equipment supplies the overhead rail and
  // hook assembly. The shown picture does not specify their location in Bay Four.
  for(const x of [-4.28,4.28]){
    box(g,m.charcoal,x,10.82,11.15,.59,.32,14.76);
    box(g,m.rust,x,10.632,11.15,.29,.144,14.56);
    for(let z=4.56;z<18.3;z+=1.17)box(g,m.bronze,x,10.53,z,.45,.12,.19);
  }
  box(g,m.rust,0,10.33,14.12,9.13,.61,.38);
  box(g,m.bronze,0,9.79,14.12,1.69,.52,1.42);
  for(const s of [-1,1]){
    rail(g,m.metal,'Hoist suspension',[s*.29,9.5,14.29],[s*.29,7.63,14.29],.039);
    beam(g,m.bronze,'Antigrav spreader grip',[s*.29,7.64,14.29],[s*.76,7.16,14.29],.17,.21);
  }
  box(g,m.charcoal,0,7.54,14.29,1.051,.194,.686);
  box(g,m.amber,0,7.437,14.29,.587,.062,.326);
  return batch(g);
}
