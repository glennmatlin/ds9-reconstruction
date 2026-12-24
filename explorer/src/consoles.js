import * as THREE from 'three';
import {opsWall} from './ops-fit.js';
import {box, group, put, slab} from './parts.js';

// Fitted console and table outlines.
const tableCenter=[0,-0.10286207238472911];
const tablePlan=[
  [-0.4521712190650785,-1.23385820525533],
  [0.42493198900091717,-1.23385820525533],
  [0.5829195233730516,-0.7403149231531985],
  [0.7681462878093505,-0.23067783837382316],
  [0.8171769019248396,0.1984902330193351],
  [0.7409070577451891,0.6276583044124934],
  [0.3976927589367559,0.815419335647],
  [0.29963153070577453,1.0514617749132373],
  [-0.2778401466544467,1.0514617749132373],
  [-0.37045352887259453,0.815419335647],
  [-0.7136678276810278,0.6276583044124934],
  [-0.7790419798350143,0.18776103123450671],
  [-0.7354592117323556,-0.24140704015865144],
  [-0.5938152153987155,-0.7403149231531985]
];
const forwardWall=opsWall[0][1];
const forwardPlan=[
  [-2.07,forwardWall+.09],[2.01,forwardWall+.09],
  [1.7651021081576521,-3.48256063460585],
  [1.3020351970669097,-2.6993289043133366],
  [0.8444161319890009,-2.5866722855726327],
  [0.02723923006416132,-2.5598492811105604],
  [-0.7572505957836834,-2.5813076846802185],
  [-1.4600227314390473,-2.6993289043133366],
  [-1.7433107241063244,-3.48256063460585]
];

function perimeter(wall,points,radius){
  for(const [index,a] of points.entries()) wall(...a,...points[(index+1)%points.length],radius);
}

function layer(g,material,outline,factor,y,thickness) {
  return slab(g,material,outline.map(([x,z])=>[x*factor,z*factor]),y,thickness);
}

function ring(g,material,radius,width,x,y,z,vertical=false,segments=48){
  const o=put(g,new THREE.TorusGeometry(radius,width,5,segments),material,x,y,z);
  if(!vertical)o.rotation.x=-Math.PI/2;
  return o;
}

// Instrument furniture has its own local XZ deck plane so the screen and
// angled readouts can use the same small set of solid shapes.
function trace(g,material,x1,z1,x2,z2,y,width){
  const length=Math.hypot(x2-x1,z2-z1);
  const o=box(g,material,(x1+x2)*0.5,y,(z1+z2)*0.5,length,0.008,width);
  o.rotation.y=-Math.atan2(z2-z1,x2-x1);
}

function stationDiagram(parent,m,x,y,z,r){
  ring(parent,m.trim,r,0.006,x,y,z);
  ring(parent,m.teal,r*0.94,0.004,x,y+0.001,z);
  ring(parent,m.brass,r*0.77,0.004,x,y,z);
  ring(parent,m.teal,r*0.46,0.006,x,y,z);
  ring(parent,m.luminous,r*0.16,0.005,x,y,z,false,24);
  for(let index=0;index<3;index++){
    const a=(index/3-0.25)*Math.PI*2;
    const dx=Math.cos(a), dz=Math.sin(a);
    trace(parent,m.teal,x+dx*r*0.16,z+dz*r*0.16,x+dx*r*0.77,z+dz*r*0.77,y,0.008);
    const needle=box(parent,m.amber,x+dx*r*0.73,y+0.005,z+dz*r*0.73,0.041,0.012,0.022);
    needle.rotation.y=-a;
  }
  for(let index=0;index<12;index++){
    const a=(index/12)*Math.PI*2;
    const dx=Math.cos(a), dz=Math.sin(a);
    trace(parent,index%3===0?m.amber:m.teal,x+dx*r*1.06,z+dz*r*1.06,x+dx*r*1.15,z+dz*r*1.15,y,0.008);
  }
}

function readout(parent,m,x,y,z,width,depth,tilt=0,angle=0){
  const panel=group('Recessed station readout');
  panel.position.set(x,y,z);
  panel.rotation.order='YXZ';
  panel.rotation.y=angle;
  panel.rotation.x=tilt;
  parent.add(panel);
  const w=width/2,d=depth/2;
  const outline=[[-w,-d*0.65],[-w*0.84,-d],[w*0.84,-d],[w,-d*0.65],
    [w,d*0.63],[w*0.85,d],[-w*0.85,d],[-w,d*0.63]];
  layer(panel,m.bronze,outline,1,0.021,0.045);
  layer(panel,m.charcoal,outline,0.94,0.052,0.023);
  layer(panel,m.glassDark,outline,0.84,0.067,0.017);
  box(panel,m.teal,-w*0.2,0.082,-d*0.38,width*0.48,0.011,0.018);
  for(let i=0;i<5;i++){
    const key=i%2?m.amber:m.luminous;
    box(panel,key,(-0.29+i*0.137)*width,0.086,d*0.43,width*0.093,0.013,depth*0.14);
    box(panel,i!==4?m.teal:m.red,(-0.26+i*0.115)*width,0.081,
      d*0.075,width*(0.069+(i%3)*0.021),0.010,depth*0.11);
  }
  box(panel,m.red,w*0.55,0.083,-d*0.38,width*0.08,0.014,0.024);
}

