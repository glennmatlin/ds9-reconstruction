import * as T from 'three';
import {group,slab,box,put} from './parts.js';
import {ops} from './ops-layout.js';
import {consoles} from './consoles.js';
import {office} from './office.js';
import {accessHeadroom,buildOpsAccess} from './ops-access.js';
import {opsAccessHatches} from './ops-access-plan.js';
import {opsLiftHousings} from './ops-lift-housing.js';

import {opsWall as sideWall,opsHalf,opsFlights,pitEdge,opsSill} from './ops-fit.js';

const pi=Math.PI;
const mirror=([x,z])=>[-x,z];
function beam(g,m,a,b,y,h,d){
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  const p=box(g,m,x,y,z,Math.hypot(a[0]-b[0],a[1]-b[1])+0.005,h,d);
  p.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);return p;
}
function brace(g,m,a,b,w,d=w){
  const start=new T.Vector3(...a),end=new T.Vector3(...b);
  const mid=start.clone().lerp(end,0.5),path=end.sub(start);
  const p=box(g,m,mid.x,mid.y,mid.z,w,path.length(),d);
  p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),path.normalize());
  return p;
}
function rail(g,m,a,b,base,height,wall){
  wall(...a,...b,0.065);
  for(const y of [0.4,height])beam(g,m.brass,a,b,base+y,0.048,0.058);
  for(const [x,z] of [a,b])box(g,m.bronze,x,base+height/2,z,0.075,height,0.075);
}
function steps(g,m,from,to,width,n,low,high){
  const x=to[0]-from[0],z=to[1]-from[1],length=Math.hypot(x,z);
  const dx=z*width/(2*length),dz=-x*width/(2*length);
  for(let i=0;i<n;i++){
    const cx=from[0]+(i+0.5)*x/n,cz=from[1]+(i+0.5)*z/n;
    const top=low+(i+1)*(high-low)/n;
    const a=[cx-dx,cz-dz],b=[cx+dx,cz+dz];
    beam(g,m.charcoal,a,b,(top+low)/2,top-low,length/n);
    beam(g,m.metal,a,b,top-0.022,0.044,length/n+0.014);
    beam(g,m.cream,[a[0]-x/(n*2),a[1]-z/(n*2)],[b[0]-x/(n*2),b[1]-z/(n*2)],top-0.033,0.036,0.021);
  }
}
function decks(g,m,wall){
  const envelope=[...sideWall,...sideWall.map(mirror).reverse()];
  slab(g,m.deck,envelope,-0.09,0.18);
  slab(g,m.charcoal,envelope,5.57,0.18);
  const foreZ=sideWall[0][1]+(2.65-sideWall[0][0])*(sideWall[1][1]-sideWall[0][1])/(sideWall[1][0]-sideWall[0][0]);
  const wing=[...sideWall.slice(1),...pitEdge.toReversed(),[3.85,0],[3.85,-1.74],[2.65,-1.74],[2.65,foreZ]];
  for(const path of [wing,wing.map(mirror)])slab(g,m.deck,path,ops.wing/2,ops.wing);
  slab(g,m.deck,[[-7.50,1.55],[-7.40,1.55],[-7.50,3.32]],0.507,0.186);
  const lower=opsFlights[0][1],upper=opsFlights[1][0];
  box(g,m.metal,0,ops.wing/2,(lower+upper)/2,2*opsHalf,ops.wing,upper-lower);
  opsFlights.forEach(([a,b,from,to],i)=>steps(g,m,[0,a],[0,b],2*opsHalf,i?5:4,from,to));
  // Inset bands keep the command table clear on all sides.
  for(const scale of [1,0.925]){
    const outline=[[1.38,-2.47],[2.18,-1.45],[2.18,0],[1.24,2.46],[0,2.98],[-1.24,2.46],[-2.18,0],[-2.18,-1.45],[-1.38,-2.47]];
    const path=outline.map(([x,z])=>[x*scale,z*scale]);
    for(let i=0;i<path.length;i++)beam(g,scale===1?m.rust:m.brass,path[i],path[(i+1)%path.length],0.004,0.008,scale===1?0.105:0.021);
  }
  for(const side of [-1,1]){
    const point=([x,z])=>[x*side,z];
    steps(g,m,point([2.65,-0.87]),point([3.85,-0.87]),1.74,4,0,ops.wing);
    for(const z of [0,-1.74]){
      wall(...point([2.65,z]),...point([3.85,z]),0.05);
      brace(g,m.brass,[side*2.65,0.86,z],[side*3.85,1.46,z],0.047);
      for(const [x,y] of [[2.65,0.86],[3.85,1.46]])box(g,m.bronze,side*x,y-0.425,z,0.058,0.85,0.058);
    }
    rail(g,m,point([2.65,-1.74]),point([2.65,foreZ]),0.60,0.88,wall);
    for(let i=1;i<pitEdge.length;i++){
      const a=point(pitEdge[i-1]),b=point(pitEdge[i]);
      wall(...a,...b,0.12);
      beam(g,m.bronze,a,b,0.55,1.10,0.20);
      beam(g,m.cream,a,b,1.13,0.10,0.24);
    }
    const x=side*opsHalf;
    for(const [z1,z2,y1,y2] of opsFlights){
      wall(x,z1,x,z2,0.055);
      brace(g,m.brass,[x,y1+0.82,z1],[x,y2+0.82,z2],0.052);
      for(const [z,y] of [[z1,y1],[z2,y2]])box(g,m.bronze,x,y+0.41,z,0.065,0.82,0.065);
    }
  }
}
function shell(g,m,wall){
  const panel=(a,b,i)=>{
    const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
    wall(...a,...b,0.15);
    beam(g,m.wall,a,b,2.77,5.54,0.18);
    if(span<0.4)return;
    beam(g,m.charcoal,a,b,2.30,2.96,0.22);
    for(const y of [0.83,3.77,4.9])beam(g,m.bronze,a,b,y,0.103,0.31);
    const n=Math.round(span/0.98);
    const p=t=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t];
    for(let j=0;j<n;j++){
      const start=p((j+0.05)/n),end=p((j+0.95)/n);
      beam(g,m.metal,start,end,2.28,2.68,0.26);
      beam(g,i===0?m.trim:m.glassDark,start,end,2.47,1.29,0.295);
      for(const y of [1.43,1.51,1.59,3.35,4.05])beam(g,y===4.05?m.amber:m.brass,start,end,y,0.032,0.312);
    }
    box(g,m.bronze,a[0],2.73,a[1],0.28,5.46,0.29);
    const b0=[a[0]*0.79,5.35,a[1]*0.79];
    brace(g,m.metal,[a[0],3.6,a[1]],b0,0.28,0.30);
    brace(g,m.charcoal,b0,[a[0]*0.30,5.37,a[1]*0.30],0.19,0.19);
  };
  function hatchWall({a,b,opening:[left,right],out}){
    for(const [p,q] of [[a,left],[right,b]]){
      beam(g,m.wall,p,q,2.77,5.54,.18);
      wall(...p,...q,.085);
    }
    const header=ops.wing+accessHeadroom,pocketTop=3.51;
    for(const side of [-1,1]){
      const at=([x,z])=>[x+out[0]*side*.109,z+out[1]*side*.109];
      // Two thin skins enclose the upward parking pocket for each panel.
      beam(g,m.wall,at(left),at(right),(header+pocketTop)/2,pocketTop-header,.071);
      beam(g,m.bronze,at(a),at(b),3.43,.099,.080);
    }
    beam(g,m.wall,left,right,(pocketTop+5.54)/2,5.54-pocketTop,.18);
    for(const y of [3.77,4.90])beam(g,m.bronze,a,b,y,.103,.31);
  }
  panel(mirror(sideWall[0]),sideWall[0],0);
  for(const path of [sideWall,sideWall.map(mirror)]){
    for(let i=1;i<=8;i++){
      if(i===4)continue;
      const a=path[i-1],b=path[i];
      if(i===6&&a[0]<0){
        beam(g,m.wall,a,b,4.34,2.40,.18);
        beam(g,m.bronze,a,b,3.225,.162,.22);
        beam(g,m.charcoal,a,b,3.48,.221,.251);
        beam(g,m.amber,a,b,3.46,.026,.261);
        box(g,m.bronze,a[0],1.88,a[1]-.067,.24,2.55,.141);
      }else if(a[0]>0&&(i===6||i===7))hatchWall(opsAccessHatches[i-6]);
      else panel(a,b,i);
    }
  }
  // Overhead well and concentric light rings surrounding the suspended display.
  for(const [r,h,y,mat] of [[3.72,0.19,5.35,m.metal],[3.36,0.06,5.22,m.luminous],[3.23,0.07,5.17,m.charcoal],
    [2.84,0.08,5.12,m.bronze],[2.53,0.06,5.06,m.metal],[2.28,0.055,5.01,m.amber],[2.19,0.10,4.94,m.charcoal]]){
    put(g,new T.CylinderGeometry(r,r+0.065,h,48),mat,0,y,0);
  }
  for(let i=0;i<12;i++){
    const t=pi*i/6;
    const p=group('Overhead strut');p.rotation.y=t;g.add(p);
    box(p,m.bronze,0,5.135,2.83,0.127,0.16,1.24);
    box(p,m.luminous,0,5.02,2.87,0.069,0.034,0.45);
  }
  for(const [r1,r2,y,h,mat] of [[1.15,0.91,4.35,1.19,m.metal],[1.17,1.19,4.7,0.17,m.brass],
    [0.934,0.92,3.78,0.18,m.charcoal],[0.932,0.94,3.66,0.08,m.amber]]){
    put(g,new T.CylinderGeometry(r1,r2,h,12),mat,0,y,0);
  }
  for(let i=0;i<12;i++){
    const p=group('Environmental display');p.rotation.y=i*pi/6;g.add(p);
    box(p,m.glassDark,0,4.22,1.02,0.46,0.62,0.094).rotation.x=-0.18;
    for(let k=0;k<3;k++)box(p,k===0?m.teal:m.amber,-0.045,4.33-0.085*k,1.09-0.015*k,0.20+0.038*k,0.036,0.018);
  }
}

