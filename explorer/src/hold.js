import * as THREE from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';

const half=6.36,depth=22.48,roof=8.32;
const entry=2.10;
const variants={
  stores:{label:'Crossover long-term stores',platform:16.96,insert:'wall',doorSide:-1,
    pallets:[[-1,6.23],[-1,12.82],[1,8.81],[1,16.07]]},
  freight:{label:'Docking Ring freight chamber',platform:13.85,insert:'rust',doorSide:1,
    pallets:[[-1,7.22],[1,5.20],[1,12.97]]},
  pylon:{label:'Pylon root freight chamber',platform:15.68,insert:'bronze',doorSide:1,
    pallets:[[-1,10.57],[-1,17.51],[1,7.76]]}
};

// Technical Manual p. 57 supplies the cargo cutaway, multi-level
// transfer platform and handling galleries. The ribs and gallery rail
// rhythm also follow the Cargo Bay Four still. Dimensions are fitted.
function plate(g,m,points,z,depth0=0){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  const geo=depth0?new THREE.ExtrudeGeometry(shape,{depth:depth0,bevelEnabled:false}):new THREE.ShapeGeometry(shape);
  return put(g,geo,m,0,0,z);
}
function chamfer(x,z,w,d,c){
  const [a,b,p,q]=[x-w/2,x+w/2,z-d/2,z+d/2];
  return [[a+c,p],[b-c,p],[b,p+c],[b,q-c],[b-c,q],[a+c,q],[a,q-c],[a,p+c]];
}
function series(g,m,a,b,z,width,thickness=.025){
  const o=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,
    Math.hypot(b[0]-a[0],b[1]-a[1]),width,thickness);
  o.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0]);
}
function brace(g,m,[x,y,z],[a,b,c],width,d){
  const from=new THREE.Vector3(x,y,z),to=new THREE.Vector3(a,b,c);
  const v=to.clone().sub(from);
  const o=box(g,m,...from.lerp(to,.5),width,v.length(),d);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
}

function sideWall(g,m,wall,side,from,to){
  const center=(from+to)/2,span=to-from;
  box(g,m.wall,side*(half-.0815),4.112,center,.163,8.224,span);
  box(g,m.charcoal,side*6.136,.148,center,.217,.296,span);
  box(g,m.bronze,side*6.017,.336,center,.045,.073,span);
  wall(side*6.147,from,side*6.147,Math.min(to,depth-.132),.166);
}

function sideDoor(g,m,wall,{side,lo,hi,headroom}){
  sideWall(g,m,wall,side,0,lo);
  sideWall(g,m,wall,side,hi,depth);
  const span=hi-lo,z=(hi+lo)/2;
  box(g,m.wall,side*(half-.0815),(8.224+headroom)/2,z,.163,8.224-headroom,span);
  box(g,m.charcoal,side*6.092,headroom+.140,z,.325,.278,span+.176);
  box(g,m.brass,side*5.910,headroom+.026,z,.039,.049,span-.101);
  for(const s of [-1,1]){
    const at=z+s*(span/2+.029);
    box(g,m.bronze,side*6.091,headroom/2,at,.331,headroom,.103);
    box(g,m.amber,side*5.917,1.48,at,.022,1.75,.028);
  }
  const sign=group('Cargo passage sign at Freight D01');
  sign.position.set(side*5.895,0,z);sign.rotation.y=-side*Math.PI/2;g.add(sign);
  box(sign,m.bronze,0,3.081,0,2.53,.249,.076);
  box(sign,m.glassDark,0,3.082,.045,2.43,.185,.023);
  letters(sign,'AUXILIARY BERTH',m.trim,2.12,3.082,.114,.061);
}

function shell(g,m,wall,opening){
  box(g,m.deck,0,-.078,depth/2,half*2,.156,depth);
  box(g,m.charcoal,0,roof-.098,depth/2,half*2,.196,depth);
  for(const side of [-1,1]){
    if(opening?.side===side)sideDoor(g,m,wall,opening);
    else sideWall(g,m,wall,side,0,depth);

    box(g,m.wall,side*(half+entry)/2,1.65,.094,half-entry,3.3,.188);
    box(g,m.charcoal,side*2.258,1.65,.1865,.316,3.3,.373);
    box(g,m.bronze,side*2.169,1.638,.375,.107,3.277,.025);
    wall(side*entry,.306,side*6.147,.306,.123);
  }
  box(g,m.wall,0,(8.224+3.3)/2,.092,2*half,8.224-3.3,.184);
  box(g,m.bronze,0,3.484,.241,4.317,.320,.282);
  box(g,m.metal,0,3.505,.398,4.051,.221,.076);
  box(g,m.wall,0,4.112,depth-.083,2*half,8.224,.166);
  box(g,m.charcoal,0,.147,depth-.174,2*half,.295,.118);
  wall(-6.147,depth-.158,6.147,depth-.158,.117);
}

