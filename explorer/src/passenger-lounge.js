import {DoubleSide,MeshStandardMaterial} from 'three';
import {batch,box,group,slab} from './parts.js';
import {locate} from './ring-layout.js';
import {face,placard,stripe} from './promenade-parts.js';

const half=5.8,depth=14.2,roof=3.30,entry=1.28;
const fabric=new MeshStandardMaterial({
  name:'Passenger lounge green upholstery',color:0x325956,roughness:.86,metalness:.065,side:DoubleSide,
});
const runner=new MeshStandardMaterial({
  name:'Passenger lounge woven floor',color:0x40383b,roughness:.92,metalness:.03,side:DoubleSide,
});

function node(g,name,x,z,angle=0){
  const part=group(name);
  g.add(part);
  part.position.set(x,0,z);
  part.rotation.y=angle;
  return part;
}

function bevel(w,d,c=.115){
  const x=w/2,z=d/2;
  return [[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c]];
}

function footprint(walls,part,w,d,r=.032){
  const pose={x:part.position.x,z:part.position.z,angle:part.rotation.y};
  const points=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(p=>locate(pose,...p));
  points.forEach((p,i)=>walls.push([...p,...points[(i+1)%points.length],r]));
}

function shell(g,m,walls){
  box(g,m.deck,0,-.007,depth/2,2*half,.014,depth);
  box(g,m.charcoal,0,roof-.07,depth/2,2*half,.14,depth);
  box(g,m.wall,0,1.582,14.115,2*half,3.164,.17);
  walls.push([-5.655,14.04,5.655,14.04,.12]);
  box(g,m.wall,0,2.975,.196,2*entry,.65,.388);
  box(g,m.bronze,0,2.67,.414,2.67,.103,.133);
  box(g,m.amber,0,2.621,.470,2.09,.021,.033);
  for(const s of [-1,1]){
    box(g,m.wall,s*(half-.075),1.582,depth/2,.15,3.164,depth);
    box(g,m.charcoal,s*5.661,.154,7.126,.106,.308,13.901);
    box(g,m.bronze,s*5.621,.31,7.126,.059,.067,13.901);
    box(g,m.wall,s*(half+entry)/2,1.582,.182,half-entry,3.164,.264);
    box(g,m.bronze,s*(entry+.118),1.314,.264,.228,2.628,.525);
    box(g,m.metal,s*(entry+.138),1.207,.510,.197,2.253,.033);
    box(g,m.amber,s*(entry+.143),1.289,.532,.050,1.681,.026);
    walls.push([s*5.53,.031,s*5.53,14.041,.213]);
    walls.push([s*(entry+.09),.208,s*5.53,.208,.106]);

    for(const [i,z] of [2.05,5.36,8.72,12.05].entries()){
      const panel=node(g,'Faceted passenger wall panels',s*5.575,z,-s*Math.PI/2);
      face(panel,m.charcoal,[[-1.47,.373],[1.46,.373],[1.46,2.48],[1.11,2.92],[-1.18,2.92],[-1.47,2.58]],0,.063);
      face(panel,i%2?m.wall:m.rust,[[-1.35,.47],[1.30,.47],[.99,2.76],[-1.09,2.76],[-1.35,2.49]],.070,.034);
      face(panel,m.bronze,[[-1.35,.47],[-.70,.47],[.40,2.76],[-.14,2.76],[-1.35,1.09]],.111,.023);
      stripe(panel,m.metal,-.56,.54,.44,2.65,.139,.029);
      box(panel,m.charcoal,.07,2.788,.099,1.653,.191,.088);
      box(panel,m.luminous,.07,2.756,.149,1.36,.044,.032);
    }
  }

  for(const z of [1.12,4.75,8.40,12.04]){
    box(g,m.charcoal,0,3.10,z,10.972,.180,.43);
    box(g,m.bronze,0,3.002,z,10.20,.080,.314);
    for(const s of [-1,1]){
      box(g,m.wall,s*4.84,2.944,z,.82,.192,.346).rotation.z=s*.355;
      box(g,m.luminous,s*2.54,2.959,z,3.68,.024,.124);
    }
  }
  slab(g,runner,bevel(3.41,11.21,.25).map(([x,z])=>[x,z+6.061]),.003,.006);
  for(const s of [-1,1]){
    box(g,m.cream,s*1.53,.007,6.061,.045,.008,10.45);
    for(const z of [2.32,5.91,9.50])box(g,m.bronze,s*1.53,.009,z,.14,.008,.512);
  }
}

