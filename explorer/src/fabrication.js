import { batch, box, group } from './parts.js';

const halfWidth=8.20, depth=14.20, roof=5.80, doorHalf=2.10, doorHeight=3.30;

export const workshopPath=[
  [0,-2.40],[0,2.50],[-2.70,3.65],[-2.70,10.50],[0,12.40],
  [2.70,10.50],[2.70,5.00],[0,2.50],[0,-2.40]
];

export const workshopViews=[
  {name:'Workshop entrance',point:[-2.8,3.65],target:[1.14,7.5],pitch:0.03},
  {name:'Rear service aisle',point:[0,12.35],target:[4.40,7.10],pitch:0}
];

function block(wall,x,z,width,length){
  const x0=x-width/2,x1=x+width/2,z0=z-length/2,z1=z+length/2;
  wall(x0,z0,x1,z0,.04);
  wall(x1,z0,x1,z1,.04);
  wall(x1,z1,x0,z1,.04);
  wall(x0,z1,x0,z0,.04);
}

function shell(g,m,wall){
  box(g,m.deck,0,-.10,depth/2,2*halfWidth,.20,depth);
  box(g,m.charcoal,0,roof-.10,depth/2,2*halfWidth,.20,depth);
  box(g,m.wall,0,roof/2,depth-.13,2*halfWidth,roof,.26);

  wall(-7.78,.30,-7.78,13.79,.04);
  wall(7.78,.30,7.78,13.79,.04);
  wall(-7.78,13.79,7.78,13.79,.04);
  for(const side of [-1,1]){
    box(g,m.wall,side*(halfWidth-.13),roof/2,depth/2,.26,roof,depth);
    box(g,m.wall,side*(halfWidth+doorHalf)/2,roof/2,.13,halfWidth-doorHalf,roof,.26);
    box(g,m.charcoal,side*(doorHalf+.13),1.65,.16,.26,doorHeight,.32);
    box(g,m.bronze,side*(doorHalf+.28),2.05,.18,.10,2.10,.28);
    wall(side*doorHalf,.13,side*doorHalf,.31,.04);
    wall(side*doorHalf,.31,side*7.78,.31,.04);
    for(const z of [2.20,6.20,10.20,13.30]){
      box(g,m.charcoal,side*7.90,2.85,z,.32,5.70,.30);
      box(g,m.bronze,side*7.80,3.62,z,.24,.20,.60);
    }
    for(const y of [.30,3.62,4.45]){
      box(g,m.charcoal,side*7.84,y,7.15,.22,.17,13.46);
    }
    box(g,m.cream,side*1.82,.004,7.04,.10,.008,13.80);
    for(const z of [2.35,8.8,12.9]){
      box(g,m.ink,side*2.03,.005,z,.26,.010,.075);
    }
  }

  box(g,m.charcoal,0,(roof+doorHeight)/2,.15,2*doorHalf,roof-doorHeight,.30);
  box(g,m.bronze,0,3.43,.18,2*doorHalf+.64,.22,.33);
  box(g,m.glassDark,0,3.83,.24,2.4,.23,.20);
  for(const x of [-.94,-.64,.64,.94]) box(g,m.brass,x,3.83,.348,.10,.12,.016);
  box(g,m.charcoal,0,3.64,13.86,15.84,.19,.24);

  for(const z of [2.20,6.20,10.20,13.30]){
    box(g,m.charcoal,0,5.45,z,15.88,.56,.38);
    box(g,m.metal,0,5.18,z,14.40,.10,.19);
  }
  for(const x of [-2.40,2.40]){
    box(g,m.bronze,x,5.44,7.05,.18,.22,13.40);
  }
  box(g,m.tile,0,.003,7.06,3.50,.006,14.08);
  for(const z of [.28,3.40,6.80,10.20,13.68]) box(g,m.ink,0,.004,z,3.50,.008,.034);
}

function cutter(g,m,wall){
  const x=-5.54,z=6.09;
  block(wall,x,z,3.35,4.82);
  box(g,m.charcoal,x,.18,z,3.16,.36,4.65);
  box(g,m.rust,x,.57,z,3.00,.52,4.49);
  box(g,m.metal,x,.88,z,2.82,.13,4.22);
  for(const offset of [-1.21,1.21]){
    box(g,m.bronze,x+offset,.98,z,.18,.14,4.43);
    box(g,m.charcoal,x+offset,1.86,z+.48,.30,1.78,.34);
  }
  for(const offset of [-1.53,-1.07,-.61,-.15,.31,.77,1.23,1.69]){
    box(g,m.charcoal,x,.947,z+offset,2.42,.035,.065);
  }
  box(g,m.rust,x,2.69,z+.48,2.83,.42,.54);
  box(g,m.metal,x,2.34,z+.48,1.98,.24,.32);
  box(g,m.charcoal,x+.42,2.02,z+.48,.53,.52,.58);
  box(g,m.metal,x+.42,1.65,z+.48,.22,.27,.24);
  box(g,m.brass,x+.42,1.48,z+.48,.10,.10,.11);
  box(g,m.metal,x,.99,z-.59,.86,.09,1.25);
  box(g,m.brass,x-.24,1.11,z-.93,.15,.22,.18);
  box(g,m.brass,x+.24,1.11,z-.93,.15,.22,.18);
  box(g,m.charcoal,x+1.39,1.22,z-1.45,.28,.67,.63);
  box(g,m.glassDark,x+1.544,1.36,z-1.45,.025,.24,.46);
  for(const dz of [-.16,0,.16]) box(g,m.brass,x+1.541,1.13,z-1.45+dz,.022,.07,.08);
}

