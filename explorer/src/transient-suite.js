import {suitePath} from './midcore-paths.js';
import {batch,box,group,slab} from './parts.js';
import {locate,relative} from './ring-layout.js';

const half=3.10,depth=8.98,ceiling=3.10;
const jamb=.96,cut=1.28,head=2.54,leafZ=.185;
const closed=.49,open=1.46;

function rail(g,m,a,b,y,h,t){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const part=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,t);
  part.rotation.y=-Math.atan2(dz,dx);
}

function outline(x,z,w,d,c){
  const a=x-w/2,b=x+w/2,u=z-d/2,v=z+d/2;
  return [[a+c,u],[b-c,u],[b,u+c],[b,v-c],[b-c,v],[a+c,v],[a,v-c],[a,u+c]];
}

function footprint(walls,x,z,w,d){
  const a=x-w/2,b=x+w/2,u=z-d/2,v=z+d/2;
  walls.push([a,u,b,u,.017],[b,u,b,v,.017],[b,v,a,v,.017],[a,v,a,u,.017]);
}

function entrance(g,m,walls){
  const pocket=2.04;
  for(const side of [-1,1]){
    const at=(a,b)=>side*(a+b)/2;
    box(g,m.bronze,at(jamb,cut),head/2,.052,cut-jamb,head,.104);
    box(g,m.wall,at(cut,pocket),head/2,.085,pocket-cut,head,.050);
    box(g,m.wall,at(cut,pocket),(head+ceiling)/2,.211,pocket-cut,ceiling-head,.302);
    box(g,m.wall,at(jamb,pocket),head/2,.314,pocket-jamb,head,.096);
    box(g,m.wall,at(pocket,half),ceiling/2,.211,half-pocket,ceiling,.302);
    box(g,m.bronze,side*1.127,1.18,.007,.17,2.36,.057);
    box(g,m.charcoal,side*1.127,1.375,-.027,.116,.39,.028);
    box(g,m.amber,side*1.127,1.405,-.039,.047,.112,.010);
    box(g,m.bronze,side*1.026,2.681,.006,.40,.086,.064).rotation.z=-side*.64;
    box(g,m.bronze,side*2.17,1.29,.378,.19,2.58,.167);
    walls.push([side*jamb,.183,side*half,.183,.185]);
    walls.push([side*2.17,.385,side*half,.385,.091]);
  }
  box(g,m.wall,0,(head+3.30)/2,.181,cut*2,3.30-head,.362);
  box(g,m.bronze,0,head+.076,.007,2*jamb,.092,.072);
  box(g,m.metal,0,2.927,-.013,1.47,.361,.028);
  box(g,m.charcoal,0,2.927,-.030,1.395,.304,.010);
}

function shell(g,m,walls){
  const front=.362,back=depth-.16,sill=-.045;
  const length=back-front,z=(back+front)/2;
  box(g,m.deck,0,-.073,(depth+sill)/2,half*2,.146,depth-sill);
  box(g,m.charcoal,0,ceiling+.074,(depth+sill)/2,half*2,.148,depth-sill);
  box(g,m.wall,0,ceiling/2,depth-.08,half*2,ceiling,.16);
  walls.push([-half,depth-.08,half,depth-.08,.111]);
  for(const side of [-1,1]){
    box(g,m.wall,side*(half-.079),ceiling/2,z,.158,ceiling,length);
    box(g,m.charcoal,side*(half-.167),.16,z,.054,.32,length);
    box(g,m.charcoal,side*2.58,2.911,z,.89,.077,length).rotation.z=-side*.47;
    box(g,m.bronze,side*2.19,3.037,z,.101,.098,length);
    for(const bay of [1.13,3.25,6.28,8.52]){
      box(g,m.charcoal,side*2.905,1.26,bay,.135,2.52,.191);
      box(g,m.bronze,side*2.782,2.58,bay,.192,.56,.192).rotation.z=side*.45;
      box(g,m.amber,side*2.831,2.356,bay,.035,.112,.042);
    }
    walls.push([side*2.947,front,side*2.947,back,.132]);
  }
  for(const z0 of [1.14,3.47,6.44]){
    box(g,m.charcoal,0,3.036,z0,4.41,.128,.176);
    box(g,m.bronze,0,2.957,z0,3.92,.054,.219);
  }
  entrance(g,m,walls);
}