function display(g,m,x,y,z,records){
  box(g,m.charcoal,x,y,z,1.31,.65,.145);
  box(g,m.bronze,x,y,z+.074,1.28,.59,.043);
  box(g,m.glassDark,x,y,z+.102,1.124,.476,.026);
  for(let i=0;i<records;i++){
    const row=y+.149-.288*i/(records-1);
    box(g,i===records-2?m.amber:m.teal,x-.414,row,z+.121,.095,.024,.012);
    box(g,m.trim,x-.028,row,z+.121,.438-(i%3)*.076,.020,.012);
    box(g,m.bronze,x+.409,row,z+.121,.128,.018,.013);
  }
}

function welcome(g,m,walls){
  const desk=node(g,'Passenger reception desk',-3.83,3.88,Math.PI*.57);
  const outline=bevel(3.14,1.54,.295);
  slab(desk,m.charcoal,bevel(2.91,1.326,.238),.149,.298);
  slab(desk,m.bronze,bevel(3.04,1.436,.258),.608,.708);
  slab(desk,m.metal,outline,1.034,.148);
  slab(desk,m.charcoal,bevel(2.99,1.395,.248),1.125,.043);
  slab(desk,m.wall,bevel(2.86,1.326,.194),1.161,.038);
  box(desk,m.charcoal,0,.704,.729,2.28,.394,.087);
  box(desk,m.amber,0,.884,.778,2.081,.026,.014);
  placard(desk,m,'WELCOME',1.76,.709,.786,m.teal);
  display(desk,m,-.54,1.434,-.283,4);
  box(desk,m.bronze,-.54,1.223,-.285,.454,.111,.341);
  for(const x of [.55,.74,.93])box(desk,m.trim,x,1.217,-.20,.143,.039,.261);
  footprint(walls,desk,3.22,1.815);
}

function bags(g,m,walls){
  const check=node(g,'Recessed bag check',4.39,6.26,-Math.PI/2);
  box(check,m.charcoal,0,.25,-.155,3.49,.50,1.461);
  box(check,m.rust,0,1.338,-.49,3.34,2.676,.714);
  for(const s of [-1,1]){
    box(check,m.bronze,s*1.527,1.364,-.025,.275,2.727,1.058);
    box(check,m.wall,s*1.427,1.402,.534,.125,2.14,.079);
  }
  for(const y of [.713,1.55,2.365]){
    box(check,m.bronze,0,y,-.001,2.86,.129,1.03);
    box(check,m.metal,0,y+.064,.501,2.80,.050,.052);
  }
  for(const [i,x] of [-.98,-.17,.72].entries()){
    const width=.48+i*.059;
    slab(check,i%2?m.metal:m.charcoal,bevel(width,.598,.069).map(([u,z])=>[u+x,z-.029]),1.044,.533);
    box(check,m.bronze,x,1.334,-.038,width*.484,.111,.258);
    box(check,m.ink,x,1.337,.025,width*.366,.072,.140);
    box(check,m.trim,x,1.062,.278,width*.529,.088,.020);
  }
  box(check,m.charcoal,0,2.592,.383,3.27,.442,.391);
  placard(check,m,'BAG CHECK',2.74,2.600,.578,m.teal);
  footprint(walls,check,3.52,1.85);
}