function rib(g,m,wall,s,z){
  const sh=[
    [6.202,0],[5.595,0],[5.595,.688],[5.816,2.403],[5.816,5.630],
    [5.585,6.85],[4.856,8.092],[6.205,8.092]
  ].map(([x,y])=>[s*x,y]);
  plate(g,m.charcoal,sh,z-.237,.474);
  const front=sh.map(([x,y])=>[x*.981+s*.117,y]);
  plate(g,m.metal,front,z+.238);
  const lip=[
    [s*5.710,.469],[s*5.915,2.403],[s*5.915,5.630],
    [s*5.701,6.75],[s*5.164,7.75]
  ];
  for(let i=1;i<lip.length;i++)series(g,m.bronze,lip[i-1],lip[i],z+.244,.064,.032);
  box(g,m.brass,s*5.824,.215,z,.417,.078,.502);
  wall(s*5.802,z-.237,s*5.802,z+.237,.244);
}

function cladding(g,m,wall,variant,opening){
  const fit=(side,a,b)=>{
    if(opening?.side!==side || a>=opening.hi || b<=opening.lo)return [[a,b]];
    return [[a,opening.lo],[opening.hi,b]].filter(([lo,hi])=>hi-lo>.36);
  };
  for(const side of [-1,1]){
    for(const z of [3.20,7.38,11.56,15.74,19.92]){
      if(opening?.side===side && z+.27>opening.lo && z-.27<opening.hi)continue;
      rib(g,m,wall,side,z);
    }
    for(const z of [5.29,9.47,13.65,17.83])for(const [lo,hi] of fit(side,z-1.83,z+1.83)){
      const center=(lo+hi)/2,span=hi-lo;
      box(g,m.charcoal,side*6.165,1.87,center,.151,2.70,span);
      box(g,m[variant.insert],side*6.075,1.87,center,.064,2.53,span-.24);
      box(g,m.metal,side*6.035,3.01,center,.051,.093,span-.32);
      box(g,m.bronze,side*6.038,.776,center,.060,.099,span-.33);
      wall(side*6.059,lo,side*6.059,hi,.065);
    }
    box(g,m.charcoal,side*6.148,6.31,11.24,.201,2.10,18.96);
    box(g,m[variant.insert],side*6.035,6.31,11.24,.055,1.923,18.71);
    for(const z of [2.76,6.98,11.32,15.62,19.22]){
      box(g,m.bronze,side*6.001,6.30,z,.073,1.713,.111);
      box(g,m.metal,side*5.997,7.058,z+.425,.084,.104,.743);
    }
  }
}

function gallery(g,m,s){
  const from=3.287,to=21.81,length=to-from,center=(to+from)*.5;
  box(g,m.charcoal,s*5.206,3.880,center,2.100,.308,length);
  box(g,m.metal,s*5.206,4.051,center,2.100,.083,length);
  box(g,m.bronze,s*4.158,3.970,center,.133,.241,length);
  box(g,m.brass,s*4.072,4.117,center,.068,.035,length-.067);
  for(const y of [4.448,5.068])box(g,m.charcoal,s*4.144,y,center,.063,.055,length);
  const steps=12;
  for(let i=0;i<=steps;i++){
    const z=from+length*i/steps;
    box(g,m.metal,s*4.142,4.585,z,.094,1.071,.077);
    if(i%3===0)brace(g,m.bronze,[s*6.06,2.871,z],[s*4.189,3.747,z],.100,.122);
  }
  for(const z of [from,to]){
    for(const y of [4.448,5.068])box(g,m.charcoal,s*5.159,y,z,1.955,.051,.075);
    box(g,m.metal,s*5.166,4.588,z,.081,1.058,.074);
  }
}

function transfer(g,m,z){
  box(g,m.charcoal,0,4.090,z,8.265,.308,2.19);
  box(g,m.metal,0,4.265,z,8.244,.064,2.167);
  for(const side of [-1,1]){
    box(g,m.rust,0,4.119,z+side*1.087,8.282,.247,.117);
    box(g,m.brass,0,4.243,z+side*1.151,8.119,.047,.031);
    for(const y of [4.642,5.245])box(g,m.charcoal,0,y,z+side*1.061,8.219,.054,.050);
    for(let j=-2;j<=2;j++){
      box(g,m.metal,j*1.961,4.752,z+side*1.053,.083,1.019,.083);
    }
    box(g,m.bronze,side*2.678,3.896,z,1.247,.086,1.779);
    box(g,m.charcoal,side*2.678,3.842,z,1.003,.064,.582);
  }
}

