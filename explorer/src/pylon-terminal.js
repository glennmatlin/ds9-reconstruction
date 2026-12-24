import * as T from 'three';
import {group,batch,box,put} from './parts.js';
import {stripe,placard,face} from './promenade-parts.js';
import {letters} from './fronts.js';
import {place,transitCar} from './express.js';
import {locate,relative} from './ring-layout.js';
import {lines,checkDoor,chamberDivider,endWall} from './pylon-layout.js';
import {terminalSocket} from './ore-sockets.js';
import {pressureGate} from './pylon-door.js';
import {pressureDoor} from './lock.js';
import {reception} from './pylon-desk.js';
import {aidStation} from './aid-station.js';

const lobby=13.6,half=6.4,tube=2.70;
const liftOffset=4.10,liftHalf=1.80,liftHeader=3.30;
const aidSite=stop=>({room:stop.name+' passenger terminal',level:stop.level,
  x:stop.sign*6.065,y:0,z:11.53,angle:-stop.sign*Math.PI/2});
export const pylonAidSites=lines.flatMap(line=>line.stops.slice(1).map(aidSite));
const canvas=new T.MeshStandardMaterial({name:'Terminal felt',color:0x504252,roughness:.94});
const caseBlue=new T.MeshStandardMaterial({name:'Freight ceramic',color:0x355665,roughness:.59});
const portGlass=new T.MeshStandardMaterial({name:'Service partition',color:0x87bdc3,transparent:true,opacity:.15,
  depthWrite:false,side:T.DoubleSide,roughness:.38});

function label(g,m,text,width,y,z,back=false){
  const end=group(text);g.add(end);end.position.z=z;
  end.rotation.y=back?Math.PI:0;
  placard(end,m,text,width,y,.006);
}
function rearLiftWall(g,m,wall,tone){
  const center=liftOffset,width=2*liftHalf;
  for(const s of [-1,1]){
    for(const [a,b] of [[liftHalf,center-liftHalf],[center+liftHalf,half]]){
      const r=.076;
      box(g,m.wall,s*(a+b)/2,1.90,.002,b-a,3.8,2*r);
      wall(s*(a+r),.002,s*(b-r),.002,r);
    }
    box(g,m.wall,s*center,(3.80+liftHeader)/2,.076,width,3.80-liftHeader,.152);
    const title=s<0?'DECK LIFT':'CARGO LIFT';
    const sign=group(title);
    sign.position.set(s*center,0,.086);
    g.add(sign);
    box(sign,m.bronze,0,3.550,0,2.17,.242,.080);
    box(sign,m.glassDark,0,3.550,.046,2.057,.173,.033);
    letters(sign,title,m.luminous,1.80,3.550,.120,.066);
    for(const q of [-1,1]){
      box(sign,tone,q*.983,3.550,.067,.032,.093,.012);
      box(g,m.brass,s*center+q*.749,.006,.885,.035,.006,1.47);
    }
  }
}

function berthBadge(g,m,stop,tone,x,d,angle){
  const upper=stop.sign>0;
  const sign=group('Berth identification');
  sign.position.set(x,0,d);sign.rotation.y=angle;g.add(sign);
  box(sign,m.bronze,0,1.937,0,2.931,2.928,.102);
  face(sign,m.glassDark,[[-1.314,.574],[1.314,.574],[1.314,2.91],[1.052,3.272],[-1.052,3.272],[-1.314,2.91]],.055,.033);
  letters(sign,upper?'UPPER':'LOWER',tone,2,2.941,.196,.112);
  letters(sign,'PYLON  '+stop.number,m.luminous,2.01,2.567,.311,.112);
  const plate=group('Direction symbol');plate.position.set(0,1.496,.118);sign.add(plate);
  if(!upper)plate.rotation.z=Math.PI;
  for(const s of [-1,1]){
    stripe(plate,m.metal,s*.73,-.536,s*.321,.544,.015,.166);
    stripe(plate,m.trim,s*.306,.549,0,.645,.02,.109);
    stripe(plate,m.bronze,s*.51,-.466,s*.291,.384,.024,.106);
  }
  box(plate,tone,0,-.203,.011,.082,.716,.041);
}