function taperedSides(g,material,outline,lower,upper,y0,y1){
  const positions=[];
  for(const [i,[x,z]] of outline.entries()){
    const [u,v]=outline[(i+1)%outline.length];
    positions.push(x*lower,y0,z*lower,x*upper,y1,z*upper,u*upper,y1,v*upper,
      x*lower,y0,z*lower,u*upper,y1,v*upper,u*lower,y0,v*lower);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  put(g,geometry,material);
}

function table(g,m,wall){
  const command=group('Ops briefing table');
  command.position.set(tableCenter[0],0,tableCenter[1]);
  g.add(command);
  layer(command,m.charcoal,tablePlan,.65,.0535,.107);
  layer(command,m.bronze,tablePlan,.60,.133,.052);
  layer(command,m.metal,tablePlan,.58,.357,.40);
  taperedSides(command,m.metal,tablePlan,.58,.92,.557,.814);
  layer(command,m.charcoal,tablePlan,.92,.849,.07);
  taperedSides(command,m.bronze,tablePlan,.92,1,.884,.957);
  layer(command,m.bronze,tablePlan,1,.968,.022);
  layer(command,m.brass,tablePlan,.991,.987,.016);
  layer(command,m.charcoal,tablePlan,.943,1.002,.016);
  put(command,new THREE.CylinderGeometry(.443,.443,.015,48),m.bronze,0,1.015,0);
  put(command,new THREE.CylinderGeometry(.414,.414,.012,48),m.glassDark,0,1.026,0);
  stationDiagram(command,m,0,1.036,0,.335);
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      box(command,m.charcoal,s*.48,.331,.17+i*.084,.043,.161,.035);
    }
    readout(command,m,s*.635,1.007,.207,.36,.167,0,-s*Math.PI/2);
    readout(command,m,s*.538,1.007,-.476,.378,.176,0,-s*1.42);
    box(command,m.amber,s*.72,.959,.173,.028,.016,.143);
  }
  readout(command,m,0,1.019,-.911,.50,.266,-.15,Math.PI);
  readout(command,m,0,1.013,.793,.42,.21,.19);
  const outline=tablePlan.map(([x,z])=>[x+tableCenter[0],z+tableCenter[1]]);
  perimeter(wall,outline,.025);
}

function forward(g,m,wall){
  const console=group('Forward recessed console');
  g.add(console);
  const heel=forwardPlan.map(([x,z])=>[x*.91,forwardWall+.09+(z-forwardWall-.09)*.96]);
  slab(console,m.charcoal,heel,.104,.208);
  slab(console,m.metal,heel,.429,.446);
  slab(console,m.bronze,forwardPlan,.688,.094);
  slab(console,m.charcoal,forwardPlan,.770,.082);
  const lip=forwardPlan.slice(3,-1);
  for(const [i,[x,z]] of lip.entries()){
    if(i===0)continue;
    const [u,v]=lip[i-1];
    trace(console,m.brass,x*.975,z-.035,u*.975,v-.035,.817,.031);
  }
  for(const side of [-1,1]){
    readout(console,m,side*1.02,.818,-3.063,.655,.629,.21,-side*.27);
    readout(console,m,side*.457,.817,-3.065,.46,.626,.18,-side*.09);
    const standing=box(console,m.bronze,side*1.685,.83,-4.13,.25,.16,1.07);
    standing.rotation.y=side*.23;
  }
  readout(console,m,0,.821,-3.13,.395,.681,.22);
  readout(console,m,0,.818,-4.29,1.42,.454,.28);
  perimeter(wall,forwardPlan,.04);
}

function screen(g,m){
  const display=group('Ops main viewscreen');
  display.position.set(0,2.35,forwardWall+.14);
  display.rotation.x=Math.PI/2;
  g.add(display);
  for (const x of [-1.46, 1.46]) {
    for (const y of [1.74, 2.96]) box(g,m.metal,x,y,forwardWall+.105,0.26,0.18,0.09);
  }
  const outline=[
    [-1.98,-0.74],[-1.69,-1.04],[1.69,-1.04],[1.98,-0.74],
    [1.98,0.74],[1.69,1.04],[-1.69,1.04],[-1.98,0.74]
  ];
  layer(display,m.charcoal,outline,1,0.043,0.08);
  layer(display,m.bronze,outline,0.989,0.087,0.052);
  layer(display,m.trim,outline,0.941,0.123,0.024);
  layer(display,m.charcoal,outline,0.90,0.148,0.030);
  layer(display,m.teal,outline,0.852,0.17,0.011);
  layer(display,m.glassDark,outline,0.838,0.181,0.012);
  // An abstract local tactical display built from emissive strips.
  stationDiagram(display,m,-0.27,0.197,0,0.546);
  for(const s of [-1,1]){
    for(const z of [-0.69,0.69]){
      trace(display,m.teal,s*1.47,z,s*1.09,z,0.203,0.014);
      trace(display,m.teal,s*1.47,z,s*1.47,z*0.75,0.203,0.014);
    }
  }
  trace(display,m.trim,-1.36,0.09,-0.91,0.09,0.20,0.006);
  trace(display,m.brass,0.28,-0.15,0.61,-0.39,0.20,0.01);
  trace(display,m.brass,0.61,-0.39,1.12,-0.39,0.20,0.01);
  for(let i=0;i<5;i++){
    box(display,i%2?m.teal:m.amber,1.08,0.203,i*0.095-0.08,0.24-(i%3)*0.044,0.011,0.027);
  }
  for(const side of [-1,1]){
    box(display,m.amber,side*1.79,0.169,0,0.047,0.018,0.49);
    box(display,m.bronze,side*1.88,0.179,-0.38,0.068,0.036,0.31);
  }
}

export function consoles(g,m,wall){
  table(g,m,wall);
  forward(g,m,wall);
  screen(g,m);
}
