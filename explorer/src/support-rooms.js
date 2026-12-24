import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {letters} from './fronts.js';
import {locate} from './ring-layout.js';

export const supportNames=[
  'Physical therapy suite','Microgravity research room','Dental office',
  'Immunology lab','Stereotaxonomy lab','EM cytology lab'
];

const blue=new T.MeshStandardMaterial({name:'Medical upholstery',color:0x416a75,roughness:.91});
const enamel=new T.MeshStandardMaterial({name:'Medical enamel',color:0xa3b4b5,metalness:.28,roughness:.64});
const glazing=new T.MeshStandardMaterial({name:'Observation glass',color:0x789aa5,
  metalness:.14,roughness:.27,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide});

const half=4.75,depth=9.25,clear=3.18,entry=1.32,entryHeight=2.56;
const sleeve=.055;

function fit(g,name,x,z,angle=0){
  const piece=group(name);
  piece.position.set(x,0,z);
  piece.rotation.y=angle;
  g.add(piece);
  return piece;
}

function barrier(walls,pose,width,length,r=.02){
  const x=width/2,z=length/2,outline=[[-x,-z],[x,-z],[x,z],[-x,z]];
  for(let i=0;i<outline.length;i++){
    walls.push([...locate(pose,...outline[i]),...locate(pose,...outline[(i+1)%outline.length]),r]);
  }
}

function shell(g,m,walls,title){
  box(g,m.deck,0,-.072,depth/2,2*half,.144,depth);
  box(g,m.charcoal,0,clear+.081,depth/2,2*half,.162,depth);
  box(g,m.deck,0,-.072,-sleeve/2,2*entry,.144,sleeve);
  box(g,m.charcoal,0,clear+.081,-sleeve/2,2*entry,.162,sleeve);
  for(const side of [-1,1]){
    const x=side*(half-.11);
    box(g,m.wall,x,clear/2,depth/2,.22,clear,depth);
    walls.push([x,.12,x,depth-.12,.11]);
    for(const [y,h,material] of [[.13,.26,m.charcoal],[.33,.075,m.bronze],[2.95,.18,m.metal]]){
      box(g,material,side*4.502,y,4.72,.065,h,8.89);
    }
    for(const z of [1.52,3.13,4.74,6.35,7.96]){
      box(g,m.bronze,side*4.509,1.63,z,.073,2.32,.092);
      box(g,m.metal,side*4.532,2.832,z,.091,.28,.14);
      walls.push([side*4.532,z-.07,side*4.532,z+.07,.075]);
    }
    const wing=side*(entry+half)/2;
    box(g,m.wall,wing,clear/2,.117,half-entry,clear,.234);
    box(g,m.bronze,side*(entry+.087),1.279,.128,.174,entryHeight,.256);
    box(g,m.trim,side*(entry+.044),1.20,.021,.046,1.96,.025);
    box(g,m.teal,side*(entry+.091),1.43,.014,.041,.143,.018);
    walls.push([side*(entry+.124),.124,side*(half-.124),.124,.124]);
    for(const z of [1.76,4.69,7.76]){
      box(g,m.charcoal,side*2.41,3.116,z,1.86,.128,.59);
      box(g,m.metal,side*2.41,3.048,z,1.70,.022,.49);
      box(g,m.luminous,side*2.41,3.032,z,1.48,.028,.36);
    }
  }
  box(g,m.wall,0,clear/2,depth-.11,2*half,clear,.22);
  box(g,m.charcoal,0,.129,depth-.245,9.02,.258,.050);
  box(g,m.bronze,0,2.96,depth-.244,9.02,.157,.062);
  walls.push([-4.64,depth-.11,4.64,depth-.11,.13]);
  box(g,m.wall,0,(clear+entryHeight)/2,.117,2*entry,clear-entryHeight,.234);
  box(g,m.bronze,0,2.625,.081,3.04,.13,.132);
  box(g,m.charcoal,0,2.935,.060,3.02,.35,.080);
  box(g,m.glassDark,0,2.935,.034,2.91,.24,.029);
  const sign=fit(g,'Room name',0,.018,Math.PI);
  letters(sign,title.toUpperCase(),m.trim,2.65,2.935,.142,0);
}