// The set has ribbed overhead arches, inset circular ports and segmented
// lightboxes. Here those ports are recessed covers, not exterior sightlines.
function trusses(g,m){
  for(const side of [-1,1]){
    for(const z of [-2.28,2.93]){
      const rib=z<0?[[4.48,2.70],[4.41,2.95],[3.97,3.80],[3.17,4.83],[1.86,5.30]]:
        [[5.48,2.70],[5.41,2.95],[4.89,3.80],[3.58,4.83],[1.86,5.30]];
      const at=([x,y],depth=0)=>[side*x,y,z+depth];
      for(let j=1;j<rib.length;j++){
        const a=rib[j-1],b=rib[j];
        for(const offset of [-0.21,0.21])brace(g,m.bronze,at(a,offset),at(b,offset),0.14,0.065);
        brace(g,m.charcoal,at(a),at(b),0.16,0.39);
        if(j===1)continue;
        for(let k=0;k<4;k++){
          const t=f=>at([a[0]+(b[0]-a[0])*f-0.09,a[1]+(b[1]-a[1])*f-0.09]);
          brace(g,m.teal,t((k+0.055)/4),t((k+0.945)/4),0.045,0.32);
        }
      }
    }
    for(const [x,z,yaw] of [[2.96,-4.47,-0.31],[4.29,-3.65,-0.84],[opsSill-.16,ops.liftZ,-pi/2]]){
      const recess=group('Ops clerestory');
      recess.position.set(side*x,z===ops.liftZ?4.76:4.32,z);recess.rotation.y=yaw*side;g.add(recess);
      for(const [r,d,depth,mat] of [[0.66,0.15,0,m.bronze],[0.57,0.12,0.10,m.brass],[0.50,0.10,0.18,m.charcoal]]){
        const pane=put(recess,new T.CylinderGeometry(r,r,d,30),mat,0,0,depth);
        pane.rotation.x=pi/2;
      }
      put(recess,new T.TorusGeometry(0.48,0.025,5,32),m.metal,0,0,0.24);
      box(recess,m.trim,0,-0.57,0.19,0.47,0.039,0.05);
    }
  }
}

