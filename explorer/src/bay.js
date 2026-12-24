import * as THREE from 'three';
import {box, group, put, slab} from './parts.js';
import {bayExtension} from './bay-extension.js';

const halfX=18.75, halfZ=16, pitX=15.05, pitZ=10.95, roof=17.5, sump=-5.5;
const ingress=Math.sqrt(272**2-halfX**2)-260.56;
const ingressHalf=2.405;
const bridgeClear=[-6.95,-5.37];

// Technical Manual pp. 141–142 informs the lift aperture, deep ribs,
// service galleries and yellow handling marks. This shell is a reconstruction.
function face(g,mat,points,z,depth){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  return put(g,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),mat,0,0,z);
}
function skin(g,mat,points,z){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  return put(g,new THREE.ShapeGeometry(shape),mat,0,0,z);
}
function chamfer(x,y,w,h,c){
  const [a,b,c0,d]=[x-w/2,x+w/2,y-h/2,y+h/2];
  return [[a+c,c0],[b-c,c0],[b,c0+c],[b,d-c],[b-c,d],[a+c,d],[a,d-c],[a,c0+c]];
}
function rig(parent,name,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const node=group(name);
  node.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  node.rotation.y=-Math.atan2(dz,dx);
  parent.add(node);
  return [node,length];
}
function project(node,x,z){
  const a=node.rotation.y;
  return [node.position.x+Math.cos(a)*x+Math.sin(a)*z,
    node.position.z-Math.sin(a)*x+Math.cos(a)*z];
}
function beam(g,m,a,b,width,depth=width){
  const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.distanceTo(p);
  const o=box(g,m,...p.clone().lerp(q,.5),width,d,depth);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),q.sub(p).normalize());
  return o;
}

function ringFrame(g,m,y,t){
  const west=(halfX-pitX)/2, south=(halfZ-pitZ)/2;
  for(const s of [-1,1]){
    box(g,m,s*(pitX+west),y,0,2*west,t,2*halfZ);
    box(g,m,0,y,s*(pitZ+south),2*pitX,t,2*south);
  }
}

function base(g,m){
  const foundations=group('Recessed lift pit');
  g.add(foundations);
  box(foundations,m.charcoal,0,sump-0.16,0,2*halfX,0.32,2*halfZ);
  for(const side of [-1,1]){
    box(foundations,m.metal,side*(pitX+0.14),sump/2,0,0.28,-sump,2*pitZ);
    box(foundations,m.metal,0,sump/2,side*(pitZ+0.14),2*pitX,-sump,0.28);
    for(let i=-4;i<=4;i++){
      const p=i*2.42;
      box(foundations,m.bronze,side*(pitX-0.072),sump+0.007,p,0.048,0.014,1.798);
      box(foundations,m.amber,side*(pitX-0.112),sump+0.011,p,0.043,0.013,1.08);
    }
    for(let i=-5;i<=5;i++){
      box(foundations,m.bronze,i*2.4,sump+0.007,side*(pitZ-0.075),1.58,0.014,0.062);
    }
  }
  for(const x of [-14.82,14.82])box(foundations,m.charcoal,x,sump+0.006,0,0.083,0.012,21.72);
  ringFrame(g,m.deck,-0.215,0.43);
  ringFrame(g,m.metal,roof+0.24,0.48);
}

function safetyPaint(g,m,a,b){
  const [mark,length]=rig(g,'Painted handling stripe',a,b);
  box(mark,m.ink,0,0.0026,-0.309,length,0.0052,0.447);
  const n=Math.floor((length-0.18)/0.61);
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*0.61;
    slab(mark,m.brass,[[x-0.227,-0.527],[x+0.013,-0.527],[x+0.262,-0.095],[x+0.032,-0.095]],
      0.008,0.005);
  }
  box(mark,m.cream,0,0.0085,-0.55,length,0.004,0.039);
}

function fences(g,m,wall,a,b){
  const [rail,length]=rig(g,'Visitor pit guards',a,b);
  for(const h of [0.424,0.72,1.119]){
    box(rail,h>1?m.brass:m.charcoal,0,h,0,length,0.058,0.052);
  }
  const n=Math.ceil(length/1.47);
  for(let i=0;i<=n;i++){
    const x=(i/n-0.5)*length;
    box(rail,m.charcoal,x,0.031,0,0.172,0.062,0.148);
    box(rail,m.metal,x,0.565,0,0.089,1.13,0.083);
    box(rail,m.charcoal,x,0.915,0.005,0.103,0.162,0.098);
    if(i%4===0)box(rail,m.amber,x,0.914,-0.049,0.069,0.039,0.018);
  }
  wall(...a,...b,0.062);
}