function casework({g,m,walls},name,x,z,width,length,angle=0,height=.94){
  const piece=fit(g,name,x,z,angle);
  box(piece,m.charcoal,0,height*.09,0,width-.10,height*.18,length-.06);
  box(piece,m.bronze,0,height*.52,.022,width-.055,height*.78,length-.051);
  box(piece,enamel,0,height-.028,0,width,.056,length);
  const bays=Math.max(1,Math.round(width/.65));
  const span=width/bays;
  for(let i=0;i<bays;i++){
    const u=-width/2+span*(i+.5);
    box(piece,m.wall,u,height*.51,-length/2+.015,span-.071,height*.66,.033);
    box(piece,m.metal,u,height*.736,-length/2-.006,span*.51,.024,.020);
  }
  barrier(walls,{x,z,angle},width,length,.026);
  return piece;
}

function screen(g,m,x,y,z,width,height,angle=0){
  const face=fit(g,'Passive display',x,z,angle);
  box(face,m.charcoal,0,y,0,width+.082,height+.078,.11);
  box(face,m.metal,0,y,-.060,width+.038,height+.035,.028);
  box(face,m.glassDark,0,y,-.079,width,height,.028);
  for(const n of [-.21,.05,.30]){
    box(face,m.metal,-width*.086,y+height*n,-.096,width*.66,.012,.009);
  }
  for(let i=0;i<6;i++){
    const h=height*[.16,.29,.22,.42,.31,.52][i];
    box(face,m.teal,width*(-.35+i*.109),y+height*.33-h/2,-.099,width*.037,h,.009);
  }
  box(face,m.amber,width*.365,y-height*.25,-.097,width*.09,.025,.011);
}

function chair({g,m,walls},x,z,angle){
  const piece=fit(g,'Reclined dental seat',x,z,angle);
  box(piece,m.charcoal,0,.093,.042,.86,.186,1.13);
  box(piece,m.metal,0,.31,.042,.54,.29,.59);
  box(piece,enamel,0,.510,-.055,.92,.158,1.42).rotation.x=.12;
  box(piece,blue,0,.621,-.350,.80,.09,.88).rotation.x=.12;
  box(piece,blue,0,.782,.581,.806,.146,1.17).rotation.x=-.45;
  box(piece,blue,0,1.073,1.166,.47,.17,.278).rotation.x=-.45;
  for(const side of [-1,1]){
    box(piece,m.bronze,side*.43,.663,.03,.086,.19,.72);
    box(piece,blue,side*.449,.766,.03,.127,.052,.67);
  }
  barrier(walls,{x,z:z+.218,angle},1.06,2.24);
}

function partition({g,m,walls},x,z,width,length,height=3.17){
  box(g,m.wall,x,height/2,z,width,height,length);
  box(g,m.charcoal,x,.11,z,width+.026,.22,length+.026);
  box(g,m.bronze,x,height-.088,z,width+.04,.176,length+.04);
  barrier(walls,{x,z,angle:0},width+.04,length+.04);
}

