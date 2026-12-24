import * as THREE from 'three';
import {box, group, put, slab} from './parts.js';

const taper=Math.atan(0.58/6.32);

// The Danube cutaway shows a glazed aft living compartment with an oblong
// table and crew seats. The compact sleeping and galley furniture below is
// one fit for the available pressure cabin, with dimensions provisional.
function fixture(g,name,x,z,a=0){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=a;
  g.add(node);
  return node;
}

function localPoint(node,x,z){
  const angle=node.rotation.y;
  return [node.position.x+Math.cos(angle)*x+Math.sin(angle)*z,
    node.position.z-Math.sin(angle)*x+Math.cos(angle)*z];
}

function block(node,wall,points,extra=0.018){
  const outline=points.map(p=>localPoint(node,...p));
  for(const [index,a] of outline.entries())wall(...a,...outline[(index+1)%outline.length],extra);
}

function deckRectangle(x,z,length,depth,corner){
  const a=x-length/2,b=x+length/2,c=z-depth/2,d=z+depth/2;
  return [[a+corner,c],[b-corner,c],[b,c+corner],[b,d-corner],
    [b-corner,d],[a+corner,d],[a,d-corner],[a,c+corner]];
}

function round(g,m,x,y,z,top,bottom,h,segments=16){
  return put(g,new THREE.CylinderGeometry(top,bottom,h,segments),m,x,y,z);
}

function bolster(g,m,x,y,z,width,depth,h,corner){
  return slab(g,m,deckRectangle(x,z,width,depth,corner),y,h,0.022);
}

function bunk(g,m,wall,cloth){
  const bunks=fixture(g,'Two crew sleeping berths',-1.436,6.64,taper);
  const shell=deckRectangle(0,0,0.790,2.34,0.116);
  slab(bunks,m.charcoal,shell,0.148,0.26);
  slab(bunks,m.cool,shell,0.298,0.10,0.014);
  box(bunks,m.cool,-0.379,1.158,0,0.061,1.951,2.16);
  for(const z of [-1.102,1.102]){
    box(bunks,m.cool,0,1.101,z,0.729,1.977,0.104);
    box(bunks,m.enamel,0.311,1.102,z,0.104,1.984,0.112);
    box(bunks,m.charcoal,0.372,1.199,z,0.024,0.241,0.084);
    box(bunks,m.azul,0.387,1.192,z,0.017,0.161,0.031);
  }
  for(const [i,height] of [0.396,1.369].entries()){
    slab(bunks,m.cool,shell,height,0.10,0.011);
    box(bunks,m.enamel,0.362,height-0.016,0,0.073,0.12,2.186);
    box(bunks,m.azul,0.402,height+0.003,0,0.021,0.022,1.79);
    bolster(bunks,cloth,0,height+0.104,0,0.65,2.063,0.092,0.09);
    bolster(bunks,m.enamel,0,height+0.188,0.753,0.483,0.359,0.071,0.065);
    bolster(bunks,m.cool,0,height+0.156,-0.617,0.533,0.673,0.023,0.025);
    for(let j=0;j<5;j++){
      box(bunks,m.charcoal,0,height+0.182,-0.544-j*0.083,0.50,0.010,0.008);
    }
    box(bunks,m.luminous,-0.348,height+0.686,0.52,0.036,0.032,0.82);
    box(bunks,i?m.azul:m.teal,-0.339,height+0.385,0.786,0.022,0.065,0.141);
  }
  slab(bunks,m.cool,shell,2.141,0.095,0.010);
  box(bunks,m.charcoal,0.379,2.109,0,0.061,0.094,2.164);
  box(bunks,m.enamel,0.398,2.125,0,0.041,0.026,2.003);
  const ladderZ=-0.915;
  for(const dir of [-1,1]){
    box(bunks,m.cool,0.440,0.918,ladderZ+dir*0.127,0.046,1.836,0.043);
  }
  for(let i=0;i<7;i++){
    box(bunks,m.enamel,0.458,0.222+i*0.226,ladderZ,0.052,0.028,0.242);
    box(bunks,m.charcoal,0.461,0.239+i*0.226,ladderZ,0.055,0.012,0.147);
  }
  block(bunks,wall,[[-0.414,-1.18],[0.496,-1.18],[0.496,1.18],[-0.414,1.18]]);
}