function lounge(g,m,wall,stop){
  const upper=stop.sign>0;
  const tone=upper?m.teal:m.amber;
  box(g,canvas,0,-.086,lobby/2,half*2,.172,lobby);
  box(g,m.charcoal,0,3.88,lobby/2,half*2,.16,lobby);
  box(g,m.bronze,0,3.523,.064,3.6,.604,.128);
  box(g,m.bronze,0,3.595,lobby,2*tube,.454,.152);
  label(g,m,'PASSENGER TRANSFER',3.69,3.54,lobby-.083,true);
  rearLiftWall(g,m,wall,tone);
  for(const q of [-1,1]){
    const x=half*q;
    wall(x,0,x,lobby,.31);
    wall(tube*q,lobby,x,lobby,.18);
    box(g,m.wall,x,1.9,lobby/2,.202,3.8,lobby);
    box(g,m.wall,q*(half+tube)/2,1.9,lobby,half-tube,3.8,.16);
    box(g,m.ink,q*1.962,.003,lobby/2,.171,.006,lobby);
    box(g,m.brass,q*1.973,.007,lobby/2,.022,.005,lobby);
    berthBadge(g,m,stop,tone,q*4.56,lobby-.108,Math.PI);
    berthBadge(g,m,stop,tone,q*6.065,2.59,-q*Math.PI/2);
    wall(q*6.00,1.22,q*6.00,3.96,.105);
    for(let i=0;i<7;i++){
      const z=lobby*(i+.5)/7,span=lobby/7;
      box(g,m.bronze,q*6.241,1.85,z,.172,3.69,span-.033);
      box(g,m.charcoal,q*6.156,1.85,z,.076,3.41,span-.173);
      box(g,m.metal,q*6.109,1.765,z,.072,2.96,span-.283);
      for(const y of [.35,2.95,3.138])box(g,y===2.95?tone:m.brass,q*6.044,y,z,.075,.051,span-.341);
    }
  }
  for(let j=0;j<5;j++){
    const z=lobby*(j+.5)/5;
    box(g,m.bronze,0,3.716,z,2*half,.167,1.783);
    box(g,m.ink,0,3.612,z,9.2,.121,1.57);
    for(const q of [-1,1]){
      box(g,m.luminous,q*2.171,3.531,z,3.256,.05,1.292);
      for(let k=0;k<6;k++)box(g,m.wall,q*2.171,3.481,z+(k-2.5)*.228,3.284,.065,.033);
      box(g,tone,q*4.48,3.53,z,.116,.047,1.17);
    }
  }
  reception(g,m,wall,upper);
}

// The visible side runs stop against sealed outboard walls. They have
// their own rollers, rails and loads, separate from the passenger deck.
function conveyor(g,m,q,upper){
  const start=checkDoor+1.3,length=endWall-1.6-start,at=start+length/2;
  box(g,m.ink,q*3.99,.32,at,2.73,.09,length+.33);
  box(g,m.ink,q*3.99,3.106,at,2.73,.13,length+.33);
  box(g,m.ink,q*5.229,1.674,at,.17,3.09,length+.33);
  box(g,m.charcoal,q*3.86,.898,at,2.11,.256,length);
  for(const side of [-1,1]){
    box(g,m.brass,q*(3.86+side*.992),1.1,at,.073,.132,length);
    box(g,m.amber,q*(3.86+side*.992),1.15,at,.077,.023,length);
  }
  const roll=new T.CylinderGeometry(.077,.077,1.88,8,1,true).rotateZ(Math.PI/2);
  for(let j=0;j<92;j++)put(g,roll,m.metal,q*3.865,1.046,start+(j+.5)*length/92);
  for(let i=0;i<6;i++){
    const d=start+2.11+4.233*i+q*.528;
    const crate=group('Transit case');crate.position.set(q*3.83,1.129,d);g.add(crate);
    const h=.59+.113*((i+3+q)%4),color=(i+Number(upper))%2?m.bronze:caseBlue;
    box(crate,color,0,h/2,0,1.41,h,1.866);
    box(crate,m.metal,0,h,0,1.464,.07,1.91);
    for(const s of [-1,1]){
      box(crate,m.ink,0,h*.51,s*.64,1.445,h*1.054,.11);
      box(crate,m.brass,-q*.745,h*.46,s*.64,.055,.21,.124);
    }
    box(crate,m.cream,-q*.729,h*.54,0,.05,h*.432,.612);
    for(let k=0;k<6;k++)box(crate,m.ink,-q*.762,h*.52,(k-2.5)*.064,.012,.173,.023);
  }
  for(let j=0;j<9;j++){
    const d=start+(j+.5)*length/9,span=length/9;
    box(g,m.bronze,q*5.084,1.706,d,.152,2.32,span-.118);
    box(g,m.metal,q*5.001,1.746,d,.152,1.92,span-.339);
    box(g,m.luminous,q*4.281,2.914,d,1.112,.034,1.82);
    box(g,m.charcoal,q*2.714,1.62,d+span/2,.268,3.27,.173);
    box(g,m.brass,q*2.557,1.553,d+span/2,.055,2.043,.067);
  }
  terminalSocket(g,m,q,start);
  box(g,m.metal,q*3.953,1.65,at+length/2,2.612,3.32,.177);
}
function tubeWay(g,m,wall,stop){
  const length=endWall-lobby+.69,center=lobby+length/2;
  const tone=stop.sign>0?m.teal:m.amber;
  box(g,m.deck,0,-.085,center,tube*2,.17,length);
  box(g,m.charcoal,0,3.482,center,tube*2,.172,length);
  for(const q of [-1,1]){
    const x=q*tube,edge=checkDoor+1.3,end=endWall-1.6;
    wall(x,lobby,x,endWall,.353);
    box(g,m.bronze,x,1.691,(lobby+edge)/2,.24,3.398,edge-lobby);
    box(g,m.wall,x,1.691,(end+endWall+.69)/2,.24,3.398,endWall+.69-end);
    for(const [height,h] of [[.372,.744],[2.924,.958]]){
      box(g,m.bronze,x,height,(edge+end)/2,.243,h,end-edge);
      box(g,m.metal,x-q*.149,height,(edge+end)/2,.086,h-.19,end-edge);
    }
    box(g,portGlass,x,1.593,(edge+end)/2,.027,1.728,end-edge);
    for(const y of [.694,2.453,2.51])box(g,y===2.51?tone:m.ink,x-q*.164,y,center,.145,.056,length);
    for(const p of [1.356,1.478])box(g,p<1.4?m.ink:m.cream,q*p,.004,center,.06,.011,length);
    for(let i=0;i<20;i++)box(g,m.ink,q*1.925,.004,lobby+.854+1.67*i,1.132,.01,.024);
    conveyor(g,m,q,stop.sign>0);
  }
  for(let i=0;i<11;i++){
    const z=lobby+1.566+length*i/11;
    box(g,m.bronze,0,3.284,z,5.39,.236,1.142);
    box(g,m.metal,0,3.121,z,4.08,.16,.893);
    box(g,m.luminous,0,3.013,z,3.741,.066,.729);
    for(let j=-4;j<=4;j++)box(g,m.charcoal,j*.423,2.952,z,.059,.074,.78);
    for(const q of [-1,1]){
      stripe(g,m.bronze,q*2.536,2.326,q*1.81,3.168,z,.316);
      stripe(g,tone,q*2.473,2.366,q*1.777,3.159,z-.025,.053);
    }
  }
  for(const s of [-1,1])box(g,m.metal,s*2.518,1.7,endWall+.442,.417,3.408,.265);
  box(g,m.metal,0,3.348,endWall+.44,4.94,.19,.264);
  const seal=group('Terminal pressure door');
  seal.rotation.y=-Math.PI/2;seal.position.z=endWall-19.55;g.add(seal);
  pressureDoor(seal,m,(x,z,u,v,r)=>wall(-z,x+seal.position.z,-v,u+seal.position.z,r));
}