function closedDoors(g,m,wall,variant){
  const y=2.023,z=depth-.172,shape=chamfer(0,y,6.12,3.74,.333);
  plate(g,m.charcoal,shape,z-.078,.109);
  plate(g,m.bronze,chamfer(0,y,5.871,3.541,.323),z-.106,.050);
  plate(g,m.metal,chamfer(0,y,5.588,3.328,.302),z-.140,.038);
  plate(g,m[variant.insert],chamfer(0,y,5.304,3.054,.283),z-.155);
  box(g,m.charcoal,0,y,z-.194,.068,3.041,.071);
  for(const sign of [-1,1]){
    const a=[sign*.329,1.138],b=[sign*2.298,1.777],c=[sign*1.27,2.918];
    series(g,m.charcoal,a,b,z-.187,.095,.044);
    series(g,m.charcoal,b,c,z-.187,.081,.044);
    box(g,m.brass,sign*2.612,y-.21,z-.198,.121,.496,.091);
    box(g,m.rust,sign*3.203,1.937,z-.224,.185,.684,.165);
  }
  wall(-3.2,z-.216,3.2,z-.216,.110);
  for(const x of [-4.61,0,4.61]){
    const host=put(g,new THREE.CylinderGeometry(.558,.558,.107,14),m.charcoal,x,6.063,z-.175);
    host.rotation.x=Math.PI/2;
    const collar=put(g,new THREE.CylinderGeometry(.453,.453,.072,14),m.bronze,x,6.063,z-.244);
    collar.rotation.x=Math.PI/2;
    const cover=put(g,new THREE.CylinderGeometry(.356,.356,.030,14),m.rust,x,6.063,z-.294);
    cover.rotation.x=Math.PI/2;
  }
  const x=variant.doorSide*5.144;
  plate(g,m.charcoal,chamfer(x,5.346,1.43,2.502,.162),z-.135,.05);
  plate(g,m.metal,chamfer(x,5.346,1.301,2.319,.153),z-.176,.037);
  box(g,m.charcoal,x,5.345,z-.196,.054,2.169,.030);
}

function pallet(g,m,wall,side,z,variant,index){
  const x=side*4.674,w=1.57,d=1.608;
  const plan=chamfer(x,z,w,d,.128);
  slab(g,m.charcoal,plan,.102,.20);
  slab(g,m.bronze,chamfer(x,z,w-.038,d-.031,.121),.234,.085);
  box(g,m[variant.insert],x,.658,z,w-.166,.765,d-.173);
  box(g,m.metal,x,1.041,z,w-.106,.147,d-.119);
  box(g,m.charcoal,x,1.131,z,w-.21,.067,d-.231);
  for(const dz of [-.522,.522]){
    box(g,m.bronze,x,.693,z+dz,w-.117,.103,.182);
    box(g,m.charcoal,x-side*.741,.688,z+dz,.056,.245,.334);
    box(g,m.brass,x-side*.777,.692,z+dz,.02,.061,.227);
  }
  if(index%2===0){
    const stack=chamfer(x+side*.092,z-.029,.903,1.134,.094);
    slab(g,m.metal,stack,1.385,.453);
    slab(g,m[variant.insert],stack,1.697,.176);
    box(g,m.charcoal,x-side*.368,1.435,z,.074,.251,.641);
    box(g,m.brass,x-side*.414,1.433,z,.028,.061,.386);
  }
  for(const [i,p] of plan.entries())wall(...p,...plan[(i+1)%plan.length],.048);
}

function paint(g,m,points){
  const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
  const geo=new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI/2);
  return put(g,geo,m,0,.016,0);
}
function markings(g,m){
  box(g,m.tile,0,.005,11.240,3.683,.010,depth);
  for(const side of [-1,1]){
    box(g,m.charcoal,side*1.847,.011,11.24,.118,.008,depth);
    box(g,m.brass,side*1.802,.016,11.24,.039,.008,depth-.107);
    for(const z of [3.84,10.08,16.36,20.56]){
      for(let j=-3;j<=3;j++){
        const at=side*2.232+j*.122;
        paint(g,m.brass,[[at-.049,z-.291],[at+.028,z-.291],
          [at+.164,z+.291],[at+.081,z+.291]]);
      }
    }
  }
  box(g,m.brass,0,.009,.227,3.552,.011,.198);
}

export function hold(m,wall,kind,opening){
  const variant=variants[kind];
  if(!variant)throw new RangeError('Unknown freight hold kind '+kind);
  const room=group(variant.label);
  shell(room,m,wall,opening);
  markings(room,m);
  cladding(room,m,wall,variant,opening);
  for(const side of [-1,1])gallery(room,m,side);
  transfer(room,m,variant.platform);
  closedDoors(room,m,wall,variant);
  variant.pallets.forEach(([side,z],i)=>pallet(room,m,wall,side,z,variant,i));
  return batch(room);
}