function galley(g,m,wall){
  const cabinet=fixture(g,'Aft food and equipment service',1.524,5.95,-taper);
  box(cabinet,m.charcoal,0.014,0.089,0,0.748,0.178,1.90);
  box(cabinet,m.cool,0.008,0.475,0,0.756,0.695,1.98);
  slab(cabinet,m.enamel,deckRectangle(-0.014,0,0.789,1.99,0.095),0.844,0.077,0.015);
  for(let i=-1;i<=1;i++){
    box(cabinet,m.charcoal,-0.379,0.489,i*0.585,0.025,0.525,0.555);
    box(cabinet,m.cool,-0.397,0.491,i*0.585,0.024,0.497,0.52);
    box(cabinet,m.enamel,-0.414,0.628,i*0.585,0.021,0.018,0.242);
  }
  box(cabinet,m.cool,0.275,1.487,0,0.237,1.211,1.98);
  box(cabinet,m.cool,0.031,2.025,0,0.701,0.184,1.98);
  box(cabinet,m.enamel,-0.323,2.025,0,0.039,0.142,1.929);
  box(cabinet,m.luminous,-0.224,1.918,-0.352,0.124,0.023,0.800);
  for(const z of [-0.869,0.879]){
    box(cabinet,m.cool,0.028,1.436,z,0.68,1.081,0.163);
    box(cabinet,m.enamel,-0.315,1.435,z,0.039,1.054,0.112);
  }
  const recessZ=-0.335;
  box(cabinet,m.charcoal,0.123,1.418,recessZ,0.101,0.857,0.809);
  box(cabinet,m.glassDark,0.064,1.429,recessZ,0.035,0.683,0.686);
  box(cabinet,m.cool,-0.136,1.049,recessZ,0.506,0.083,0.836);
  box(cabinet,m.charcoal,-0.084,1.099,recessZ,0.357,0.021,0.532);
  round(cabinet,m.cool,-0.069,1.116,recessZ,0.137,0.144,0.014);
  round(cabinet,m.charcoal,-0.069,1.125,recessZ,0.113,0.113,0.008);
  box(cabinet,m.cool,-0.232,1.810,recessZ,0.306,0.069,0.764);
  box(cabinet,m.azul,-0.373,1.807,recessZ,0.034,0.028,0.463);
  for(const z of [-0.727,0.057]){
    box(cabinet,m.enamel,-0.295,1.444,z,0.201,0.674,0.066);
  }
  box(cabinet,m.charcoal,-0.327,1.497,0.435,0.07,0.595,0.548);
  box(cabinet,m.glassDark,-0.372,1.532,0.435,0.025,0.457,0.459);
  for(let i=0;i<5;i++){
    box(cabinet,i%2?m.azul:m.teal,-0.39,1.67-i*0.068,0.416+i*0.017,0.013,0.023,0.317-i*0.028);
  }
  for(const pz of [0.598,0.658,0.719]){
    box(cabinet,m.amber,-0.39,1.303,pz,0.012,0.038,0.034);
  }
  block(cabinet,wall,deckRectangle(-0.018,0,0.822,2.015,0.074));
}