export function pylonTerminals(root,m,ground,levels,roomDoors){
  const walls=s=>s.index?levels[s.level]:ground;
  const aid=aidStation(m);
  return lines.map(line=>{
    const car=transitCar(root,m,line,walls);
    for(const s of line.stops.slice(1)){
      const g=place(group(s.name+' passenger terminal'),s.world);
      const wall=(x,z,u,v,r)=>walls(s)(...locate(s,x,z),...locate(s,u,v),r);
      const shell=group(s.name+' passenger deck');
      lounge(shell,m,wall,s);
      const site=aidSite(s);
      shell.add(place(aid.mesh.clone(),site));
      for(const [a,b,c,d,r] of aid.walls)wall(...locate(site,a,b),...locate(site,c,d),r);
      tubeWay(shell,m,wall,s);
      g.add(batch(shell));root.add(g);
      // The fixed outboard wheel and these two moving bulkheads enclose
      // two pressure compartments along the existing transfer tube.
      for(const [depth,divider] of [[checkDoor,false],[chamberDivider,true]]){
        const door=pressureGate(g,m,wall,s.level,depth,divider);
        const {x1,z1,x2,z2,r}=door.gap;
        const [a,b]=locate(s,x1,z1),[c,d]=locate(s,x2,z2);
        roomDoors.push({level:s.level,near:p=>door.near(relative(s,p)),move:door.move,gap:{x1:a,z1:b,x2:c,z2:d,r}});
      }
    }
    return car;
  });
}

export function pylonLighting(root,at,add){
  for(const line of lines){
    const car=root.getObjectByName(line.name+' cabin');
    add(new T.Vector3(0,2.28,.07),0xffe2b8,7.9,4,car);
    for(const s of line.stops.slice(1)){
      const lamp=(x,h,d,hue,power,reach)=>at(locate(s.world,x,d),s.world.y+h,hue,power,reach);
      for(const q of [-1,1])for(let j=0;j<5;j++)lamp(q*2.13,3.26,(j+.5)*lobby/5,0xffe3c4,24,7.61);
      for(let i=0;i<11;i++)lamp(0,2.784,lobby+1.566+(endWall-lobby+.69)*i/11,0xffdeb1,17,5.66);
      for(const q of [-1,1])for(let j=0;j<6;j++)lamp(q*4.01,2.628,20.997+j*4.233,0xaed8ff,12,5.42);
    }
  }
}