function stationDesk(g,m,wall,x,z,angle,width=2.04){
  const desk=group('Duty station');
  desk.position.set(x,0.60,z);desk.rotation.y=angle;g.add(desk);
  const c=Math.cos(angle),s=Math.sin(angle);
  wall(x-0.46*width*c,z+0.46*width*s,x+0.46*width*c,z-0.46*width*s,0.385);
  for(const side of [-1,1]){
    box(desk,m.trim,side*(width/2-0.06),0.60,0,0.12,1.2,0.71);
    box(desk,m.bronze,side*(width/2-0.06),1.29,-0.24,0.12,0.6,0.19);
    box(desk,m.charcoal,side*(width/2-0.06),0.12,0,0.22,0.23,0.86);
    for(let j=0;j<5;j++)box(desk,m.metal,side*(width/2-0.06),0.71+j*0.052,0.36,0.084,0.024,0.02);
  }
  box(desk,m.wall,0,0.55,-0.14,width-0.2,1.09,0.43);
  box(desk,m.charcoal,0,0.66,-0.381,width-0.27,0.76,0.057);
  box(desk,m.metal,0,0.67,-0.42,width-0.39,0.57,0.035);
  for(let j=-4;j<=4;j++){
    box(desk,m.charcoal,j*width*0.072,0.67,-0.446,width*0.041,0.37,0.02);
  }
  for(const y of [0.19,1.064])box(desk,m.brass,0,y,-0.38,width-0.19,0.042,0.096);
  box(desk,m.bronze,0,1.31,-0.33,width-0.14,0.50,0.055);
  box(desk,m.charcoal,0,1.31,-0.37,width-0.29,0.38,0.052);
  for(let j=-3;j<=3;j++){
    box(desk,j===2?m.teal:m.metal,j*width*0.1,1.34,-0.40,width*0.081,0.037,0.011);
    box(desk,m.metal,j*width*0.1,1.23,-0.40,width*0.073,0.054,0.012);
  }
  box(desk,m.glassDark,0,1.03,0.112,width-0.18,0.089,0.56).rotation.x=0.3;
  box(desk,m.metal,0,1.30,-0.245,width-0.09,0.60,0.134);
  box(desk,m.glassDark,0,1.3,-0.161,width-0.25,0.53,0.052);
  for(let j=-4;j<=4;j++){
    const x=j*width*0.084;
    for(let k=0;k<3;k++){
      box(desk,[m.red,m.amber,m.teal,m.brass][(k+4+j)%4],x,1.126-k*0.034,0.005+0.11*k,width*0.066,0.026,0.061).rotation.x=0.30;
    }
    const h=0.08+0.27*Math.abs(Math.sin(j*1.94+z));
    box(desk,j%2?m.teal:m.amber,x,1.124+h/2,-0.126,width*0.045,h,0.017);
  }
}