function therapy(room){
  const {g,m,walls}=room;
  for(const x of [-3.67,-1.83]){
    box(g,m.bronze,x,1.02,6.32,.071,.071,3.41);
    for(const z of [4.75,6.32,7.89]){
      box(g,m.metal,x,.51,z,.074,1.02,.074);
      box(g,m.charcoal,x,.034,z,.175,.068,.159);
    }
    walls.push([x,4.615,x,8.025,.086]);
  }
  box(g,blue,-2.75,.009,6.31,1.60,.018,3.46);
  for(const z of [4.87,5.39,5.91,6.43,6.95,7.47]){
    box(g,m.trim,-2.75,.021,z,.33,.006,.023);
  }
  const seat=casework(room,'Recovery bench',3.48,6.36,2.78,.87,Math.PI/2,.43);
  box(seat,blue,0,.488,0,2.70,.115,.79);
  box(seat,blue,0,.81,.30,2.70,.63,.15);
  casework(room,'Intake desk',3.13,2.39,2.08,.78);
  screen(g,m,3.13,1.38,2.64,1.42,.49);
  screen(g,m,-2.75,1.67,8.97,2.16,.64);
  return {
    way:[[0,2.61],[-2.75,3.76],[-2.75,7.62]],
    views:[['Gait lane',[-2.75,3.76],[-2.75,7.62],-.062],['Recovery seating',[0,6.55],[3.48,6.36],-.14]]
  };
}

function microgravity(room){
  const {g,m,walls}=room,windowZ=4.45;
  box(g,m.wall,0,.401,windowZ,9.06,.802,.27);
  box(g,m.bronze,0,.843,windowZ,9.06,.085,.32);
  box(g,m.charcoal,0,2.836,windowZ,9.06,.688,.28);
  for(const x of [-4.42,-2.22,0,2.22,4.42]){
    box(g,m.metal,x,1.785,windowZ,.212,1.822,.31);
  }
  for(const x of [-3.319,-1.11,1.11,3.319]){
    box(g,glazing,x,1.798,windowZ,2.04,1.824,.053);
  }
  walls.push([-4.61,windowZ,4.61,windowZ,.165]);
  const pedestal=fit(g,'Sealed microgravity chamber',0,6.96);
  put(pedestal,new T.CylinderGeometry(1.60,1.73,.33,12),m.charcoal,0,.165,0);
  put(pedestal,new T.CylinderGeometry(1.33,1.49,.31,12),enamel,0,.46,0);
  for(const z of [-1.04,1.04]){
    put(pedestal,new T.TorusGeometry(1.18,.074,7,12),m.bronze,0,1.46,z);
    put(pedestal,new T.TorusGeometry(1.02,.024,5,12),m.metal,0,1.46,z-.05);
  }
  for(const x of [-1.16,1.16]){
    box(pedestal,m.metal,x,1.453,0,.092,.093,2.1);
    box(pedestal,m.bronze,x*.92,.602,0,.261,.77,2.29);
  }
  barrier(walls,{x:0,z:6.96,angle:0},3.46,3.46);
  casework(room,'Observer console',2.98,3.28,2.22,.76);
  screen(g,m,2.98,1.32,3.47,1.77,.48);
  casework(room,'Observer bench',-3.61,2.67,1.63,.58,-Math.PI/2,.46);
  return {
    way:[[0,2.18],[-.94,3.80],[.96,3.80]],
    views:[['Sealed observation gallery',[-.94,3.8],[0,6.96],.024],['Observer console',[2.92,2.06],[2.98,3.28],-.11]]
  };
}

function dental(room){
  const {g,m,walls}=room;
  partition(room,0,6.98,.23,3.73,2.48);
  casework(room,'Intake counter',3.18,2.01,1.78,.77,0,1.035);
  screen(g,m,3.18,1.43,2.19,1.10,.39);
  for(const s of [-1,1]){
    chair(room,2.66*s,6.76,0);
    casework(room,'Chair-side cabinet',3.89*s,6.82,2.12,.59,s*Math.PI/2,.84);
    screen(g,m,2.66*s,1.74,8.94,1.59,.56);
    box(g,m.metal,2.66*s,2.98,6.95,1.95,.40,.21);
    box(g,m.luminous,2.66*s,2.772,6.95,1.65,.025,.16);
    walls.push([s*4.44,5.37,s*4.44,8.29,.075]);
  }
  return {
    way:[[0,2.72],[-2.66,4.78],[0,3.26],[2.66,4.78]],
    views:[['Port treatment bay',[-2.66,4.78],[-2.66,6.76],-.16],['Starboard treatment bay',[2.66,4.78],[2.66,6.76],-.16]]
  };
}