function perimeter(g,m,wall,boarding){
  const a=[-pitX,-pitZ],b=[pitX,-pitZ],c=[pitX,pitZ],d=[-pitX,pitZ];
  for(const [from,to] of [[a,b],[b,c],[c,d],[d,a]])safetyPaint(g,m,from,to);
  for(const [from,to] of [[a,b],[b,c],[c,[bridgeClear[1]+0.10,pitZ]],
    [[bridgeClear[0]-0.10,pitZ],d],[d,a]]){
    fences(g,m,wall,from,to);
  }
  for(const [x,z] of [[bridgeClear[0]-0.12,pitZ+0.094],[bridgeClear[1]+0.12,pitZ+0.094]]){
    box(g,m.charcoal,x,0.047,z,0.17,0.094,0.276);
    box(g,m.amber,x,0.104,z,0.081,0.021,0.166);
  }
  if(!boarding)fences(g,m,wall,[bridgeClear[1]+.1,pitZ],[bridgeClear[0]-.1,pitZ]);
  for(const sign of [-1,1]){
    box(g,m.ink,sign*16.95,0.004,0,0.047,0.007,30.91);
    box(g,m.ink,0,0.004,sign*13.9,35.73,0.007,0.044);
    box(g,m.cream,0,0.008,sign*14.05,34.8,0.007,0.037);
    for(let i=-5;i<=5;i++){
      const p=i*2.5;
      box(g,m.metal,sign*17.14,0.008,p,0.373,0.014,0.33);
      for(let j=-2;j<=2;j++)box(g,m.charcoal,sign*17.14,0.018,p+j*0.049,0.224,0.006,0.015);
    }
  }
}

function serviceDoor(g,m,x,y,w){
  face(g,m.charcoal,chamfer(x,y+1.35,w,2.70,.25),0.083,0.099);
  face(g,m.bronze,chamfer(x,y+1.35,w-0.12,2.56,.24),0.176,0.078);
  face(g,m.charcoal,chamfer(x,y+1.35,w-0.317,2.37,.21),0.247,0.044);
  face(g,m.metal,chamfer(x,y+1.35,w-0.404,2.269,.21),0.282,0.032);
  box(g,m.charcoal,x,y+1.365,0.354,0.032,2.245,0.054);
  for(const side of [-1,1]){
    box(g,m.metal,x+side*(w*0.22),y+1.355,0.335,w*0.287,1.382,0.048);
    box(g,m.charcoal,x+side*(w*0.218),y+1.046,0.369,w*0.211,0.202,0.029);
    box(g,m.bronze,x+side*(w*0.25),y+1.935,0.370,w*0.18,0.085,0.024);
  }
  box(g,m.red,x,y+2.572,0.338,w*0.36,0.051,0.022);
  box(g,m.charcoal,x+w/2+0.10,y+1.46,0.329,0.119,0.311,0.101);
  box(g,m.teal,x+w/2+0.1,y+1.50,0.386,0.058,0.068,0.026);
}

function ventilation(g,m,x,y){
  face(g,m.charcoal,chamfer(x,y,1.04,1.23,0.19),0.263,0.099);
  face(g,m.bronze,chamfer(x,y,0.914,1.096,0.156),0.354,0.048);
  const motor=put(g,new THREE.CylinderGeometry(.375,.375,.096,14),m.metal,x,y,.403);
  motor.rotation.x=Math.PI/2;
  const inset=put(g,new THREE.CylinderGeometry(.313,.313,.071,14),m.charcoal,x,y,.468);
  inset.rotation.x=Math.PI/2;
  for(let i=0;i<8;i++){
    const a=Math.PI*i/4;
    const l=box(g,i%3===0?m.brass:m.metal,x+.20*Math.cos(a),y+.20*Math.sin(a),.51,
      .205,.037,.028);
    l.rotation.z=a+.41;
  }
}

function framePanel(g,m,x,width,bottom,top,index){
  const y=(bottom+top)/2,h=top-bottom;
  skin(g,m.charcoal,chamfer(x,y,width,h,.19),.084);
  skin(g,m.metal,chamfer(x,y,width-.172,h-.145,.19),.126);
  skin(g,index%3===2?m.wall:m.bronze,chamfer(x,y+.07,width-.377,h-.365,.17),.138);
  box(g,m.charcoal,x,y-h*.273,0.146,width-.466,0.069,0.024);
  box(g,m.trim,x,y-h*.278,0.16,width-.604,0.020,0.013);
  for(const side of [-1,1]){
    const px=x+side*(width/2-.163);
    beam(g,m.bronze,[px-side*.157,bottom+.21,.168],[px,bottom+.62,.168],.04,.022);
    beam(g,m.bronze,[px,bottom+.62,.168],[px,top-.22,.168],.04,.022);
  }
}

