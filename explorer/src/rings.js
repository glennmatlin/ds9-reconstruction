import {batch,box,group,slab} from './parts.js';
import {letters} from './fronts.js';
import {ribs} from './ribs.js';
import {residentialWindows} from './residential-windows.js';
import {familyQuarters} from './family-quarters.js';
import {buildSecondaryPorts} from './secondary-ports.js';
import {holdsAt,freightDoor,oreX} from './freight-plan.js';
import {installFreight} from './freight.js';
import {goodsSpokeGap} from './goods-hoists.js';
import {annuli} from './annuli.js';
import {installCargoPads} from './cargo-transport.js';
import {coreRadius,innerRadius,dockingRadius} from './ring-plan.js';
import {hangar} from './hangar.js';
import {transit} from './transit-plan.js';
import {transitHall} from './transit-hall.js';
import {transitTube} from './transit-tube.js';
import {berth} from './berth.js';
import {lock} from './lock.js';
import {quarters} from './quarters.js';
import {frame} from './transport.js';
import {deck,half,home,locate,relative,paneCenters,berthX,doorX,ringLevel,radius,spokes} from './ring-layout.js';
import {place,expressCar} from './express.js';

export function wallAt(pose,wall){
  return (a,b,c,d,r)=>wall(...locate(pose,a,b),...locate(pose,c,d),r);
}
function edge(g,mat,[x,z],[a,b],y,h,w){
  const p=box(g,mat,(x+a)/2,y,(z+b)/2,Math.hypot(x-a,b-z)+0.006,h,w);
  p.rotation.y=Math.atan2(z-b,a-x);
  return p;
}
function plaque(g,m,title,width,x,y,z,angle=0){
  const p=group(title);
  p.position.set(x,y,z);p.rotation.y=angle;g.add(p);
  box(p,m.bronze,0,0,0,width,0.409,0.102);
  box(p,m.glassDark,0,0,0.051,width-0.068,0.324,0.024);
  letters(p,title,m.luminous,width-0.32,0.007,0.166,0.071);
  for(const s of [-1,1])box(p,m.teal,(width/2-0.10)*s,0,0.08,0.041,0.196,0.024);
}
const start=coreRadius-half;
function concourse(root,m,wall,axis){
  const end=axis.primary?transit.start:radius+half,east=axis.theta===0;
  const g=group('Passenger deck and junctions');
  function openings(sign){
    const gaps=[[start,start+2*half]];
    if(axis.primary&&sign===-1)gaps.push(goodsSpokeGap);
    if(east&&sign===1)gaps.push([102.2,105.8],[innerRadius-half,innerRadius+half],[270.2,273.8]);
    else gaps.push([radius-half,radius+half]);
    if(axis.primary){
      for(const {x} of holdsAt(axis,sign))gaps.push([x-freightDoor,x+freightDoor]);
      gaps.push([oreX-freightDoor,oreX+freightDoor],[dockingRadius-half,dockingRadius+half]);
      if(sign===-1)gaps.push([berthX-2,berthX+2]);
      else if(east)gaps.push([650.2,653.8]);
    }
    return gaps;
  }
  for(const s of [-1,1]){
    let left=start;
    for(const [right,next] of [...openings(s),[end,end]]){
      if(left<right){
        box(g,m.wall,(right+left)/2,1.65,s*(half+.08),right-left,3.34,.16);
        wall(left,s*half,right,s*half,.37);
      }
      left=next;
    }
    box(g,m.bronze,(start+end)/2,.002,s*1.52,end-start,.004,.14);
    box(g,m.brass,(start+end)/2,.005,s*1.52,end-start,.003,.055);
  }
  box(g,m.deck,(start+end)/2,-.075,0,end-start,.15,2*half);
  box(g,m.charcoal,(start+end)/2,3.37,0,end-start,.14,2*half);
  for(const x of axis.primary?[]:[start,end]){
    const sign=x===start?-1:1;
    box(g,m.rust,x+sign*.09,1.65,0,.18,3.34,2*half);
    wall(x,-half,x,half,.16);
    plaque(g,m,x===start?'CORE TRANSFER':'HABITAT RING',3.51,x-sign*.09,1.77,0,-sign*Math.PI/2);
  }
  const junctions=[[80,'HABITAT','CORE']];
  if(east)junctions.push([104,'CROSSOVER','TRANSFER']);
  junctions.push([272,axis.primary?'DOCKING':'HABITAT','CORE']);
  if(axis.primary)junctions.push([638,'PORT','HABITAT'],[652,'DOCKING LOCK','HABITAT']);
  for(const [x,forward,back] of junctions){
    for(const side of [-1,1]){
      const u=x+side*(east&&x===272&&side===-1?10:3.33);
      if(u<start||u>end)continue;
      box(g,m.bronze,u,3,0,.46,.59,4.8);
      for(const s of [-1,1]){
        box(g,m.rust,u,1.47,s*2.25,.44,2.96,.32);
        box(g,m.amber,u,1.42,s*2.074,.12,2.45,.043);
      }
      plaque(g,m,forward,3.04,u-.262,2.92,0,-Math.PI/2);
      plaque(g,m,back,3.04,u+.262,2.92,0,Math.PI/2);
      box(g,m.luminous,x+side*1.97,3.245,0,.29,.086,3.77);
    }
    box(g,m.tile,x,.003,0,4.77,.008,4.78);
    for(const s of [-1,1]){
      box(g,m.cream,x+s*2.27,.011,0,.118,.006,4.76);
      box(g,m.brass,x+s*2.17,.012,0,.039,.007,4.76);
    }
  }
  plaque(g,m,'HABITAT RING',3.26,272,2.94,-2.35);
  if(axis.primary)plaque(g,m,'PASSENGER LOUNGE',3.42,652,2.945,-2.265);
  box(g,m.bronze,272,2.97,-2.54,4.88,.66,.33);
  root.add(batch(g));

  // Every interval excludes the full cross passage and its lintels.
  const bays=east?[[84,100],[108,261]]:[[84,268]];
  if(axis.primary){
    let left=276;
    for(const {x} of holdsAt(axis,1)){
      bays.push([left,x-2.43]);
      left=x+2.43;
    }
    bays.push([left,oreX-2.43],[oreX+2.43,634],[642,648],[656,end]);
  }
  const trims=axis.primary?bays.flatMap(([a,b])=>{
    const [start,end]=goodsSpokeGap;
    if(b<=start||a>=end)return [[a,b]];
    return [[a,start-.06],[end+.06,b]].filter(([x,y])=>y>x);
  }):bays;
  for(const [a,b] of trims){
    for(let x=a;x<b;x+=64){
      const run=group('Crossover '+x+' m');
      for(let i=x;i<Math.min(x+64,b);i+=8){
        const width=Math.min(8,b-i),cx=i+width/2;
        const zone=cx>603?'docking':cx>224&&cx<304?'habitat':'crossover';
        const bay=ribs(m,zone,Math.floor(i/8));
        bay.scale.x=width/8;bay.position.x=cx;run.add(bay);
        if(i===x&&width>5&&(i<300||i>610||Math.floor(i/69)!==Math.floor((i-13.8)/69))){
          const to=cx<272?272:cx<652?652:doorX;
          const from=cx<272?(east&&cx>104?104:80):cx<652?272:652;
          for(const [direction,n,label] of [[-1,to,to===272?'HABITAT':to===652?'DOCKING':'LOCK'],
            [1,from,from<=104?'CORE':from===272?'HABITAT':'TRANSIT']]){
            const center=cx+.28;
            plaque(run,m,label+'  '+Math.round(Math.abs(center-n))+' M',2.83,center+direction*.17,2.829,0,direction*Math.PI/2);
          }
        }
      }
      root.add(batch(run));
    }
  }
}