function partition(g,m,walls,a,b){
  rail(g,m.wall,a,b,ceiling/2,ceiling,.145);
  rail(g,m.charcoal,a,b,.11,.22,.176);
  walls.push([...a,...b,.093]);
}

function portal(g,m,walls,z,start,end,left,right){
  for(const [a,b] of [[start,left],[right,end]])partition(g,m,walls,[a,z],[b,z]);
  const middle=(left+right)/2,width=right-left;
  box(g,m.wall,middle,2.83,z,width,.54,.145);
  box(g,m.charcoal,middle,2.593,z,width,.104,.181);
  for(const [side,x] of [[-1,left],[1,right]]){
    box(g,m.bronze,x,1.12,z,.112,2.24,.185);
    box(g,m.bronze,x-side*.10,2.389,z,.143,.438,.187).rotation.z=side*.62;
    box(g,m.amber,x+side*.006,1.889,z-.101,.044,.23,.024);
  }
}

function lounge(g,m,walls){
  const x=-2.24,z=2.21;
  footprint(walls,x,z,.88,1.77);
  slab(g,m.charcoal,outline(x,z,.88,1.77,.14),.153,.306);
  slab(g,m.bronze,outline(x,z,.86,1.72,.14),.353,.098);
  for(const dz of [-.402,.402]){
    slab(g,m.rust,outline(x+.035,z+dz,.71,.760,.10),.447,.152);
    box(g,m.rust,x-.285,.656,z+dz,.194,.392,.762);
  }
  for(const dz of [-.790,.790])box(g,m.bronze,x,.522,z+dz,.776,.247,.12);
  const tx=-1.13,tz=2.18;
  footprint(walls,tx,tz,.66,.84);
  box(g,m.charcoal,tx,.19,tz,.39,.38,.47);
  slab(g,m.bronze,outline(tx,tz,.66,.84,.145),.405,.101);
  box(g,m.glassDark,tx,.472,tz,.22,.028,.34);
  box(g,m.amber,tx-.020,.488,tz-.08,.128,.008,.022);
  slab(g,m.tile,outline(0,1.935,1.34,2.71,.18),.003,.006);
}

function replicator(g,m,walls){
  const x=2.45,z=1.96;
  footprint(walls,x,z,.91,1.55);
  box(g,m.charcoal,x+.114,1.29,z,.632,2.58,1.55);
  box(g,m.bronze,x+.02,.421,z,.776,.842,1.43);
  box(g,m.bronze,x+.02,2.225,z,.776,.65,1.43);
  for(const dz of [-.585,.585]){
    box(g,m.bronze,x+.02,1.385,z+dz,.776,1.10,.249);
    box(g,m.trim,x-.382,1.861,z+dz*.96,.032,.28,.087).rotation.x=dz*.7;
  }
  box(g,m.glassDark,x+.128,1.369,z,.088,.843,.885);
  box(g,m.trim,x-.134,.940,z,.572,.062,1.050);
  box(g,m.amber,x-.235,1.851,z,.043,.031,.814);
  box(g,m.charcoal,x-.378,2.165,z,.037,.196,.791);
  for(const dz of [-.251,-.080,.10,.262]){
    box(g,m.amber,x-.399,2.188,z+dz,.011,.032,.084);
  }
}

function bedroom(g,m,walls){
  const x=1.925,z=5.11,w=1.43,d=2.26;
  footprint(walls,x,z,w,d);
  slab(g,m.charcoal,outline(x,z,w,d,.145),.174,.348);
  slab(g,m.bronze,outline(x,z,w,d,.116),.363,.098);
  box(g,m.trim,x,.475,z,w-.107,.142,d-.102);
  slab(g,m.tile,outline(x,z-.270,w-.134,1.48,.107),.569,.067);
  box(g,m.trim,x,.599,z+.696,.864,.104,.361);
  box(g,m.rust,x,.507,z+1.046,w,.991,.163);
  box(g,m.amber,x,.809,z+.947,.83,.028,.029);
  const cx=-2.40,cz=4.84;
  footprint(walls,cx,cz,.91,1.41);
  box(g,m.charcoal,cx,1.31,cz,.83,2.62,1.40);
  for(const dz of [-.31,.31]){
    box(g,m.bronze,cx+.422,1.39,cz+dz,.035,1.97,.587);
    box(g,m.metal,cx+.447,1.32,cz+dz*.44,.026,.29,.036);
  }
  footprint(walls,2.26,8.136,.98,.76);
  box(g,m.charcoal,2.26,.36,8.136,.98,.72,.76);
  box(g,m.rust,2.26,.746,8.136,.91,.13,.69);
  box(g,m.bronze,2.26,.492,7.744,.528,.104,.026);
}