function rib(g,m,wall,x,floor){
  const h=roof;
  const profile=[
    [x-.536,floor],[x+.536,floor],[x+.536,.69],[x+.328,2.45],[x+.257,11.14],
    [x+.662,16.72],[x+.702,h],[x-.702,h],[x-.662,16.72],
    [x-.257,11.14],[x-.328,2.45],[x-.536,.69]
  ];
  face(g,m.charcoal,profile,.065,.606);
  face(g,m.metal,profile.map(([px,y])=>[x+(px-x)*.884,y]),.666,.055);
  for(const sign of [-1,1]){
    const pts=[[x+sign*.36,.45,.732],[x+sign*.23,2.38,.732],[x+sign*.147,11.05,.732],
      [x+sign*.454,16.52,.733]];
    for(let i=1;i<pts.length;i++)beam(g,m.bronze,pts[i-1],pts[i],.067,.025);
  }
  for(let i=0;i<15;i++){
    const y=2.82+i*.79;
    skin(g,i%5===0?m.amber:m.luminous,chamfer(x,y,.104,.351,.012),.736);
  }
  box(g,m.bronze,x,0.235,.699,.845,.138,.093);
  box(g,m.brass,x,0.415,.724,.677,.041,.074);
  if(floor<.001)wall(...project(g,x-.50,.51),...project(g,x+.50,.51),.246);
}

function gallery(g,m,width,y,modules){
  const inner=1.47;
  box(g,m.charcoal,0,y-.19,inner/2,width,.38,inner);
  box(g,m.metal,0,y+.018,inner/2,width,.061,inner-.02);
  box(g,m.bronze,0,y-.112,inner-.008,width,.229,.10);
  box(g,m.amber,0,y-.061,inner+.053,width-.16,.047,.033);
  for(const h of [y+.41,y+.982]){
    box(g,h>y+.7?m.brass:m.charcoal,0,h,inner,width,.048,.055);
  }
  for(let i=0;i<=modules;i++){
    const x=(i/modules-.5)*(width-.09);
    box(g,m.metal,x,y+.50,inner,.074,1.00,.069);
    if(i%2===0){
      beam(g,m.charcoal,[x,y-1.47,.12],[x,y-.26,inner-.043],.106,.118);
      beam(g,m.bronze,[x,y-.99,.11],[x,y-.24,.919],.065,.091);
    }
  }
}

function shell(g,m,wall,a,b,opts={}){
  const [segment,length]=rig(g,'Hangar bulkhead',a,b);
  const bottom=opts.door?3.30:sump;
  box(segment,m.charcoal,0,(bottom+roof)/2,-.14,length,roof-bottom,.28);
  if(!opts.door){
    box(segment,m.charcoal,0,.213,.085,length,.426,.17);
    box(segment,m.bronze,0,.441,.125,length-.016,.056,.092);
    wall(...project(segment,-length/2,.075),...project(segment,length/2,.075),.168);
  }
  const count=Math.max(1,Math.round(length/3.65));
  const pitch=length/count;
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch-length/2;
    if(!opts.door){
      if(i%3===1||opts.end&&i===0){
        serviceDoor(segment,m,x,.115,Math.min(pitch-.385,2.054));
        wall(...project(segment,x-.74,.155),...project(segment,x+.74,.155),.215);
      }else{
        framePanel(segment,m,x,pitch-.235,.613,3.34,i);
        if(i%4===0&&pitch>2.05)ventilation(segment,m,x+pitch*.17,2.34);
      }
      framePanel(segment,m,x,pitch-.24,3.59,5.95,i+1);
    }else framePanel(segment,m,x,pitch-.24,3.50,5.95,i+1);
    framePanel(segment,m,x,pitch-.24,6.52,9.78,i);
    framePanel(segment,m,x,pitch-.24,10.14,12.84,i+1);
    framePanel(segment,m,x,pitch-.24,13.15,16.25,i);
    if(i%2===1){
      ventilation(segment,m,x-pitch*.19,8.26);
      ventilation(segment,m,x+pitch*.16,14.56);
    }
    if(!opts.door && (i<count-1||count===1&&length>3.55)){
      const at=count===1?x:x+pitch/2-.028;
      rib(segment,m,wall,at,0);
    }
  }
  for(const y of [3.407,10.00,12.99,16.495]){
    if(opts.door&&y<3.45)continue;
    box(segment,m.charcoal,0,y,.21,length,.166,.34);
    box(segment,m.bronze,0,y+.041,.384,length-.09,.053,.046);
  }
  if(opts.service&&length>20)gallery(segment,m,length-.098,12.88,Math.ceil(length/1.68));
  for(const y of [5.71,12.29,16.84]){
    box(segment,m.charcoal,0,y,.369,length-.08,.202,.301);
    box(segment,y<14?m.luminous:m.amber,0,y-.024,.527,length-.264,.046,.041);
  }
  return segment;
}