function lockers(g,m,wall){
  const locker=fixture(g,'Aft stowage bank',1.464,7.57,-taper);
  const plan=deckRectangle(0,0,0.598,0.936,0.09);
  slab(locker,m.charcoal,plan,0.11,0.22,0.008);
  box(locker,m.cool,0.007,1.042,0,0.583,1.86,0.892);
  for(const y of [0.538,1.463]){
    box(locker,m.charcoal,-0.293,y,0,0.033,0.837,0.83);
    box(locker,m.cool,-0.313,y,0,0.022,0.799,0.794);
    box(locker,m.enamel,-0.326,y+0.227,0.11,0.023,0.034,0.324);
    box(locker,m.azul,-0.332,y+0.227,-0.282,0.015,0.034,0.076);
  }
  box(locker,m.enamel,0.006,1.993,0,0.597,0.07,0.907);
  block(locker,wall,deckRectangle(-0.014,0,0.64,0.936,0.07));
}

function bench(g,m,wall,cloth,sign){
  const seat=fixture(g,sign<0?'Port lounge settee':'Starboard lounge settee',
    sign*1.332,9.303,-taper*sign);
  const plan=deckRectangle(0,0,0.517,1.99,0.11);
  slab(seat,m.charcoal,plan.map(([x,z])=>[x*0.89,z*0.88]),0.13,0.24,0.01);
  slab(seat,m.cool,plan,0.354,0.221,0.018);
  box(seat,m.azul,-sign*0.274,0.371,0,0.012,0.032,1.60);
  for(const z of [-0.612,0,0.612]){
    bolster(seat,cloth,-sign*0.032,0.477,z,0.441,0.545,0.069,0.070);
    box(seat,m.cool,sign*0.193,0.590,z,0.112,0.317,0.546).rotation.z=-sign*0.19;
    box(seat,cloth,sign*0.136,0.607,z,0.056,0.225,0.506).rotation.z=-sign*0.19;
  }
  for(const z of [-0.892,0.892]){
    box(seat,m.cool,-sign*0.175,0.588,z,0.063,0.324,0.067);
    box(seat,m.enamel,-sign*0.063,0.747,z,0.277,0.050,0.089);
  }
  block(seat,wall,deckRectangle(0,0,0.594,2.018,0.05));
}

function loungeTable(g,m,wall){
  const table=fixture(g,'Oblong aft briefing and dining table',-0.496,9.536,0.043);
  const plan=deckRectangle(0,0,0.764,1.557,0.159);
  const base=deckRectangle(0,0,0.417,1.076,0.113);
  slab(table,m.charcoal,base,0.038,0.076,0.012);
  for(const z of [-0.369,0.369]){
    slab(table,m.cool,deckRectangle(0,z,0.202,0.283,0.05),0.339,0.591,0.018);
    box(table,m.enamel,0.113,0.313,z,0.038,0.467,0.160);
    box(table,m.azul,0.136,0.381,z,0.021,0.104,0.057);
  }
  slab(table,m.charcoal,plan,0.663,0.097,0.012);
  slab(table,m.enamel,plan,0.717,0.031);
  slab(table,m.cool,plan.map(([x,z])=>[x*0.94,z*0.943]),0.737,0.024);
  box(table,m.charcoal,0,0.754,0.255,0.335,0.018,0.565);
  for(let i=0;i<4;i++){
    box(table,i===2?m.amber:m.azul,-0.018+i*0.018,0.769,0.103+i*0.104,0.214-i*0.035,0.013,0.038);
  }
  round(table,m.enamel,0.068,0.76,-0.374,0.076,0.068,0.013,18);
  round(table,m.cool,0.068,0.797,-0.374,0.050,0.039,0.065,18);
  block(table,wall,plan,0.022);
}

export function aft(m,wall){
  const cabin=group('Danube aft crew living cabin');
  const cloth=new THREE.MeshStandardMaterial({
    name:'Blue grey flight textile',color:0x505e75,metalness:0.02,roughness:0.94,side:THREE.DoubleSide
  });
  bunk(cabin,m,wall,cloth);
  galley(cabin,m,wall);
  lockers(cabin,m,wall);
  bench(cabin,m,wall,cloth,-1);
  bench(cabin,m,wall,cloth,1);
  loungeTable(cabin,m,wall);
  return cabin;
}
