import * as THREE from 'three';
import {box, group, put, slab} from './parts.js';
import {letters} from './fronts.js';

// The docking-ring documents locate the primary port, but do not give a
// surveyed passenger room. This reception uses its own provisional footprint.
const outline = [
  [-9.24,0],[9.24,0],[11,-1.34],[11,-10.27],
  [9.30,-12],[-9.30,-12],[-11,-10.27],[-11,-1.34]
];

function frame(g,name,x,z,angle=0){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=angle;
  g.add(node);
  return node;
}

function stationXZ(node,x,z){
  const a=node.rotation.y;
  return [node.position.x+Math.cos(a)*x+Math.sin(a)*z,
    node.position.z-Math.sin(a)*x+Math.cos(a)*z];
}

function footprint(node,wall,points,extraRadius=0){
  const world=points.map(([x,z])=>stationXZ(node,x,z));
  for(const [index,a] of world.entries()){
    wall(...a,...world[(index+1)%world.length],extraRadius);
  }
}

function face(g,m,points,z,depth){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  return put(g,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),m,0,0,z);
}

function cutRect(x,y,w,h,c){
  const a=x-w/2,b=x+w/2,c0=y-h/2,d=y+h/2;
  return [[a+c,c0],[b-c,c0],[b,c0+c],[b,d-c],[b-c,d],[a+c,d],[a,d-c],[a,c0+c]];
}

function stroke(g,m,a,b,z,width,depth){
  const line=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,
    Math.hypot(b[0]-a[0],b[1]-a[1]),width,depth);
  line.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0]);
}

function edge(g,m,wall,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const length=Math.hypot(dx,dz);
  const s=frame(g,'Angled shell section',(a[0]+b[0])/2,(a[1]+b[1])/2,-Math.atan2(dz,dx));
  box(s,m.wall,0,1.65,-0.077,length,3.3,0.154);
  box(s,m.charcoal,0,0.133,-0.192,length,0.266,0.077);
  box(s,m.bronze,0,0.305,-0.206,length-0.014,0.050,0.055);
  box(s,m.charcoal,0,3.005,-0.186,length,0.252,0.104);
  box(s,m.luminous,0,2.906,-0.242,length-0.062,0.042,0.024);
  box(s,m.bronze,0,3.180,-0.169,length-0.01,0.105,0.084);
  const panels=Math.max(1,Math.round(length/2.46));
  const pitch=length/panels;
  for(let i=0;i<panels;i++){
    const x=(i+0.5)*pitch-length/2;
    const panelWidth=pitch-0.143;
    face(s,m.charcoal,cutRect(x,1.56,panelWidth,2.30,0.14),-0.189,0.037);
    face(s,m.metal,cutRect(x,1.56,panelWidth-0.095,2.17,0.14),-0.205,0.029);
    face(s,i%3===1?m.wall:m.bronze,cutRect(x,1.755,panelWidth-0.256,1.56,0.105),-0.219,0.018);
    box(s,m.charcoal,x,0.876,-0.224,panelWidth-0.28,0.109,0.028);
    box(s,m.trim,x,0.87,-0.241,panelWidth-0.48,0.018,0.015);
    for(const dir of [-1,1]){
      const px=x+dir*(panelWidth/2-0.091);
      stroke(s,m.bronze,[px-dir*0.038,0.90],[px,2.30],-0.231,0.036,0.025);
      stroke(s,m.charcoal,[px,2.30],[px-dir*0.205,2.56],-0.23,0.038,0.022);
    }
  }
  wall(...stationXZ(s,-length/2,-0.142),...stationXZ(s,length/2,-0.142),0.12);
}

function entrance(g,m,wall){
  edge(g,m,wall,outline[0],[-2.04,0]);
  edge(g,m,wall,[2.04,0],outline[1]);
  const arch=[
    [-2.65,0],[-2.0,0],[-2.0,2.65],[-1.74,2.83],[1.74,2.83],[2.0,2.65],
    [2.0,0],[2.65,0],[2.65,2.68],[2.18,3.10],[-2.18,3.10],[-2.65,2.68]
  ];
  face(g,m.charcoal,arch,-0.42,0.42);
  const beading=[
    [-2.52,0.07],[-2.13,0.07],[-2.13,2.68],[-1.77,2.91],[1.77,2.91],[2.13,2.68],
    [2.13,0.07],[2.52,0.07],[2.52,2.57],[2.09,3.02],[-2.09,3.02],[-2.52,2.57]
  ];
  face(g,m.bronze,beading,-0.442,0.041);
  box(g,m.wall,0,3.215,-0.183,5.3,0.17,0.366);
  for(const side of [-1,1]){
    box(g,m.charcoal,side*2.347,1.282,-0.449,0.263,0.913,0.06);
    box(g,m.brass,side*2.347,1.282,-0.482,0.214,0.848,0.032);
    box(g,m.glassDark,side*2.347,1.289,-0.503,0.180,0.794,0.018);
    for(let j=0;j<4;j++){
      box(g,j===2?m.teal:m.amber,side*2.347,1.49-j*0.13,-0.519,0.107-j*0.009,0.038,0.015);
    }
    wall(side*2.275,-0.43,side*2.543,-0.43,0.20);
  }
  box(g,m.amber,0,2.937,-0.447,3.49,0.028,0.018);
  box(g,m.brass,0,0.007,-0.158,3.98,0.014,0.267);
}