function bench(g,m,wall,x,z,receiving=false){
  block(wall,x,z,2.34,3.72);
  box(g,m.charcoal,x,.45,z,1.74,.90,3.08);
  box(g,m.bronze,x,.16,z,2.07,.16,3.42);
  box(g,m.metal,x,1.01,z,2.20,.21,3.56);
  box(g,m.rust,x+.82,1.26,z, .18,.31,3.18);
  for(const offset of [-1.21,-.40,.40,1.21]){
    box(g,m.bronze,x-.89,.50,z+offset,.10,.53,.67);
    box(g,m.brass,x-.95,.62,z+offset,.04,.07,.26);
  }
  box(g,m.charcoal,x+.58,1.51,z+1.16,.38,.79,.45);
  box(g,m.glassDark,x+.356,1.64,z+1.16,.09,.30,.38);
  box(g,m.brass,x+.363,1.39,z+1.16,.095,.055,.20);
  if(receiving){
    box(g,m.bronze,x-.34,1.18,z-.59,.82,.12,1.06);
    box(g,m.metal,x-.34,1.27,z-.59,.68,.08,.88);
    box(g,m.trim,x+.29,1.15,z+.26,.30,.06,.50);
  }else{
    box(g,m.ink,x-.17,1.15,z-.51,1.33,.07,1.40);
    for(const [dx,dz,length] of [[-.46,-.70,.83],[-.14,-.58,.64],[.23,-.55,.54]]){
      box(g,m.metal,x+dx,1.24,z+dz,.17,.10,length);
      box(g,m.brass,x+dx,1.31,z+dz+length*.24,.11,.04,.12);
    }
    box(g,m.charcoal,x-.78,1.33,z+.69,.35,.40,.48);
    box(g,m.metal,x-.77,1.57,z+.69,.47,.11,.57);
    box(g,m.brass,x-.71,1.63,z+.69,.06,.04,.53);
  }
}

function storage(g,m,wall,x,z){
  block(wall,x,z,2.73,7.70);
  box(g,m.charcoal,x-.22,1.91,z,2.19,3.82,7.57);
  box(g,m.bronze,x,.20,z,2.59,.27,7.48);
  box(g,m.rust,x+.79,3.69,z,.91,.25,7.39);
  for(const offset of [-3.59,-1.81,0,1.81,3.59]){
    box(g,m.metal,x+.88,1.99,z+offset,.89,3.43,.12);
  }
  for(const offset of [-2.71,-.91,.91,2.71]){
    box(g,m.bronze,x+.96,2.48,z+offset,.46,1.69,1.62);
    box(g,m.charcoal,x+1.21,2.53,z+offset,.06,1.48,1.39);
    box(g,m.cream,x+1.255,2.66,z+offset-.35,.03,.15,.44);
    box(g,m.brass,x+1.265,2.28,z+offset+.53,.05,.50,.11);
    for(const y of [.55,1.09,1.62]){
      box(g,m.metal,x+1.01,y,z+offset,.58,.45,1.62);
      box(g,m.charcoal,x+1.31,y+.07,z+offset,.034,.09,.64);
      box(g,m.cream,x+1.31,y+.07,z+offset-.59,.03,.10,.17);
    }
  }
}

function shelves(g,m,wall,x,z,stocked){
  block(wall,x,z,2.71,2.63);
  box(g,m.charcoal,x+.90,1.79,z,.27,3.58,2.50);
  for(const dx of [-1.08,1.08])for(const dz of [-1.13,1.13]){
    box(g,m.bronze,x+dx,1.84,z+dz,.20,3.68,.18);
  }
  for(const y of [.35,1.47,2.59,3.65]){
    box(g,m.metal,x,y,z,2.52,.13,2.47);
    box(g,m.rust,x-1.26,y+.02,z,.10,.15,2.37);
  }
  for(const y of [.70,1.82,2.94]){
    for(const dz of [-.62,.59]){
      const width=stocked?1.57:1.78;
      box(g,m.bronze,x+.12,y,z+dz,width,.56,.95);
      box(g,m.charcoal,x+.12-width/2-.017,y+.12,z+dz,.034,.10,.43);
      box(g,m.cream,x+.12-width/2-.016,y-.09,z+dz,.032,.13,.30);
    }
  }
}

// The manual places engineering stores and fabrication in the core. The fitted rooms are original layouts.
export function fabrication(m,wall,kind){
  if(kind!=='fabrication'&&kind!=='spares') throw new RangeError('Unknown workshop kind '+kind);
  const g=group(kind==='fabrication'?'Engineering fabrication':'Engineering stores');
  shell(g,m,wall);
  if(kind==='fabrication'){
    cutter(g,m,wall);
    bench(g,m,wall,5.44,6.12);
    shelves(g,m,wall,5.44,10.48,false);
    box(g,m.ink,-5.55,.004,3.48,3.56,.008,.11);
    for(const x of [-7.12,-6.54,-5.96,-5.38,-4.80,-4.22]){
      box(g,m.brass,x,.006,3.48,.27,.012,.10);
    }
  }else{
    storage(g,m,wall,-5.52,7.33);
    shelves(g,m,wall,5.45,9.97,true);
    bench(g,m,wall,5.43,5.71,true);
    for(const z of [3.24,3.42]) box(g,m.cream,5.43,.005,z,2.48,.01,.065);
  }
  return batch(g);
}