function eastHead(room,m){
  const [segment,length]=rig(room,'Annex upper bulkhead',[halfX,-halfZ],[halfX,8]);
  box(segment,m.charcoal,0,(roof+12)/2,-.14,length,roof-12,.28);
  box(segment,m.metal,0,12.17,.064,length,.34,.124);
  const count=Math.round(length/3.65),pitch=length/count;
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch-length/2;
    framePanel(segment,m,x,pitch-.24,13.15,16.25,i);
    if(i%2===1)ventilation(segment,m,x+pitch*.16,14.56);
  }
  box(segment,m.charcoal,0,16.495,.21,length,.166,.34);
  box(segment,m.bronze,0,16.536,.384,length-.09,.053,.046);
  box(segment,m.amber,0,16.816,.527,length-.264,.046,.041);
  box(room,m.charcoal,halfX+.14,(sump-.20)/2,-4,.28,-sump-.20,24);
  const [ledge,span]=rig(room,'High east maintenance ledge',[halfX,-halfZ],[halfX,halfZ]);
  gallery(ledge,m,span-.098,12.88,Math.ceil(span/1.68));
}

function ceiling(g,m){
  for(const side of [-1,1]){
    box(g,m.charcoal,side*17.19,17.337,0,2.92,.295,31.87);
    box(g,m.metal,0,17.337,side*13.72,30.07,.295,4.69);
    box(g,m.bronze,side*15.285,17.244,0,.47,.458,21.894);
    box(g,m.bronze,0,17.244,side*11.168,30.085,.458,.436);
    box(g,m.amber,side*15.113,17.035,0,.063,.033,21.869);
    box(g,m.amber,0,17.035,side*11.004,30.03,.033,.074);
    for(let i=-5;i<=5;i++){
      const z=i*2.72;
      box(g,m.charcoal,side*17.155,17.076,z,2.84,.182,1.895);
      for(let j=-1;j<=1;j++){
        box(g,m.luminous,side*17.155,16.972,z+j*.43,2.52,.040,.186);
      }
    }
    for(let i=-6;i<=6;i++){
      const x=i*2.16;
      box(g,m.charcoal,x,17.078,side*13.48,1.55,.186,3.87);
      for(let j=-1;j<=1;j++){
        box(g,m.luminous,x+j*.34,16.964,side*13.48,.114,.042,3.55);
      }
    }
  }
}

export function bayRoom(m,wall,boarding=true){
  const room=group('Danube retractable launch hangar');
  base(room,m);
  perimeter(room,m,wall,boarding);
  ceiling(room,m);
  const returnX=halfX-.71;
  shell(room,m,wall,[-halfX,-halfZ],[returnX,-halfZ],{end:true});
  box(room,m.charcoal,(returnX+halfX)/2,(sump+roof)/2,-halfZ-.14,halfX-returnX,roof-sump,.28);
  wall(returnX,-halfZ,halfX,-halfZ,.14);
  const [northLedge,ledgeSpan]=rig(room,'High north maintenance ledge',[-halfX,-halfZ],[halfX,-halfZ]);
  gallery(northLedge,m,ledgeSpan-.098,12.88,Math.ceil(ledgeSpan/1.68));
  eastHead(room,m);
  shell(room,m,wall,[halfX,8],[halfX,halfZ]);
  bayExtension(room,m,wall);
  shell(room,m,wall,[halfX,halfZ],[-halfX,halfZ],{end:true});
  shell(room,m,wall,[-halfX,halfZ],[-halfX,ingress+ingressHalf]);
  shell(room,m,wall,[-halfX,ingress+ingressHalf],[-halfX,ingress-ingressHalf],{door:true});
  shell(room,m,wall,[-halfX,ingress-ingressHalf],[-halfX,-halfZ],{service:true});
  return room;
}
