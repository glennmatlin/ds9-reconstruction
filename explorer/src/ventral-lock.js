import * as THREE from 'three';
import {batch,box,group,put} from './parts.js';

const width=10.60, depth=27.65;
const clearX=6.65, front=4.30, rear=25.50, outer=6.89;
const shaftFront=4.06,shaftRear=25.74;
const head=12.72, roof=13.24, hatch=-27.55;

// The Technical Manual p. 56 specifies four underside locks and a
// 11.21 × 12.35 × 20.13 m cargo pod. The shaft and guides are fitted
// around that envelope. The carriage is parked in the side allowance.
function section(g,m,a,b,y,h,d){
  const [x,z]=a,[u,v]=b;
  const o=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),h,d);
  o.rotation.y=-Math.atan2(v-z,u-x);
}
function beam(g,m,a,b,w,d){
  const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b);
  const v=q.clone().sub(p);
  const brace=box(g,m,...p.lerp(q,.5),w,v.length(),d);
  brace.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
}
function footprint(g,m,x0,x1,z0,z1,y,h){
  box(g,m,(x0+x1)*.5,y,(z0+z1)*.5,x1-x0,h,z1-z0);
}
function shape(g,m,xy,z,depth0){
  const profile=new THREE.Shape(xy.map(([x,y])=>new THREE.Vector2(x,y)));
  return put(g,new THREE.ExtrudeGeometry(profile,{depth:depth0,bevelEnabled:false}),m,0,0,z);
}

function chamber(g,m,wall){
  const floor=-.091;
  footprint(g,m.deck,-width,width,0,front,floor,.182);
  footprint(g,m.deck,-width,width,rear,depth,floor,.182);
  footprint(g,m.deck,-width,-clearX,front,rear,floor,.182);
  footprint(g,m.deck,clearX,width,front,rear,floor,.182);
  footprint(g,m.charcoal,-width,width,0,depth,(head+roof)/2,roof-head);
  footprint(g,m.rust,-width,width,depth-.204,depth,head/2,head);
  wall(-10.389,depth-.109,10.389,depth-.109,.139);
  for(const side of [-1,1]){
    const near=side*(width-.096);
    box(g,m.wall,near,head/2,depth/2,.192,head,depth);
    box(g,m.charcoal,side*10.416,.153,depth/2,.236,.306,depth);
    box(g,m.bronze,side*10.284,.347,depth/2,.068,.087,depth-.034);
    wall(side*10.418,.15,side*10.418,depth-.124,.168);
    box(g,m.wall,side*(width+2.1)*.5,1.65,.102,width-2.1,3.30,.204);
    box(g,m.charcoal,side*2.249,1.65,.164,.298,3.3,.328);
    box(g,m.bronze,side*2.158,1.651,.337,.089,3.282,.029);
    wall(side*2.145,.143,side*10.418,.143,.143);
  }
  box(g,m.wall,0,(head+3.3)*.5,.101,width*2,head-3.3,.202);
  box(g,m.charcoal,0,3.521,.267,4.355,.442,.331);
  box(g,m.bronze,0,3.456,.458,4.158,.296,.069);
  box(g,m.brass,0,.008,.189,4.195,.016,.375);
}