function bench(g,m,walls,x,z,angle,w,count){
  const seat=node(g,'Built-in lounge seating',x,z,angle);
  slab(seat,m.charcoal,bevel(w-.06,1.155,.126),.156,.312);
  slab(seat,m.bronze,bevel(w,1.271,.139),.370,.153);
  box(seat,m.rust,0,.851,-.402,w-.157,.812,.224);
  box(seat,m.metal,0,1.244,-.417,w-.201,.083,.218);
  const pitch=(w-.234)/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*pitch;
    const shape=bevel(pitch-.065,1.04,.091).map(([a,b])=>[a+x,b+.029]);
    slab(seat,fabric,shape,.522,.154,.019);
    box(seat,fabric,x,.897,-.305,pitch-.072,.622,.269).rotation.x=-.117;
    if(i===0)continue;
    box(seat,m.bronze,x-pitch*.50,.722,.306,.070,.356,.423);
    box(seat,m.wall,x-pitch*.50,.891,.329,.103,.075,.464);
  }
  for(const s of [-1,1]){
    box(seat,m.bronze,s*(w/2-.119),.641,.102,.184,.408,.783);
    box(seat,m.wall,s*(w/2-.117),.858,.113,.216,.071,.808);
  }
  footprint(walls,seat,w+.04,1.29);
}

function recess(g,m,walls){
  for(const s of [-1,1]){
    bench(g,m,walls,s*4.772,10.86,-s*Math.PI/2,4.72,4);
    const table=node(g,'Recess side shelf',s*3.94,12.80);
    slab(table,m.charcoal,bevel(.831,1.12,.091),.292,.584);
    slab(table,m.wall,bevel(.932,1.23,.109),.632,.119);
    footprint(walls,table,.955,1.25);
  }
  bench(g,m,walls,0,13.005,Math.PI,5.48,5);
  const map=node(g,'Concourse directory',0,13.951,Math.PI);
  face(map,m.charcoal,[[-2.94,1.462],[2.94,1.462],[2.94,2.513],[2.44,2.93],[-2.44,2.93],[-2.94,2.513]],0,.090);
  face(map,m.bronze,[[-2.787,1.535],[2.787,1.535],[2.787,2.474],[2.372,2.836],[-2.372,2.836],[-2.787,2.474]],.094,.026);
  face(map,m.glassDark,[[-2.578,1.638],[2.578,1.638],[2.578,2.440],[2.273,2.709],[-2.273,2.709],[-2.578,2.440]],.123,.020);
  for(const s of [-1,1]){
    const line=[[s*.169,2.148],[s*.675,2.148],[s*1.112,2.402],[s*1.883,2.402],[s*2.205,2.084]];
    for(let i=1;i<line.length;i++)stripe(map,m.teal,...line[i-1],...line[i],.153,.028);
    for(const [x,y] of line)box(map,m.amber,x,y,.170,.078,.072,.018);
  }
  face(map,m.trim,[[0,1.989],[.159,2.15],[0,2.306],[-.159,2.15]],.152,.016);
  placard(map,m,'CONCOURSE',2.17,1.818,.147,m.teal);
}

export const loungeViews=[
  {name:'Welcome desk',point:[-1.43,3.77],target:[-3.81,3.72],pitch:-.119},
  {name:'Bag check',point:[2.05,6.15],target:[4.12,6.27],pitch:-.082},
  {name:'Waiting benches',point:[1.06,9.86],target:[-2.03,12.98],pitch:-.106},
];
export const loungePath=[
  [0,-2.40],[0,.68],[0,2.64],loungeViews[0].point,[0,4.96],
  loungeViews[1].point,[1.78,8.01],loungeViews[2].point,[0,11.52],[-1.84,9.80],
  [-1.79,7.54],[0,5.61],[0,2.75],[0,1.32],[0,-2.40],
];

export function passengerLounge(m){
  const g=group('Upper Promenade passenger lounge'),walls=[];
  shell(g,m,walls);
  welcome(g,m,walls);
  bags(g,m,walls);
  recess(g,m,walls);
  return {mesh:batch(g),walls,path:loungePath,views:loungeViews};
}