function branches(root,m,wall){
  const lounges={x:berthX,y:0,z:-half,angle:0},end={x:transit.bridge,y:0,z:0,angle:0};
  const hallEntrance=transit.hall.entrance.map(x=>x-end.x);
  // All other long arms share a section. Only the east spoke has the
  // original car openings. Keep its parts directly editable in Blender.
  const templates=new Map();
  for(const s of spokes){
    const id=s.theta===0?'Transfer':s.primary?'Major':'Minor';
    if(!templates.has(id)){
      const part=group('Radial corridor'),edges=[];
      const add=(...e)=>edges.push(e);
      concourse(part,m,add,s);
      if(s.primary){
        part.add(place(batch(berth(m,wallAt(lounges,add))),lounges));
        part.add(batch(transitHall(m,add)),batch(transitTube(m)));
        part.add(place(batch(lock(m,wallAt(end,add),hallEntrance)),end));
      }
      templates.set(id,{part,edges});
    }
    const {part,edges}=templates.get(id);
    const local=wallAt(s,wall);
    for(const edge of edges)local(...edge);
    if(s.theta===0)root.add(...part.children.slice());
    else{
      const spoke=place(part.clone(),s);
      spoke.name=id+' crossover '+s.theta;
      root.add(spoke);
    }
  }
}