function bulkheads(g,m,wall){
  for(const side of [-1,1]){
    for(const z of [3.21,8.61,14.02,19.41,24.26]){
      const xy=[[10.46,0],[9.81,0],[9.74,.72],[9.95,3.167],
        [10.017,8.058],[9.78,10.607],[8.912,12.721],[10.48,12.721]].map(([x,y])=>[side*x,y]);
      shape(g,m.charcoal,xy,z-.205,.411);
      const trim=xy.map(([x,y])=>[side*(10.45+(side*x-10.45)*.902),y]);
      shape(g,m.metal,trim,z+.206,.035);
      beam(g,m.bronze,[side*9.957,.459,z+.250],[side*10.035,3.208,z+.250],.091,.028);
      beam(g,m.bronze,[side*10.035,3.208,z+.250],[side*10.041,8.10,z+.250],.084,.028);
      beam(g,m.bronze,[side*10.041,8.10,z+.250],[side*9.257,12.205,z+.250],.084,.028);
      box(g,m.bronze,side*10.057,.150,z,.553,.098,.481);
      wall(side*10.063,z-.227,side*10.063,z+.247,.318);
    }
    for(const z of [5.92,11.29,16.68,21.82]){
      box(g,m.charcoal,side*10.385,4.006,z,.163,6.66,4.708);
      box(g,m.bronze,side*10.278,4.006,z,.078,6.47,4.552);
      box(g,m.wall,side*10.225,4.004,z,.049,6.14,4.311);
      box(g,m.metal,side*10.185,5.89,z,.057,.134,4.161);
      box(g,m.rust,side*10.187,2.13,z,.058,1.123,3.914);
      wall(side*10.191,z-2.338,side*10.191,z+2.338,.068);
      box(g,m.charcoal,side*10.361,9.41,z,.231,2.882,4.667);
      box(g,m.metal,side*10.218,9.406,z,.112,2.61,4.392);
      for(let i=-2;i<=2;i++){
        box(g,m.charcoal,side*10.151,9.38+i*.367,z,.038,.114,4.102);
      }
    }
    box(g,m.charcoal,side*9.807,11.71,depth/2,1.386,.520,depth-.13);
    box(g,m.bronze,side*9.124,11.669,depth/2,.155,.317,depth-.18);
  }
  for(const z of [5.19,11.42,17.83,24.08]){
    box(g,m.metal,0,12.823,z,2*width-.062,.32,.51);
    box(g,m.bronze,0,12.676,z,2*width-.092,.106,.367);
  }
  for(const x of [-7.51,-4.81,0,4.81,7.51]){
    const y=6.539;
    box(g,m.charcoal,x,y,depth-.233,2.392,3.04,.277);
    box(g,m.bronze,x,y,depth-.398,2.273,2.921,.079);
    box(g,m.wall,x,y,depth-.453,2.151,2.799,.047);
    box(g,m.rust,x,y,depth-.492,1.831,1.992,.043);
    for(const a of [-.747,.747])box(g,m.metal,x+a,y,depth-.523,.051,1.883,.039);
  }
}

function guards(g,m,wall){
  const x=clearX+.11,z0=front-.104,z1=rear+.104;
  const corners=[[-x,z0],[x,z0],[x,z1],[-x,z1]];
  for(const [i,a] of corners.entries()){
    const b=corners[(i+1)%corners.length];
    for(const y of [.447,.719,1.104])section(g,y>1?m.brass:m.charcoal,a,b,y,.054,.055);
    const steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.58);
    for(let j=0;j<steps;j++){
      const px=a[0]+(b[0]-a[0])*j/steps,pz=a[1]+(b[1]-a[1])*j/steps;
      box(g,m.charcoal,px,.033,pz,.151,.066,.151);
      box(g,m.metal,px,.558,pz,.073,1.116,.075);
      if(j%5===1)box(g,m.bronze,px,.896,pz,.093,.158,.096);
    }
    wall(...a,...b,.067);
  }
  for(const side of [-1,1]){
    box(g,m.ink,side*7.045,.006,(front+rear)/2,.375,.012,rear-front);
    box(g,m.brass,side*6.894,.012,(front+rear)/2,.047,.009,rear-front-.033);
    box(g,m.ink,0,.006,side<0?front-.364:rear+.364,2*clearX,.012,.365);
    box(g,m.brass,0,.012,side<0?front-.210:rear+.210,2*clearX,.009,.049);
  }
}

