import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {separatorWall,separatorSocket} from './ore-sockets.js';
import {letters} from './fronts.js';

const half=9.25, depth=28.40, crown=12.49, floor=3.54;
const stairX=-6.60, stairHalf=1.22, toe=10.48, top=17.86, count=22;
const galleryRight=-4.75, galleryBack=26.50;
const tread=(top-toe)/count, riser=floor/count;

export function oreHeight([x,z]){
  if(x>=-half&&x<=galleryRight&&z>=top&&z<=galleryBack)return floor;
  if(z<=toe||z>=top||Math.abs(x-stairX)>stairHalf)return 0;
  return floor*(z-toe)/(top-toe);
}

const serviceStair=[[stairX,9.38],[stairX,10.52],[stairX,13.4],[stairX,16.7],[stairX,18.91],[stairX,22.18]];
export const orePath=[
  [0,-2.40],[0,2.42],[0,4.63],[4.12,5.42],[4.39,12.01],[4.46,18.71],[4.44,25.8],
  [0,26.97],[-3.76,26.98],[-3.75,20.93],[-3.76,13.1],[-3.82,9.33],
  ...serviceStair,[-7.02,24.89],[-5.62,23.66],...serviceStair.slice().reverse(),
  [-3.82,9.32],[-3.82,5.33],[0,4.57],[0,1.2],[0,-2.40],
];
export const oreViews=[
  {name:'Ore Processing Unit',point:[0,2.42],target:[0,22.5],pitch:.154},
  {name:'Ore transfer chute',point:[5.64,7.19],target:[0,19.71],pitch:.312},
  {name:'Ore service gallery',point:[-7.23,18.79],target:[.16,18.17],pitch:.024},
];

const vector=p=>new T.Vector3(...p);
const shape=coords=>new T.Shape(coords.map(p=>new T.Vector2(...p)));

function plate(g,m,name,coords,z,d){
  const mesh=put(g,new T.ExtrudeGeometry(shape(coords),{depth:d,bevelEnabled:false}),m,0,0,z);
  mesh.name=name;
  return mesh;
}

function bar(g,m,name,a,b,w,d){
  const start=vector(a), end=vector(b), axis=end.clone().sub(start);
  const center=start.lerp(end,.5), mesh=box(g,m,...center,w,axis.length(),d);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  mesh.name=name;
  return mesh;
}

function tube(g,m,name,a,b,r,sides=14){
  const start=vector(a), end=vector(b), axis=end.clone().sub(start);
  const mesh=put(g,new T.CylinderGeometry(r,r,axis.length(),sides),m,...start.lerp(end,.5));
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  mesh.name=name;
  return mesh;
}

function aisleMark(g,m,x,z,w,d,y=.006){
  return box(g,m,x,y,z,w,.008,d);
}

function enclosure(g,m,wall){
  box(g,m.deck,0,-.105,depth/2,2*half,.21,depth);
  for(const s of [-1,1]){
    separatorWall(g,m,s);
    box(g,m.metal,s*(half-.257),3.18,depth/2,.062,5.49,depth-.36);
    wall(s*(half-.24),0,s*(half-.24),depth,.108);
    wall(s*2.10,0,s*(half-.24),0,.080);
    for(const [a,b] of [[.11,23.94-.86],[23.94+.86,depth-.11]]){
      box(g,m.charcoal,s*(half-.289),8.54,(a+b)/2,.112,.16,b-a);
    }
    for(const y of [.28,1.34,4.38,5.36]){
      box(g,y===4.38?m.bronze:m.charcoal,s*(half-.289),y,depth/2,.112,.16,depth-.22);
    }
    for(const z of [3.61,8.61,13.77,18.93,24.18]){
      box(g,m.glassDark,s*8.933,2.91,z,.10,2.85,2.51);
      box(g,m.bronze,s*8.869,1.99,z,.043,.27,2.33);
      for(let i=0;i<11;i++){
        box(g,i%4===0?m.bronze:m.wall,s*8.875,2.59+i*.129,z,.056,.047,2.23);
      }
    }
  }
  const upper=[[-half,9.13],[-5.87,crown],[5.87,crown],[half,9.13]];
  const lower=[[-9.01,9.04],[-5.79,crown-.24],[5.79,crown-.24],[9.01,9.04]];
  plate(g,m.charcoal,'Sloped engineering pressure ceiling',[...upper,...lower.reverse()],0,depth);
  const end=[[-half,0],[half,0],...upper.slice().reverse()];
  plate(g,m.charcoal,'Closed feeder bulkhead',end,depth-.19,.19);
  wall(-half,depth-.19,half,depth-.19,.12);

  const portal=[[-half,0],[-2.1,0],[-2.1,3.3],[2.1,3.3],[2.1,0],[half,0],
    ...upper.slice().reverse()];
  plate(g,m.metal,'Ore room entrance with open stop',portal,0,.22);
  for(const s of [-1,1]){
    box(g,m.bronze,s*2.271,1.648,.304,.318,3.291,.27);
    box(g,m.charcoal,s*2.226,1.648,.464,.18,3.26,.075);
    box(g,m.brass,s*2.229,1.60,.504,.045,2.59,.021);
  }
  box(g,m.charcoal,0,3.786,.325,4.73,.727,.235);
  box(g,m.glassDark,0,3.794,.463,4.5,.510,.05);
  letters(g,'ORE PROCESSING',m.trim,3.77,3.802,.22,.491);
}