function sanitary(g,m,walls){
  const vx=-2.43,vz=7.00;
  footprint(walls,vx,vz,.88,.67);
  box(g,m.bronze,vx,.415,vz,.812,.83,.63);
  box(g,m.trim,vx,.874,vz,.88,.088,.67);
  box(g,m.charcoal,vx,.923,vz,.49,.013,.281);
  box(g,m.metal,vx-.22,.966,vz+.071,.052,.093,.059);
  box(g,m.charcoal,vx-.38,1.53,vz,.065,.57,.57);
  box(g,m.metal,vx-.340,1.53,vz,.026,.472,.487);
  box(g,m.amber,vx-.325,1.844,vz,.047,.023,.48);
  const sx=-2.32,sz=8.19;
  footprint(walls,sx,sz,1.11,1.10);
  slab(g,m.bronze,outline(sx,sz,1.11,1.10,.15),.067,.134);
  slab(g,m.charcoal,outline(sx,sz,1.03,1.03,.10),.142,.016);
  box(g,m.metal,sx,1.49,sz+.48,1.07,2.68,.12);
  box(g,m.bronze,sx-.508,1.54,sz,.087,2.79,1.05);
  box(g,m.bronze,sx+.501,1.54,sz+.425,.094,2.79,.21);
  box(g,m.charcoal,sx,2.567,sz+.30,.86,.231,.51);
  box(g,m.amber,sx,2.443,sz+.251,.503,.021,.034);
  const tx=.091,tz=8.20;
  footprint(walls,tx,tz,.71,.74);
  box(g,m.charcoal,tx,.20,tz,.46,.40,.49);
  slab(g,m.trim,outline(tx,tz,.675,.702,.155),.447,.154);
  box(g,m.charcoal,tx,.53,tz-.072,.421,.022,.291);
  box(g,m.wall,tx,.623,tz+.260,.59,.425,.206);
}

function automatic(m){
  const g=group('Transient suite shutter leaf');
  box(g,m.charcoal,0,head/2,0,closed*2,head-.026,.075);
  for(const side of [-1,1]){
    box(g,m.bronze,0,1.27,side*.040,.888,2.36,.018);
    box(g,m.metal,0,1.51,side*.050,.901,.068,.013).rotation.z=.225;
  }
  const prototype=batch(g);
  return (localGroup,{pose,level})=>{
    const doors=group('Transient suite automatic entrance');
    const leaves=[prototype.clone(),prototype.clone()];
    leaves[0].scale.x=-1;
    for(const leaf of leaves)leaf.position.z=leafZ;
    doors.add(...leaves);
    localGroup.add(doors);
    const [x1,z1]=locate(pose,-jamb,leafZ),[x2,z2]=locate(pose,jamb,leafZ);
    const door={
      level,gap:{x1,z1,x2,z2,r:.085},
      near(point){
        const [u,d]=relative(pose,point);
        return Math.abs(u)<1.57&&Math.abs(d-leafZ)<1.95;
      },
      move(t){
        const x=closed+(open-closed)*t;
        leaves[0].position.x=-x;
        leaves[1].position.x=x;
      }
    };
    door.move(0);
    return door;
  };
}

// Manual pp. 106-107 describe overflow Mid-Core quarters and the typical residential room sequence.
export function transientSuite(m){
  const g=group('Mid-Core transient suite'),walls=[];
  shell(g,m,walls);
  lounge(g,m,walls);
  replicator(g,m,walls);
  portal(g,m,walls,3.47,-2.96,2.96,-.79,.87);
  bedroom(g,m,walls);
  portal(g,m,walls,6.44,-2.96,.72,-1.51,-.18);
  partition(g,m,walls,[.72,6.44],[.72,8.83]);
  sanitary(g,m,walls);
  const views=[
    {name:'Transient suite living area',point:[.016,.91],target:[1.94,1.97],pitch:-.09},
    {name:'Transient suite bedroom',point:[-.83,5.37],target:[1.60,5.14],pitch:-.14}
  ];
  return {mesh:batch(g),walls,path:suitePath,views,door:automatic(m)};
}
