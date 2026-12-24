import * as THREE from 'three';
import {box,group,put,slab} from './parts.js';

const deskBase = [14.38, 4.46];
const tangentAngle = 0.636;
const deskOutline = [
  [-1.20,-0.22], [-0.85,-0.45], [0.39,-0.49], [0.86,-0.41],
  [1.18,-0.15], [1.10,0.24], [0.79,0.41], [0.39,0.31],
  [-0.30,0.31], [-0.72,0.44], [-1.15,0.23]
];

// Stage 17 shows the office desk diagonal to the door and a chair behind it.
// Its sizes and finish, the visitor seat and the display contents are
// reconstruction choices. The Technical Manual cutaway informs the trim.
function fixture(parent,name,x,z,angle=0) {
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=angle;
  parent.add(node);
  return node;
}

function project(node,x,z) {
  const a=node.rotation.y;
  return [node.position.x+Math.cos(a)*x+Math.sin(a)*z,
    node.position.z-Math.sin(a)*x+Math.cos(a)*z];
}

function boundary(node,wall,points,radius) {
  const world=points.map(point=>project(node,...point));
  for(const [i,a] of world.entries()) wall(...a,...world[(i+1)%world.length],radius);
}

function layer(g,m,outline,scale,height,thickness,bevel=0) {
  return slab(g,m,outline.map(([x,z])=>[x*scale,z*scale]),height,thickness,bevel);
}

function cylinder(g,m,x,y,z,top,bottom,height,segments=14) {
  return put(g,new THREE.CylinderGeometry(top,bottom,height,segments),m,x,y,z);
}

function beam(g,m,a,b,w,d=w) {
  const start=new THREE.Vector3(...a);
  const end=new THREE.Vector3(...b);
  const center=start.clone().lerp(end,0.5);
  const object=box(g,m,...center,w,start.distanceTo(end),d);
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
}

function deskTerminal(g,m) {
  const terminal=group('Desk terminal');
  terminal.position.set(0.66,0.93,-0.19);
  terminal.rotation.y=0.26;
  g.add(terminal);
  box(terminal,m.charcoal,0,0.034,0,0.57,0.07,0.315);
  box(terminal,m.bronze,0,0.115,-0.079,0.47,0.147,0.124);
  const face=group('Slanted desk display');
  face.rotation.x=0.47;
  face.position.set(0,0.142,-0.021);
  terminal.add(face);
  box(face,m.metal,0,0,0,0.52,0.35,0.066);
  box(face,m.glassDark,0,0.032,0.039,0.444,0.248,0.022);
  for(const [i,y] of [0.093,0.051,0.006,-0.037].entries()) {
    box(face,i%2?m.teal:m.amber,-0.049+(i%2)*0.044,y,0.054,0.244+(i%3)*0.022,0.013,0.011);
  }
  for(let i=0;i<5;i++){
    box(terminal,i%2?m.amber:m.teal,-0.18+0.081*i,0.071,0.10,0.047,0.016,0.034);
  }
}

function desk(g,m,wall) {
  const station=fixture(g,'Security chief’s desk',...deskBase,tangentAngle);
  layer(station,m.charcoal,deskOutline,0.77,0.065,0.125);
  slab(station,m.metal,[[-1.04,-0.18],[-0.77,-0.40],[0.71,-0.36],
    [1.02,-0.13],[0.93,0.12],[0.67,0.25],[-0.61,0.25],[-1.02,0.13]],0.36,0.64,0.025);
  box(station,m.bronze,-0.16,0.41,-0.34,1.43,0.395,0.102);
  box(station,m.rust,-0.16,0.41,-0.402,1.32,0.34,0.052);
  for(const s of [-1,1]){
    beam(station,m.brass,[s*0.72,0.22,-0.434],[s*0.59,0.60,-0.435],0.031,0.019);
    box(station,m.amber,s*0.264,0.553,-0.436,0.096,0.019,0.011);
  }
  layer(station,m.charcoal,deskOutline,0.945,0.73,0.13);
  layer(station,m.bronze,deskOutline,0.998,0.81,0.083);
  layer(station,m.brass,deskOutline,1,0.863,0.032);
  layer(station,m.metal,deskOutline,0.98,0.893,0.038);
  layer(station,m.charcoal,deskOutline,0.906,0.918,0.016);
  deskTerminal(station,m);
  box(station,m.trim,-0.54,0.936,-0.072,0.31,0.015,0.173).rotation.y=0.18;
  box(station,m.bronze,-0.54,0.949,-0.13,0.287,0.014,0.031).rotation.y=0.18;
  boundary(station,wall,deskOutline,0.04);
  const [chiefX,chiefZ]=project(station,0.47,0.83);
  chair(g,m,wall,chiefX,chiefZ,tangentAngle);
  const [guestX,guestZ]=project(station,-0.70,-1.13);
  chair(g,m,wall,guestX,guestZ,tangentAngle+Math.PI,0.89);
}