function frame(g,m,wall,z){
  const knee=z>=top&&z<=galleryBack?floor+2.51:4.41;
  const outline=[[-8.79,.17],[-8.79,knee],[-7.67,7.32],[-5.28,10.66],[-4.44,11.04],
    [4.44,11.04],[5.28,10.66],[7.67,7.32],[8.79,knee],[8.79,.17]];
  for(let i=1;i<outline.length;i++){
    const a=outline[i-1],b=outline[i];
    bar(g,m.charcoal,'Sloping steel ore-room rib',[...a,z],[...b,z],.65,.95);
    bar(g,m.bronze,'Rib shoulder bracket',[a[0],a[1],z-.5],[b[0],b[1],z-.5],.495,.14);
    const dx=b[0]-a[0],dy=b[1]-a[1];
    if(i===1||i===9)continue;
    const pieces=Math.round(Math.hypot(dx,dy)/.37);
    for(let j=1;j<pieces;j++){
      const t=j/pieces;
      box(g,j%4===0?m.metal:m.wall,a[0]+dx*t,a[1]+dy*t,z-.584,.177,.10,.045)
        .rotation.z=Math.atan2(dy,dx);
    }
  }
  for(const s of [-1,1]){
    wall(s*8.79,z-.5,s*8.79,z+.5,.36);
    box(g,m.bronze,s*8.77,1.63,z-.55,.47,2.56,.12);
    box(g,m.rust,s*8.75,1.45,z-.625,.398,1.88,.052);
  }
}

const intakeZ=6.30, headZ=21.24;
const chuteY=z=>1.12+3.44*(z-intakeZ)/(headZ-intakeZ);
const chuteHalf=z=>2.46-.21*(z-intakeZ)/(headZ-intakeZ);

function chute(g,m,wall){
  const positions=[],faces=[];
  function profile(z){
    const y=chuteY(z),w=chuteHalf(z);
    return [[-w,0],[-w,y],[-w+.58,y-.56],[w-.58,y-.56],[w,y],[w,0]];
  }
  for(const z of [intakeZ,headZ])for(const [x,y] of profile(z))positions.push(x,y,z);
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    faces.push(i,j,i+6,j,j+6,i+6);
  }
  for(const base of [0,6])faces.push(base,base+1,base+2,base,base+2,base+3,base,base+3,base+5,base+3,base+4,base+5);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(faces);geometry.computeVertexNormals();
  put(g,geometry,m.charcoal).name='Solid ore chute and housing';
  const apron=group('Inactive grated transfer chute');
  g.add(apron);
  for(const s of [-1,1]){
    const start=[s*chuteHalf(intakeZ),chuteY(intakeZ)+.1,intakeZ],end=[s*chuteHalf(headZ),chuteY(headZ)+.1,headZ];
    bar(apron,m.bronze,'Raised chute rim',start,end,.275,.31);
    bar(apron,m.metal,'Chute rim wear edge',[start[0],start[1]+.083,start[2]],[end[0],end[1]+.083,end[2]],.069,.14);
    for(let z=intakeZ+.45;z<headZ;z+=.85){
      const y=chuteY(z),w=chuteHalf(z);
      box(apron,m.rust,s*(w+.03),y-.45,z,.16,1.05,.21).rotation.x=.045;
      box(apron,m.metal,s*(w+.11),y-.355,z,.041,.62,.096);
      for(let i=0;i<2;i++)box(apron,m.bronze,s*(w+.092),y-.2-i*.24,z,.045,.054,.123);
    }
  }
  for(let z=intakeZ+.26;z<headZ-.08;z+=.31){
    const y=chuteY(z),w=chuteHalf(z);
    box(apron,m.deck,0,y-.519,z,2*(w-.55),.081,.123);
    for(const s of [-1,1])box(apron,m.bronze,s*(w-.655),y-.477,z,.071,.061,.139);
  }
  box(apron,m.rust,0,.416,intakeZ+.016,4.91,.789,.16);
  box(apron,m.metal,0,.635,intakeZ-.086,4.73,.212,.11);
  box(apron,m.glassDark,0,.415,intakeZ-.145,2.03,.235,.031);
  for(let i=-4;i<=4;i++)box(apron,m.metal,i*.202,.419,intakeZ-.169,.122,.062,.017);
  const a=2.59,b=2.37,f=intakeZ-.21;
  wall(-a,f,a,f,.074);
  wall(-a,f,-b,headZ,.105);wall(a,f,b,headZ,.105);
}

