import {batch,box,group,rad} from './parts.js';
import {plate,segments} from './service-shell.js';
import {opsShafts} from './ops-fit.js';
import {letters} from './fronts.js';
import {locate} from './ring-layout.js';

const top=3.43,clear=3.29,floorDepth=.16,roofDepth=top-clear;
const shaftHalf=1.95,shaftBack=2.66,shaftFront=6.40,mouth=1.72;
const start=[0,8.80];
const middleShaft=[-shaftHalf,shaftBack,shaftHalf,shaftFront];
const rect=([l,n,r,f])=>[[l,n],[r,n],[r,f],[l,f]];
const radial=(r,a)=>[r*Math.sin(a*rad),r*Math.cos(a*rad)];

function span(g,m,[x,z],[u,v],y,h,d){
  const part=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),h,d);
  part.rotation.y=Math.atan2(z-v,u-x);
  return part;
}

function hardWall({g,m,walls},a,b,depth=.22,material=m.wall){
  span(g,material,a,b,clear/2,clear,depth);
  walls.push([...a,...b,depth/2]);
}

function cladWall(room,a,b){
  const {g,m,walls}=room;
  span(g,m.wall,a,b,clear/2,clear,.24);
  for(const [y,h,d,mat] of [[.13,.26,.36,m.charcoal],[.369,.09,.32,m.bronze],
    [2.91,.142,.33,m.metal],[3.213,.15,.33,m.charcoal]]){
    span(g,mat,a,b,y,h,d);
  }
  walls.push([...a,...b,.18]);
}

function deckAndRoof(g,m,outline,holes=[]){
  plate(g,m.deck,outline,holes,0,floorDepth);
  plate(g,m.charcoal,outline,holes,top,roofDepth);
}

function casing(room,[l,n,r,f],through=false){
  const t=.115;
  hardWall(room,[l-t,n-t],[l-t,f],2*t,room.m.charcoal);
  hardWall(room,[r+t,n-t],[r+t,f],2*t,room.m.charcoal);
  hardWall(room,[l,n-t],[r,n-t],2*t,room.m.charcoal);
  if(through)hardWall(room,[l-t,f+t],[r+t,f+t],2*t,room.m.charcoal);
}

function named(g,m,title,x,y,z,width,angle=Math.PI){
  const sign=group(title);
  sign.position.set(x,y,z);sign.rotation.y=angle;g.add(sign);
  box(sign,m.charcoal,0,0,0,width,.365,.068);
  box(sign,m.glassDark,0,0,.039,width-.080,.262,.025);
  letters(sign,title.toUpperCase(),m.trim,width-.21,0,.143,.054);
}

function arrival(room,wing,number){
  const {g,m}=room;
  casing(room,middleShaft);
  for(const s of [-1,1]){
    hardWall(room,[s*mouth,shaftFront+.096],[s*wing,shaftFront+.096],.192,m.bronze);
    box(g,m.charcoal,s*(mouth+.028),1.566,shaftFront+.185,.053,3.13,.11);
    box(g,m.trim,s*(mouth+.063),1.566,shaftFront+.247,.019,2.42,.039);
  }
  named(g,m,'Level '+number,2.174,2.42,shaftFront+.215,.71,0);
}

function fitted(room,title,pose,[width,depth,height],face){
  const {g,m,walls}=room;
  const item=group(title);
  item.rotation.y=pose.angle;item.position.set(pose.x,0,pose.z);g.add(item);
  box(item,m.charcoal,0,.09,0,width,.18,depth);
  box(item,m.bronze,0,height/2,0,width-.09,height-.07,depth-.03);
  box(item,m.metal,0,height-.035,0,width,.070,depth);
  const count=Math.max(1,Math.round(width/.82)),bay=width/count;
  for(let i=0;i<count;i++){
    const x=-width/2+bay*(i+.5);
    box(item,face,x,height*.51,-depth/2+.010,bay-.093,height*.68,.056);
    box(item,m.trim,x,height*.67,-depth/2-.023,bay*.32,.025,.025);
    if(height>1.4){
      box(item,m.charcoal,x,height*.25,-depth/2-.026,bay*.46,.184,.040);
      for(let j=-2;j<=2;j++)box(item,m.metal,x+j*bay*.071,height*.25,-depth/2-.048,.021,.138,.017);
    }
  }
  const outline=rect([-width/2,-depth/2-.065,width/2,depth/2]).map(p=>locate(pose,...p));
  segments(outline,(a,b)=>walls.push([...a,...b,.017]));
  return item;
}

function portalFrame(room,r1,r2,a){
  const {g,m}=room;
  const inner=radial(r1,a),outer=radial(r2,a);
  cladWall(room,inner,outer);
  const foot=radial(r1+.14,a);
  const pier=box(g,m.bronze,foot[0],clear/2,foot[1],.41,clear,.43);
  pier.rotation.y=a*rad;
  room.walls.push([...foot,...foot,.295]);
  span(g,m.luminous,radial(r1+.37,a),radial(r2-.42,a),3.184,.031,.12);
}

const perimeter=[
  ['Distribution bay',4.85,1.47,2.36,'rust'],
  ['Service stores',4.35,1.20,1.88,'wall'],
  ['Structural inspection',3.46,1.24,.93,'metal'],
  ['Panel stores',4.17,1.17,2.13,'wall'],
  ['Aft distribution',4.90,1.44,2.41,'rust'],
  ['Service recess',3.46,1.05,.87,'metal'],
  ['Transfer staging',4.08,1.18,.69,'trim'],
  ['Tools and fittings',4.25,1.20,1.98,'wall'],
];