function shaftWalls(g,m){
  const center=(front+rear)/2,length=rear-front;
  const base=hatch;
  for(const side of [-1,1]){
    box(g,m.wall,side*(clearX+outer)/2,base/2,center,outer-clearX,-base,length);
    const z0=side<0?shaftFront:rear,z1=side<0?front:shaftRear;
    footprint(g,m.wall,-outer,outer,z0,z1,base/2,-base);
    const innerFace=side*6.588;
    for(const y of [-.28,-3.14,-8.41,-13.62,-18.86,-24.08,-27.36]){
      box(g,m.charcoal,innerFace,y,center,.122,.294,length-.025);
      box(g,m.bronze,side*6.527,y-.085,center,.064,.093,length-.197);
      for(const z of [front+.046,rear-.046]){
        box(g,m.bronze,0,y,z,2*clearX,.261,.090);
      }
    }
    for(const z of [6.071,10.37,19.43,23.73]){
      box(g,m.charcoal,side*6.562,-13.911,z,.167,27.225,.439);
      box(g,m.metal,side*6.465,-13.91,z,.109,27.22,.203);
      box(g,m.bronze,side*6.399,-13.915,z,.032,27.195,.076);
    }
    for(const x of [-5.55,-2.77,0,2.77,5.55]){
      const z=side<0?front+.053:rear-.053;
      box(g,m.charcoal,x,-13.92,z,.409,27.22,.105);
      box(g,m.metal,x,-13.92,z+(side<0?.057:-.057),.197,27.18,.047);
    }
  }
}

function carriage(g,m){
  const c=group('Static annular side carriage');
  c.position.set(6.526,-12.10,14.90);
  c.rotation.set(0,-Math.PI/2,-.103,'ZYX');
  g.add(c);
  const ring=new THREE.Shape();
  ring.absarc(0,0,.985,0,2*Math.PI,false);
  const aperture=new THREE.Path();
  aperture.absarc(0,0,.648,0,2*Math.PI,true);
  ring.holes.push(aperture);
  put(c,new THREE.ExtrudeGeometry(ring,{depth:.111,bevelEnabled:false,curveSegments:11}),m.bronze,0,0,-.047);
  put(c,new THREE.TorusGeometry(.894,.028,7,32),m.metal,0,0,.082);
  put(c,new THREE.TorusGeometry(.693,.018,6,32),m.charcoal,0,0,.086);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const pin=put(c,new THREE.CylinderGeometry(.045,.045,.030,8),m.brass,.825*Math.cos(a),.825*Math.sin(a),.085);
    pin.rotation.x=Math.PI/2;
  }
  for(const z of [13.59,16.21]){
    box(g,m.charcoal,6.553,-13.788,z,.185,27.132,.321);
    box(g,m.metal,6.435,-13.787,z,.066,27.027,.168);
    for(const y of [-12.70,-11.49]){
      box(g,m.bronze,6.487,y,z,.212,.246,.312);
    }
    beam(g,m.metal,[6.451,-12.125,14.90+(z-14.90)*.66],[6.465,-12.688,z],.102,.093);
  }
}

function bottom(g,m){
  const mid=(front+rear)/2, length=rear-front, sealing=.146, seam=.084, thick=.158;
  const leafY=hatch-thick*.5, start=front+sealing, end=rear-sealing;
  footprint(g,m.charcoal,-clearX,clearX,front,start,leafY,thick);
  footprint(g,m.charcoal,-clearX,clearX,end,rear,leafY,thick);
  footprint(g,m.bronze,-clearX,-clearX+sealing,start,end,leafY,thick);
  footprint(g,m.bronze,clearX-sealing,clearX,start,end,leafY,thick);
  footprint(g,m.charcoal,-seam/2,seam/2,start,end,leafY,thick);
  footprint(g,m.metal,-clearX+sealing,-seam/2,start,end,leafY,thick);
  footprint(g,m.wall,seam/2,clearX-sealing,start,end,leafY,thick);
  for(const side of [-1,1]){
    box(g,m.charcoal,side*6.76,-27.693,mid,.236,.214,length);
    box(g,m.bronze,side*4.62,-27.756,mid,.366,.088,length-.193);
    for(const z of [front+.262,mid-3.47,mid+3.47,rear-.262]){
      box(g,m.charcoal,side*3.356,-27.753,z,6.287,.094,.322);
    }
    for(const z of [front+.286,mid,rear-.286]){
      box(g,m.rust,side*3.346,hatch+.0009,z,5.49,.0018,.106);
    }
  }
}

export function ventralLock(m,wall){
  const room=group('Ventral limited-use freight lock');
  chamber(room,m,wall);
  bulkheads(room,m,wall);
  guards(room,m,wall);
  shaftWalls(room,m);
  carriage(room,m);
  bottom(room,m);
  return batch(room);
}