function spine(g,m,wall){
  const center=22.41, profile=[
    [2.48,0],[2.54,.13],[2.54,.90],[2.19,1.71],[1.83,2.19],[1.86,3.76],
    [1.90,4.44],[2.16,4.79],[2.62,5.28],[2.77,5.54],[2.49,6.01],
    [2.06,6.45],[1.41,6.79],[1.38,7.79],[1.45,7.92],[1.55,8.12],
    [1.55,9.34],[1.39,9.63],[1.22,9.72],[1.22,10.69],[0,10.69],
  ];
  const lathe=(name,mat,points)=>{const m=put(g,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),40),mat,0,0,center);m.name=name;};
  lathe('Cylindrical ore separator',m.metal,profile);
  for(const [y,r] of [[.46,2.56],[1.46,2.33],[2.55,1.85],[3.18,1.88],[4.5,2.00],
    [5.38,2.712],[5.55,2.796],[5.74,2.687],[6.03,2.5],[6.42,2.114],
    [7.04,1.44],[7.31,1.44],[7.58,1.45],[8.32,1.573],[9.18,1.572],[10.12,1.27]]){
    lathe('Separator flange',y>4.7&&y<6.7?m.bronze:m.charcoal,[[r-.03,y-.053],[r,y-.044],[r,y+.044],[r-.03,y+.053]]);
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const upright=box(g,m.bronze,1.551*Math.sin(a),8.687,center+1.551*Math.cos(a),.104,1.07,.056);
    upright.rotation.y=a;
    const vent=box(g,i%4===0?m.bronze:m.glassDark,1.397*Math.sin(a),7.31,center+1.397*Math.cos(a),.292,.16,.082);
    vent.rotation.y=a;
  }

  // Tie the stopped separator into the crown. The lower shroud splits
  // into faceted shoulders where the two supply tubes meet the end wall.
  tube(g,m.charcoal,'Crown joint',[0,10.49,center],[0,12.28,center],1.116,24);
  for(const h of [10.7,11.26,11.9])tube(g,m.metal,'Annular roof clamp',
    [0,h-.08,center],[0,h+.08,center],1.37,24);
  for(const sign of [-1,1]){
    const start=[sign*1.59,5.50,center-.72],end=[sign*4.19,6.75,center+.04];
    bar(g,m.metal,'Folded feeder hood',start,end,1.56,2.51);
    for(let j=0;j<=6;j++){
      const p=start.map((x,i)=>x+j*(end[i]-x)/6);
      box(g,m.charcoal,p[0],p[1],p[2]-.25,.103,1.59,2.24).rotation.z=sign*.42;
    }
    separatorSocket(g,m,sign);
  }

  // The manual documents twin freight feeds. Their exact end points within
  // this reconstructed room are inferred from the visible diagonal unit.
  for(const s of [-1,1]){
    const a=[s*1.93,5.98,center],b=[s*8.59,8.02,center+1.53],D=b.map((v,i)=>v-a[i]);
    tube(g,m.charcoal,'Inactive ore feed tube',a,b,.59,18);
    for(let i=1;i<=15;i++){
      const f=i/16, p=a.map((v,j)=>v+D[j]*f), q=p.map((v,j)=>v+D[j]*.022);
      tube(g,i%4===0?m.bronze:m.metal,'Corrugation on freight feed',p,q,.653,16);
    }
    const A=a.map((v,j)=>v+D[j]*.13),B=a.map((v,j)=>v+D[j]*.29);
    bar(g,m.wall,'Angled feeder guard plate',A,B,1.34,1.15);
    for(let i=0;i<4;i++){
      const p=a.map((v,j)=>v+D[j]*(.14+i*.040));
      box(g,m.metal,p[0],p[1]+.576,p[2],.143,.069,.857).rotation.z=s*.28;
    }
  }
  wall(-2.6,24.99,2.6,24.99,.10);
  for(const s of [-1,1])wall(s*2.60,headZ-.25,s*2.60,24.99,.10);
}