function immunology(room){
  const {g,m}=room;
  for(const side of [-1,1]){
    partition(room,3.46*side,3.32,2.15,.22,2.64);
    casework(room,'Perimeter worktop',3.91*side,6.48,4.04,1.01,side*Math.PI/2);
    for(const z of [5.18,7.21])screen(g,m,4.397*side,1.69,z,1.63,.52,side*Math.PI/2);
  }
  casework(room,'Central work island',0,6.34,2.12,2.26);
  box(g,enamel,0,1.024,6.34,1.92,.168,.20);
  casework(room,'Rear cabinets',0,8.70,6.10,.67);
  return {
    way:[[0,3.48],[-1.94,4.45],[-1.94,7.93],[1.94,7.93],[1.94,4.45]],
    views:[['Island and perimeter bays',[0,3.48],[0,6.34],-.09],['Rear work aisle',[1.94,7.93],[-2.45,6.50],-.06]]
  };
}

function stereotaxonomy(room){
  const {g,m}=room;
  partition(room,2.99,7.07,2.99,.22,2.23);
  screen(g,m,3.1,1.53,6.916,2.28,.79);
  const desk=casework(room,'Angled reference desk',1.92,4.81,2.76,1.48,-.33);
  screen(desk,m,-.53,1.42,.32,1.45,.62);
  casework(room,'Wall-side archive',-3.87,6.84,3.44,.98,-Math.PI/2,2.07);
  const board=fit(g,'Reference wall',-1.82,8.96);
  room.walls.push([-3.56,8.85,-.08,8.85,.16]);
  box(board,m.charcoal,0,1.80,0,3.48,1.45,.28);
  for(const x of [-.97,0,.97])screen(board,m,x,1.80,-.15,.79,.91);
  return {
    way:[[0,2.86],[-1.95,4.31],[-1.95,7.64],[.45,7.64]],
    views:[['Reference desk',[-1.95,4.31],[1.92,4.81],-.12],['Reference wall',[-1.95,7.64],[-1.82,8.96],.035]]
  };
}

function cytology(room){
  const {g,m}=room;
  partition(room,-1.79,4.22,5.58,.37);
  partition(room,1.81,6.17,5.53,.34);
  casework(room,'Entry records desk',-2.70,2.17,2.08,.80);
  screen(g,m,-2.70,1.44,2.38,1.43,.49);
  casework(room,'Viewing alcove cabinetry',-2.31,8.62,4.07,.84,0,1.02);
  screen(g,m,-2.31,1.76,8.84,2.92,.77);
  casework(room,'Recessed enclosure',3.61,8.34,1.23,1.41,0,2.57);
  box(g,m.glassDark,3.61,1.70,7.615,.91,1.10,.038);
  for(const y of [1.31,1.53,1.76,1.99]){
    box(g,enamel,3.61,y,7.591,.68,.080,.033);
  }
  return {
    way:[[0,2.80],[2.26,3.29],[2.26,5.18],[-2.43,5.18],[-2.43,7.52],[.82,7.63]],
    views:[['Viewing alcove',[-2.43,7.52],[-2.31,8.62],.07],['Recessed enclosure',[.82,7.63],[3.61,8.34],.04]]
  };
}

const arrangements=[therapy,microgravity,dental,immunology,stereotaxonomy,cytology];
export function supportRoom(m,index){
  const title=supportNames[index],g=group(title),walls=[];
  shell(g,m,walls,title);
  const {way,views}=arrangements[index]({g,m,walls});
  const inbound=[[0,-2.4],[0,.85],...way];
  const path=[...inbound,...inbound.slice(0,-1).reverse()];
  return {mesh:batch(g),walls,path,
    views:views.map(([name,point,target,pitch])=>({name:title+' / '+name,point,target,pitch}))};
}