function transporter(g,m,wall){
  const x=4.90,z=3.57;
  const deck=group('Three-pad transporter');
  g.add(deck);deck.position.set(x,ops.wing,z);deck.rotation.y=-pi*0.73;
  wall(x,z,x,z,1.27);
  for(const [y,h,r,mat] of [[0.08,0.16,1.34,m.bronze],[0.22,0.14,1.21,m.metal],[0.34,0.14,1.10,m.charcoal],
    [3.39,0.17,1.13,m.metal],[3.54,0.15,1.27,m.bronze],[4.08,1.0,0.72,m.charcoal]]){
    put(deck,new T.CylinderGeometry(r,r,h,8),mat,0,y,0);
  }
  for(const side of [-1,1]){
    box(deck,m.trim,side*1.05,1.84,-0.29,0.16,3.22,0.17);
    box(deck,m.luminous,side*0.96,1.84,-0.26,0.03,2.55,0.08);
  }
  for(const [tx,tz] of [[0,-0.49],[-0.52,0.25],[0.52,0.25]]){
    for(const y of [0.405,3.295]){
      put(deck,new T.CylinderGeometry(0.369,0.369,0.045,24),m.brass,tx,y,tz);
      put(deck,new T.CylinderGeometry(0.304,0.304,0.051,24),m.teal,tx,y,tz);
      put(deck,new T.CylinderGeometry(0.271,0.271,0.058,24),m.metal,tx,y,tz);
    }
  }
}

export function buildOpsRoom(m,wall){
  const room=group('Operations center');
  decks(room,m,wall);
  shell(room,m,wall);
  trusses(room,m);
  consoles(room,m,wall);
  for(const s of [-1,1]){
    stationDesk(room,m,wall,s*3.68,-3.26,-s*0.55,1.39);
    stationDesk(room,m,wall,s*2.95,1.64,s*1.18,2.33);
  }
  stationDesk(room,m,wall,-5.73,3.96,2.18,2.3);
  transporter(room,m,wall);
  for(const s of [-1,1])box(room,m.wall,s*(opsSill+.07),4.76,ops.liftZ,0.20,1.54,3.91);
  opsLiftHousings(room,m,wall);
  const study=group('Command office');
  office(study,m,wall);
  return {room,study,...buildOpsAccess(m,wall)};
}