function viewport(m,room,wall){
  // Keep the interior lining inboard of the innermost face of the curved
  // pressure shell. The deep reveal tapers to the existing exterior aperture.
  const z0=12.6,z=12.792,back=14.885,span=back-z,w=1.307;
  box(room,m.deck,0,-0.068,12.776,15.36,0.136,0.352);
  box(room,m.charcoal,0,3.212,12.776,15.36,0.176,0.352);
  wall(-7.68,z,7.68,z,0.248);
  for(const s of [-1,1]){
    box(room,m.wall,s*7.56,1.65,12.792,0.24,3.3,0.39);
    wall(s*7.56,z0,s*7.56,z,0.17);
  }
  let x0=-7.68;
  for(const cx of paneCenters.concat(7.68+w)){
    const x1=cx-w;
    box(room,m.bronze,(x0+x1)/2,1.65,z,x1-x0,3.3,0.24);
    box(room,m.wall,(x0+x1)/2,1.69,z-0.131,x1-x0-0.14,2.96,0.045);
    for(const h of [0.22,0.33,2.87])box(room,m.brass,(x0+x1)/2,h,z-0.173,x1-x0,0.028,0.033);
    x0=cx+w;
  }
  for(const cx of paneCenters){
    for(const [y,h] of [[0.309,0.622],[2.984,0.646]]){
      box(room,m.bronze,cx,y,z,w*2, h,0.24);
    }
    for(const s of [-1,1]){
      const inner=cx+s*w,outer=cx+s*0.912;
      const lip=0.132*s;
      const jamb=[[inner,z-0.12],[outer,back],[outer,15.02],[outer+lip,15.02],[outer+lip,back],[inner+lip,z-0.12]];
      slab(room,m.metal,jamb,1.64,2.13);
      for(const h of [0.82,2.47])edge(room,m.brass,[inner-0.018*s,z-0.12],[outer-0.018*s,back],h,0.032,0.032);
      const hood=box(room,m.wall,cx,1.64+s*0.971,z+span/2-0.062,2*w+0.023,0.135,span+0.165);
      hood.rotation.x=s*Math.atan2(0.239,span+0.12);
      box(room,m.metal,cx,1.64+s*0.849,14.937,1.878,0.14,0.167);
      box(room,m.trim,cx+s*(w+0.073),1.64,z-0.16,0.16,2.33,0.212);
      box(room,m.bronze,cx,1.64+s*1.102,z-0.174,2*w+0.12,0.175,0.198);
      box(room,m.brass,cx,1.64+s*1.024,z-0.171,2*w+0.11,0.042,0.204);
      box(room,m.amber,cx+s*(w+0.21),1.61,z-0.179,0.046,1.65,0.034);
    }
    box(room,m.bronze,cx,0.513,z-0.161,3.1,0.118,0.388);
  }
  const weave=(x,w,d,y,mat)=>{
    const a=0.51,c=7.96;
    slab(room,mat,[[x-w,c-d+a],[x-w+a,c-d],[x+w-a,c-d],[x+w,c-d+a],
      [x+w,c+d-a],[x+w-a,c+d],[x-w+a,c+d],[x-w,c+d-a]],y,0.004);
  };
  for(const [i,mat] of [m.ink,m.bronze,m.cream,m.rust,m.tile].entries()){
    const w=[0,0.061,0.137,0.173,0.256][i];
    weave(3.805,3.207-w,3.025-w,i*0.004+0.002,mat);
  }
  for(const side of [-1,1]){
    for(const k of [0.73,0.82]){
      box(room,m.bronze,k*side,0.006,2.21,0.033,0.012,4.41);
      box(room,m.brass,k*side,0.007,3.52,0.032,0.012,0.37);
    }
  }
}