function deck(g,m){
  slab(g,m.deck,outline,-0.06,0.12);
  slab(g,m.charcoal,outline,3.3625,0.125);
  box(g,m.ink,0,0.004,-5.57,4.04,0.008,10.68);
  box(g,m.tile,0,0.009,-5.57,3.82,0.009,10.67);
  for(let i=0;i<8;i++){
    box(g,m.ink,0,0.014,-0.94-1.23*i,3.82,0.006,0.024);
  }
  for(const dir of [-1,1]){
    box(g,m.brass,dir*1.9,0.016,-5.58,0.051,0.007,10.54);
    for(const z of [-1.22,-3.51,-5.79,-8.09,-10.25]){
      box(g,m.charcoal,dir*1.79,0.019,z,0.115,0.012,0.48);
      box(g,m.amber,dir*1.79,0.027,z,0.055,0.012,0.30);
    }
  }
  for(const z of [-1.59,-4.88,-8.18,-11.12]){
    const breadth=z < -10.5 ? 19.6 : 21.3;
    box(g,m.charcoal,0,3.188,z,breadth,0.233,0.32);
    box(g,m.bronze,0,3.065,z,breadth-0.045,0.073,0.24);
    for(const side of [-1,1]){
      box(g,m.luminous,side*4.91,3.025,z,8.89,0.024,0.075);
    }
    for(let i=-8;i<=8;i++){
      box(g,m.metal,i*1.15,3.013,z,0.048,0.018,0.158);
    }
  }
  for(const side of [-1,1]){
    for(const z of [-3.25,-6.57,-9.72]){
      box(g,m.charcoal,side*2.87,3.200,z,0.431,0.204,2.92);
      box(g,m.metal,side*2.87,3.096,z,0.319,0.069,2.82);
      box(g,m.amber,side*2.87,3.049,z,0.087,0.023,2.67);
    }
  }
}

function departureMap(g,m){
  const map=frame(g,'Docking ring diagram',-3.08,-11.47);
  function orbit(r,mat){
    return put(map,new THREE.TorusGeometry(r,0.011,6,48),mat,0,1.73,0);
  }
  orbit(0.637,m.teal);
  orbit(0.425,m.bronze);
  orbit(0.203,m.teal);
  orbit(0.081,m.amber);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6, x=Math.cos(a), y=Math.sin(a);
    stroke(map,i%4===0?m.luminous:m.trim,[x*0.668,1.73+y*0.668],[x*0.751,1.73+y*0.751],0,0.014,0.013);
    if(i%4===0)stroke(map,m.teal,[x*0.103,1.73+y*0.103],[x*0.632,1.73+y*0.632],0,0.011,0.011);
  }
  const port=frame(g,'Primary port indication',-3.72,-11.47);
  box(port,m.amber,0,1.73,0.01,0.093,0.081,0.018);
}

function departures(g,m,wall){
  const board=frame(g,'Departure display and passenger information',0,-11.74);
  face(board,m.charcoal,cutRect(0,1.74,10.38,2.53,0.339),-0.091,0.169);
  face(board,m.metal,cutRect(0,1.74,10.22,2.38,0.329),0.071,0.057);
  face(board,m.bronze,cutRect(0,1.74,10.05,2.23,0.306),0.121,0.050);
  face(board,m.glassDark,cutRect(0,1.73,9.88,2.08,0.289),0.169,0.034);
  box(board,m.charcoal,0,2.534,0.207,8.92,0.297,0.032);
  box(board,m.amber,0,2.359,0.225,8.94,0.026,0.017);
  letters(board,'DEPARTURES',m.luminous,4.52,2.549,0.146,0.230);
  box(board,m.bronze,-1.71,1.589,0.216,0.019,1.41,0.022);
  const rows=[
    ['BAJOR','BOARDING',m.teal],
    ['RING TRANSFER','READY',m.teal],
    ['CARGO LIAISON','HOLD',m.amber]
  ];
  for(const [index,[route,state,color]] of rows.entries()){
    const y=2.05-index*0.369;
    box(board,m.charcoal,1.37,y,0.212,5.71,0.257,0.024);
    box(board,color,-1.147,y,0.229,0.112,0.064,0.015);
    const label=frame(board,'Schedule row destination',0.233,0.235);
    const status=frame(board,'Schedule row status',3.055,0.235);
    letters(label,route,m.trim,2.34,y,0.100,0);
    letters(status,state,color,1.74,y,0.102,0);
    box(board,m.bronze,1.805,y,0.230,0.015,0.162,0.018);
  }
  for(const x of [-4.59,4.59]){
    box(board,m.charcoal,x,1.694,0.314,0.177,1.463,0.192);
    for(let i=0;i<11;i++)box(board,i%4===0?m.amber:m.bronze,x,1.175+i*0.103,0.422,0.082,0.028,0.021);
  }
  box(board,m.bronze,0,0.565,0.196,8.67,0.103,0.057);
  departureMap(g,m);
  wall(-5.19,-11.47,5.19,-11.47,0.177);
}