function serviceRing(room){
  const {g,m}=room,outer=Array.from({length:48},(_,i)=>radial(23.84,i*7.5));
  const skin=Array.from({length:48},(_,i)=>radial(23.64,i*7.5));
  deckAndRoof(g,m,outer,[...opsShafts,middleShaft].map(rect));
  segments(skin,(a,b)=>cladWall(room,a,b));
  for(const footprint of opsShafts)casing(room,footprint,true);

  const inner=Array.from({length:39},(_,i)=>radial(11.82,12.5+335*i/38));
  for(let i=1;i<inner.length;i++)cladWall(room,inner[i-1],inner[i]);
  const [neck,edge]=inner[0];
  for(const s of [-1,1])cladWall(room,[s*neck,shaftFront+.18],[s*neck,edge]);
  arrival(room,neck,4);

  for(const [i,[title,width,depth,height,finish]] of perimeter.entries()){
    const a=45*i;
    portalFrame(room,18.2,23.47,a+22.5);
    const [x,z]=radial(21.74,a);
    const unit=fitted(room,title,{x,z,angle:a*rad},[width,depth,height],m[finish]);
    named(unit,m,title,0,height<1.2?1.88:2.79,-depth/2-.046,Math.min(width-.19,3.70));
    if(height<1.2){
      box(unit,m.charcoal,0,1.66,-depth/2-.005,width*.77,.096,.13);
      box(unit,m.teal,-width*.31,1.659,-depth/2-.075,.16,.034,.019);
    }
    const pad=[radial(18.26,a-8),radial(18.26,a+8),radial(22.53,a+7),radial(22.53,a-7)];
    plate(g,m.tile,pad,[],.004,.008);
  }

  for(let i=0;i<48;i++){
    const a=i*7.5;
    const rail=a%45===0?m.brass:m.cream;
    span(g,rail,radial(12.76,a),radial(12.76,a+7.5),.004,.008,.075);
    span(g,m.metal,radial(14.79,a),radial(14.79,a+7.5),3.181,.21,.23);
    const j=a+3.75;
    span(g,m.luminous,radial(14.79,j-2.25),radial(14.79,j+2.25),3.054,.043,.113);
  }

  const way=[start,[0,12.04]];
  for(let a=0;a<=360;a+=15){
    const ring=radial(15.65,a);
    way.push(ring);
    if(a<360&&a%90===0)way.push(radial(19.42,a),ring);
  }
  way.push([0,12.04],start);
  return {path:way,views:[
    {name:'Transfer landing',point:start,target:[0,15.0],pitch:.058},
    {name:'Distribution bay',point:[0,18.77],target:[0,21.74],pitch:.022},
    {name:'Structural inspection',point:[17.13,0],target:[21.74,0],pitch:-.10},
    {name:'Aft service ring',point:[0,-18.38],target:[0,-22],pitch:.027},
    {name:'Transfer staging',point:[-18.22,0],target:[-21.74,0],pitch:-.081},
  ]};
}

const sideProfile=[[3.11,shaftFront],[4.46,8.42],[4.46,12.12],[2.4,14.02],[2.4,16]];
function lobby(room,number){
  const {g,m}=room,mirror=p=>[-p[0],p[1]];
  const outline=[...sideProfile,...sideProfile.map(mirror).reverse()];
  deckAndRoof(g,m,outline);
  for(const s of [-1,1]){
    const side=sideProfile.map(([x,z])=>[s*x,z]);
    for(let i=1;i<side.length;i++){
      const a=side[i-1],b=side[i];
      cladWall(room,[a[0]+s*.18,a[1]],[b[0]+s*.18,b[1]]);
    }
    for(const [x,z] of side.slice(1,-1)){
      const center=[x+s*.24,z];
      box(g,m.bronze,center[0],clear/2,center[1],.43,clear,.38);
      room.walls.push([...center,...center,.28]);
    }
  }
  arrival(room,sideProfile[0][0]+.18,number);

  for(const s of [-1,1]){
    const pose={x:s*3.82,z:10.39,angle:s*Math.PI/2};
    const trim=number===5?m.trim:m.rust;
    const title=number===5?'Transfer seating':'Service alcove';
    const unit=fitted(room,title,pose,[2.48,.76,number===5?.60:1.23],trim);
    if(number===5)box(unit,m.wall,0,.64,-.009,2.36,.090,.68);
    named(unit,m,title,0,1.98,.025,2.36);
  }
  const stripe=number===5?m.brass:m.cream;
  for(const s of [-1,1]){
    span(g,stripe,[s*1.35,7.09],[s*1.35,15.70],.004,.008,.069);
    span(g,m.metal,[s*1.48,7.23],[s*1.48,15.68],3.201,.17,.20);
    span(g,m.luminous,[s*1.48,7.45],[s*1.48,15.55],3.098,.036,.115);
  }
  return {path:[start,[0,12.38],[0,16]],views:[
    {name:'Level '+number+' lift lobby',point:start,target:[0,14.79],pitch:.012},
    {name:'Level '+number+' transfer passage',point:[0,13.56],target:[0,8.20],pitch:.075},
  ]};
}

export function upperHub(m,number){
  const g=group(number===4?'Level 4 structural transfer':'Level '+number+' transfer lobby');
  const walls=[],room={g,m,walls};
  const {path,views}=number===4?serviceRing(room):lobby(room,number);
  return {mesh:batch(g),walls,path,views};
}