function apartment(root,m,wall){
  const local=wallAt(home,wall);
  const room=quarters(m,local);
  viewport(m,room,local);
  for(const s of [-1,1]){
    box(room,m.bronze,s*1.117,1.27,-0.035,0.226,2.57,0.243);
    box(room,m.teal,s*1.082,1.405,-0.163,0.043,0.48,0.026);
    local(s*1.103,-0.054,s*7.68,-0.054,0.116);
    for(let j=0;j<3;j++){
      const x=s*(2.28+j*1.96);
      box(room,m.bronze,x,1.65,-0.04,1.82,2.82,0.073);
      box(room,m.metal,x,1.63,-0.085,1.67,2.48,0.037);
      for(const y of [0.73,2.48])box(room,m.rust,x,y,-0.118,1.65,0.111,0.065);
    }
  }
  plaque(room,m,'CREW QUARTERS',2.83,0,2.772,-0.112,Math.PI);
  root.add(place(batch(room),home));
  const track=place(group('Quarters entry'),home);
  root.add(track);
  const leaves=[-1,1].map(s=>{
    const leaf=group('Quarters sliding door');
    box(leaf,m.bronze,0,1.249,0,1.013,2.5,0.078);
    for(const side of [-1,1]){
      box(leaf,m.wall,0,1.235,0.044*side,0.923,2.28,0.025);
      for(const y of [0.51,1.58,1.69,1.8]){
        box(leaf,y===1.69?m.amber:m.brass,0,y,0.067*side,0.92,0.049,0.033).rotation.z=0.259*s;
      }
      box(leaf,m.rust,s*0.349,1.18,0.078*side,0.123,1.99,0.037);
    }
    const p=batch(leaf);track.add(p);p.position.z=0.115;return p;
  });
  const [x1,z1]=locate(home,-1,0.115),[x2,z2]=locate(home,1,0.115);
  const door={level:ringLevel,gap:{x1,z1,x2,z2,r:0.09},
    near(point){const [u,d]=relative(home,point);return Math.abs(u)<1.6&&Math.abs(d-0.115)<2.2;},
    move(t){leaves.forEach((o,i)=>{o.position.x=(i?1:-1)*(0.5+t*1.035);});}};
  door.move(0);return door;
}

export function rings(m,ground,wall,galleryWall){
  const root=group('Ring passage and quarters');
  root.rotation.y=-frame.angle;
  root.position.set(0,deck-frame.deck,-frame.radius);
  branches(root,m,wall);
  annuli(root,m,wall);
  buildSecondaryPorts(root,m,wall);
  const cargoPads=installCargoPads(root,m,wall);
  const freight=installFreight(root,m,wall);
  const door=apartment(root,m,wall),familyDoor=familyQuarters(root,m,wall);
  const windowControl=residentialWindows(root,m,wall);
  const express=expressCar(root,m,ground,wall);
  const launch=hangar(root,m,wall,galleryWall);
  return {root,express,door,familyDoor,windowControl,launch,freight,cargoPads};
}