function serviceGallery(g,m,wall){
  const cx=(-half+galleryRight)/2,w=galleryRight+half;
  const z=(top+galleryBack)/2, d=galleryBack-top;
  box(g,m.charcoal,cx,floor/2,z,w,floor,d).name='Solid service gallery support';
  box(g,m.tile,cx,floor-.043,z,w,.086,d).name='Service gallery deck';
  const segments=[
    [[-half+.067,top],[stairX-stairHalf,top]],
    [[stairX+stairHalf,top],[galleryRight,top]],
    [[galleryRight,top],[galleryRight,galleryBack]],
    [[galleryRight,galleryBack],[-half+.067,galleryBack]],
  ];
  for(const [a,b] of segments){
    wall(...a,...b,.09);
    for(const h of [.49,.995])tube(g,h>.9?m.metal:m.bronze,'Gallery edge guardrail',
      [a[0],floor+h,a[1]],[b[0],floor+h,b[1]],.038);
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.07));
    for(let i=0;i<=n;i++){
      const t=i/n, x=a[0]+(b[0]-a[0])*t, z=a[1]+(b[1]-a[1])*t;
      tube(g,m.charcoal,'Gallery rail post',[x,floor+.014,z],[x,floor+1.012,z],.063,8);
    }
  }
  for(const s of [-1,1]){
    const x=stairX+s*stairHalf;
    wall(x,toe,x,top,.104);
    for(const h of [.48,1.0])tube(g,m.metal,'Continuous stair rail',[x,h,toe+.022],[x,floor+h,top],.043,10);
    for(let i=0;i<5;i++){
      const t=i/4,y=t*floor,z=toe+(top-toe)*t;
      tube(g,m.charcoal,'Stair upright',[x,y,z],[x,y+1.012,z],.044,8);
    }
  }
  for(let i=0;i<count;i++){
    const y=(i+.5)*riser,z=toe+(i+.5)*tread;
    box(g,m.charcoal,stairX,y/2,z,2*stairHalf,y,tread+.001);
    box(g,i%3===0?m.metal:m.deck,stairX,y-.02,z,2*stairHalf-.048,.040,tread-.026);
    box(g,m.brass,stairX,y-.009,z-tread*.452,2*stairHalf-.14,.022,.028);
  }
  for(let z=top+.41;z<galleryBack-.27;z+=.29){
    aisleMark(g,m.ink,cx,z,w-.74,.028,floor+.006);
  }
}

export function oreRoom(m,wall){
  const g=group('Decommissioned Ore Processing Unit');
  enclosure(g,m,wall);
  for(const z of [3.68,8.64,13.70,19.29,24.68])frame(g,m,wall,z);
  chute(g,m,wall);
  spine(g,m,wall);
  serviceGallery(g,m,wall);
  for(const s of [-1,1]){
    for(const x of [s*3.11,s*5.42]){
      aisleMark(g,x===s*3.11?m.brass:m.ink,x,13.04,.071,13.1);
    }
    for(let z=2.1;z<=24.8;z+=1.07){
      aisleMark(g,z<6?m.rust:m.bronze,s*3.35,z,.493,.077);
    }
    // Passive ceiling grates. No active lamps or light effects.
    for(let z=2.44;z<27.0;z+=1.08){
      box(g,m.ink,s*4.68,11.764,z,2.6,.108,1.039);
      for(let i=0;i<8;i++){
        box(g,i%4===0?m.trim:m.metal,s*4.68-.945+i*.27,11.69,z,.078,.046,.81);
      }
    }
  }
  return batch(g);
}