function chair(g,m,wall,x,z,angle,scale=1) {
  const seat=fixture(g,'Office chair',x,z,angle);
  seat.scale.setScalar(scale);
  cylinder(seat,m.charcoal,0,0.039,0,0.20,0.27,0.078,8);
  cylinder(seat,m.metal,0,0.248,0,0.055,0.073,0.378,10);
  const plan=[[-0.19,-0.235],[0.19,-0.235],[0.239,-0.15],[0.222,0.226],
    [-0.222,0.226],[-0.239,-0.15]];
  layer(seat,m.metal,plan,1,0.439,0.072,0.012);
  layer(seat,m.rust,plan,0.945,0.497,0.068,0.021);
  for(const s of [-1,1]){
    beam(seat,m.bronze,[s*0.178,0.455,0.166],[s*0.197,0.90,0.264],0.044,0.045);
    beam(seat,m.metal,[s*0.225,0.47,-0.065],[s*0.23,0.642,-0.048],0.035,0.033);
    box(seat,m.charcoal,s*0.231,0.651,0.026,0.066,0.044,0.282);
  }
  box(seat,m.charcoal,0,0.82,0.24,0.426,0.335,0.104).rotation.x=0.16;
  box(seat,m.rust,0,0.821,0.18,0.354,0.270,0.036).rotation.x=0.16;
  for(const y of [0.76,0.86]) box(seat,m.bronze,0,y,0.157,0.313,0.015,0.013);
  wall(x,z,x,z,0.39*scale);
}

function scope(g,m,distance) {
  const centerX=-0.32;
  for(const radius of [0.22,0.155,0.079]){
    put(g,new THREE.TorusGeometry(radius,0.005,5,24),m.teal,centerX,1.99,distance);
  }
  for(const i of [0,1,2]){
    const angle=(i/3-0.25)*Math.PI*2;
    const [x,y]=[Math.cos(angle),Math.sin(angle)];
    beam(g,m.amber,[centerX+x*0.08,1.99+y*0.08,distance],
      [centerX+x*0.155,1.99+y*0.155,distance],0.009,0.008);
  }
  box(g,m.luminous,centerX,1.99,distance,0.018,0.018,0.009);
  for(const [i,y] of [1.83,1.91,2.00,2.085,2.165].entries()){
    box(g,i%3?m.teal:m.amber,0.243,y,distance,0.26+(i%2)*0.095,0.019,0.009);
    box(g,m.bronze,0.48,y,distance,0.058,0.018,0.009);
  }
  for(const s of [-1,1]){
    box(g,m.amber,s*0.605,1.983,distance,0.022,0.18,0.009);
    for(const y of [1.768,2.200])box(g,m.trim,s*0.592,y,distance,0.083,0.013,0.011);
  }
}

function monitor(g,m,wall) {
  const display=fixture(g,'Security status monitor',14.926,5.641,tangentAngle);
  box(display,m.charcoal,0,1.975,0.109,1.65,0.82,0.238);
  box(display,m.metal,0,1.975,-0.018,1.625,0.785,0.108);
  box(display,m.bronze,0,1.975,-0.075,1.514,0.687,0.039);
  box(display,m.glassDark,0,1.975,-0.104,1.326,0.565,0.027);
  scope(display,m,-0.122);
  for(const s of [-1,1]){
    beam(display,m.bronze,[s*0.785,1.578,-0.02],[s*0.78,2.37,-0.02],0.064,0.085);
    box(display,m.charcoal,s*0.68,1.495,-0.041,0.202,0.087,0.135);
    box(display,m.amber,s*0.68,1.495,-0.115,0.091,0.027,0.012);
  }
  wall(...project(display,-0.83,-0.108),...project(display,0.83,-0.108),0.024);
}

function cabinet(g,m,wall) {
  const storage=fixture(g,'Duty records cabinet',11.878,4.946,-1.23);
  box(storage,m.charcoal,0,0.066,0,1.43,0.132,0.412);
  box(storage,m.metal,0,0.48,0,1.43,0.82,0.461);
  box(storage,m.bronze,0,0.93,0,1.51,0.093,0.52);
  box(storage,m.charcoal,0,0.988,0,1.457,0.026,0.473);
  for(const y of [0.30,0.54,0.75]){
    box(storage,m.bronze,0,y,-0.241,1.348,0.16,0.062);
    box(storage,m.wall,0,y,-0.276,1.251,0.108,0.017);
    box(storage,m.charcoal,0,y,-0.292,0.31,0.021,0.021);
    box(storage,m.amber,0.506,y,-0.291,0.017,0.022,0.012);
  }
  for(const x of [-0.63,0.62]){
    box(storage,m.trim,x,0.998,-0.048,0.081,0.015,0.092);
  }
  boundary(storage,wall,[[-0.757,-0.304],[0.757,-0.304],[0.757,0.263],[-0.757,0.263]],0.022);
}

function fixtures(g,m) {
  for(const [x,z,len] of [[12.73,2.21,1.22],[14.37,4.26,1.79],[14.92,4.99,1.47]]){
    const light=fixture(g,'Baffled ceiling fixture',x,z,tangentAngle);
    const tray=[
      [-len/2,-0.097],[-len/2+0.13,-0.226],[len/2-0.13,-0.226],
      [len/2,-0.097],[len/2,0.097],[len/2-0.13,0.226],
      [-len/2+0.13,0.226],[-len/2,0.097]
    ];
    layer(light,m.charcoal,tray,1,3.003,0.198,0.013);
    layer(light,m.bronze,tray,0.92,2.898,0.047);
    for(const s of [-1,1]){
      box(light,m.luminous,0,2.871,s*0.09,len-0.31,0.023,0.098);
    }
    for(let i=0;i<6;i++){
      box(light,m.metal,(i-2.5)*((len-0.41)/5),2.854,0,0.019,0.018,0.328);
    }
  }
}

export function furnishSecurity(g,m,wall) {
  const office=group('Security office furniture and fixtures');
  g.add(office);
  cabinet(office,m,wall);
  desk(office,m,wall);
  monitor(office,m,wall);
  fixtures(office,m);
}