function counter(g,m,wall,x,z,name){
  const desk=frame(g,name,x,z);
  const plan=[[-1.63,-0.426],[1.63,-0.426],[1.86,-0.181],[1.68,0.398],
    [1.35,0.56],[-1.33,0.56],[-1.69,0.396],[-1.86,-0.181]];
  slab(desk,m.charcoal,plan.map(([px,pz])=>[px*0.91,pz*0.86]),0.073,0.146,0.018);
  slab(desk,m.metal,plan.map(([px,pz])=>[px*0.91,pz*0.92]),0.446,0.70,0.025);
  slab(desk,m.charcoal,plan,0.809,0.152);
  slab(desk,m.bronze,plan,0.897,0.083);
  slab(desk,m.brass,plan.map(([px,pz])=>[px*0.991,pz*0.995]),0.946,0.030);
  slab(desk,m.metal,plan.map(([px,pz])=>[px*0.931,pz*0.931]),0.972,0.036);
  face(desk,m.rust,cutRect(0,0.489,2.54,0.527,0.078),0.485,0.061);
  face(desk,m.bronze,cutRect(0,0.476,2.45,0.407,0.075),0.546,0.022);
  box(desk,m.amber,0,0.722,0.554,2.49,0.032,0.017);
  letters(desk,'CHECK-IN',m.trim,1.62,0.506,0.137,0.573);
  for(const side of [-1,1]){
    const panel=frame(desk,'Agent terminal',side*0.84,-0.17,side*0.13);
    box(panel,m.charcoal,0,1.023,0,0.563,0.082,0.281);
    const screen=group('Angled screen');
    panel.add(screen);
    screen.position.set(0,1.119,-0.017);
    screen.rotation.x=-0.48;
    box(screen,m.bronze,0,0,0,0.537,0.335,0.045);
    box(screen,m.glassDark,0,0,-0.03,0.463,0.269,0.018);
    for(let j=0;j<4;j++){
      box(screen,j%3===0?m.amber:m.teal,-0.027+j*0.023,0.082-j*0.052,-0.045,
        0.333-j*0.038,0.014,0.009);
    }
  }
  footprint(desk,wall,plan,0.032);
}

function chairBench(g,m,wall,x,z,angle,name){
  const seating=frame(g,name,x,z,angle);
  const plan=[[-1.51,-0.376],[1.51,-0.376],[1.66,-0.199],[1.66,0.287],[1.43,0.433],
    [-1.43,0.433],[-1.66,0.287],[-1.66,-0.199]];
  slab(seating,m.charcoal,plan.map(([px,pz])=>[px*0.87,pz*0.86]),0.077,0.153,0.012);
  slab(seating,m.bronze,plan.map(([px,pz])=>[px*0.89,pz*0.84]),0.285,0.27,0.025);
  slab(seating,m.metal,plan,0.409,0.124,0.010);
  box(seating,m.amber,0,0.368,0.425,2.55,0.025,0.017);
  for(let i=-1;i<=1;i++){
    const u=i*1.05;
    slab(seating,m.rust,[[u-0.465,-0.239],[u+0.465,-0.239],[u+0.484,-0.143],
      [u+0.474,0.262],[u+0.374,0.33],[u-0.374,0.33],[u-0.474,0.262],[u-0.484,-0.143]],0.521,0.105,0.027);
    const back=box(seating,m.charcoal,u,0.818,-0.326,0.973,0.545,0.129);
    back.rotation.x=-0.20;
    const rest=box(seating,m.rust,u,0.836,-0.246,0.833,0.434,0.072);
    rest.rotation.x=-0.20;
    box(seating,m.bronze,u,0.926,-0.198,0.698,0.031,0.025).rotation.x=-0.20;
  }
  for(const u of [-1.57,-0.527,0.527,1.57]){
    box(seating,m.bronze,u,0.665,0.246,0.052,0.32,0.05);
    box(seating,m.charcoal,u,0.835,0.109,0.062,0.062,0.359);
  }
  footprint(seating,wall,[[-1.70,-0.447],[1.70,-0.447],[1.70,0.478],[-1.70,0.478]],0.018);
}

export function berth(m,wall){
  const reception=group('Primary Docking Port reception lounge');
  deck(reception,m);
  entrance(reception,m,wall);
  for(let i=1;i<outline.length;i++){
    edge(reception,m,wall,outline[i],outline[(i+1)%outline.length]);
  }
  departures(reception,m,wall);
  counter(reception,m,wall,-6.36,-6.78,'Passenger check-in');
  chairBench(reception,m,wall,-8.7,-3.37,Math.PI/2,'Reception waiting seats');
  chairBench(reception,m,wall,8.50,-3.25,-Math.PI/2,'Waiting seats near entrance');
  chairBench(reception,m,wall,8.72,-7.38,-Math.PI/2,'Waiting seats near departures');
  chairBench(reception,m,wall,5.60,-7.99,Math.PI/2,'Inner lounge seats');
  return reception;
}
