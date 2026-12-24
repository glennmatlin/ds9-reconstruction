import {cafeTransporter} from './cafe-transporter.js';
import {wallAt} from './rings.js';
import {group,box,slab,batch,rad} from './parts.js';
import {panel,strut,stripe,placard} from './promenade-parts.js';
import {lintel,shopWindow,galleryFin} from './arcade-bays.js';
import {lines} from './pylon-layout.js';
import {cutBridgeFacades} from './upper-bridges.js';
import {deliveryLinks} from './delivery-links.js';
import {sectorGate,splitSectorFloor} from './sector-gate.js';
import {mainRadius,insideEdge,outsideEdge,west,east,westRun,eastRun,rooms,publicPads,halls,portals,mallPoint} from './promenade-plan.js';

const crown=6.93;
const lifts=lines.map(l=>l.door);
const ringPads=publicPads.slice(1);
const openings=[...rooms,...ringPads,...halls,...lifts,...deliveryLinks];
const covers=(p,a,b)=>p.lo<=a+.00001&&p.hi>=b-.00001;
const bands=[west,...openings.flatMap(p=>[p.lo,p.hi]),east].sort((a,b)=>a-b);
const segments=[];
for(let k=1;k<bands.length;k++){
  const lo=bands[k-1],hi=bands[k];
  const n=openings.some(p=>covers(p,lo,hi))?1:Math.ceil((hi-lo)/4.5);
  for(let j=0;j<n;j++)segments.push([lo+(hi-lo)*j/n,lo+(hi-lo)*(j+1)/n]);
}
export function publicLights(){
  const lamps=[];
  for(const [a,b] of segments){
    const t=(a+b)/2;
    const [x,z]=mallPoint(t),[u,v]=mallPoint(a);
    lamps.push([x,4.55,z,t<134?0xffdfbf:t<254?0xc3e8ff:0xffceb3,67,10.81]);
    if(b-a>3.3)lamps.push([u,3.03,v,0xffdcab,24,7.2]);
  }
  for(const [x,z] of [[-18.61,-4.5],[-20.03,-8.05],[17.74,-5.17],[20.99,-10.7],[25.73,-12.69],[31.45,-13.57]])
    lamps.push([x,2.65,z,0xffd5a5,18,5.24]);
  for(const {center:[x,z]} of publicPads)lamps.push([x,2.64,z,0xfff0d7,26,5.18]);
  return lamps;
}

// The short returns start on the original edges of the airlock and
// Replimat frontage. Each bend shares its vertices with the collision plan.
function passage(root,m,wall,points,inner,sign){
  const g=group(sign+' approach');
  slab(g,m.tile,points,-.081,.162);slab(g,m.charcoal,points,3.19,.16);
  for(let i=1;i<points.length;i++)if(i!==inner+1&&points[i-1]!==publicPads[0].boundary[0]){
    const a=points[i-1],b=points[i];
    wall(...a,...b,.165);
    strut(g,m.wall,a,b,1.56,3.14,.175);
    strut(g,m.charcoal,a,b,.22,.44,.225);
    for(const y of [.42,2.65])strut(g,y<1?m.brass:m.luminous,a,b,y,.041,.245);
    strut(g,m.bronze,a,b,2.89,.37,.264);
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.47);
    for(let j=0;j<=count;j++){
      const u=j/count;
      const x=a[0]+u*(b[0]-a[0]),z=a[1]+u*(b[1]-a[1]);
      const rib=box(g,m.metal,x,1.55,z,.126,3.12,.244);
      rib.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
    }
  }
  const frame=(a,b,name,reverse,inside)=>{
    const towards=(a[1]-b[1])*(inside[0]-a[0])+(b[0]-a[0])*(inside[1]-a[1]);
    const [door,w]=panel(g,name,...(towards>0?[a,b]:[b,a]));
    const gap=Math.min(w-.19,3.12);
    for(const s of [-1,1]){
      const span=(w-gap)*.5;
      box(door,m.rust,s*(w+gap)/4,1.54,0,span,3.09,.241);
      box(door,m.brass,s*(gap/2+.02),1.34,0,.052,2.68,.272);
      for(const side of [-1,1])stripe(door,m.bronze,s*gap/2,2.03,s*(gap/2-.225),2.51,side*.135,.094);
    }
    box(door,m.charcoal,0,2.805,0,gap, .64,.29);
    placard(door,m,name,Math.min(2.73,w-.08),2.81,.167,m.teal);
    const back=group(name+' reverse');back.rotation.y=Math.PI;door.add(back);
    placard(back,m,reverse,Math.min(2.73,w-.08),2.81,.167);
    const [x,z]=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    for(const p of [a,b])wall(...p,x+(p[0]-x)*gap/w,z+(p[1]-z)*gap/w,.114);
  };
  const arrival=sign==='SCHOOL'?'AIRLOCK':'REPLIMAT';
  frame(points[0],points.at(-1),arrival,sign,points[1]);
  const u=points[inner],v=points[inner+1];
  frame(u,v,sign,'PROMENADE',points[inner-1]);
  strut(g,m.wall,u,v,5.02,3.92,.18);
  for(const y of [3.35,4.71,6.6])strut(g,m.bronze,u,v,y,.195,.224);
  root.add(batch(g));
}
function floorBay(g,m,left,right){
  // The two frontages can have different doorway widths. Project each
  // split chord onto its actual threshold to keep the floor continuous.
  const inner=[...deliveryLinks,...ringPads].find(p=>covers(p,left,right));
  const outer=inner&&rooms.find(p=>p.side>0&&covers(p,left,right));
  const at=(bearing,radius)=>{
    const link=radius===insideEdge?inner:radius===outsideEdge?outer:null;
    return mallPoint(bearing,link?
      radius*Math.cos((link.hi-link.bearing)*rad)/Math.cos((bearing-link.bearing)*rad):radius);
  };
  const sector=portals.find(b=>b>=left-.093&&b<=right+.093);
  const [x,z]=sector===undefined?[0,0]:mallPoint(sector);
  const slot={x,z,angle:-Math.PI/2-sector*rad};
  const band=(r1,r2,mat,h,t)=>{
    const rim=[at(left,r1),at(right,r1),at(right,r2),at(left,r2)];
    const pieces=sector!==undefined&&h<.03?splitSectorFloor(rim,slot):[rim];
    for(const piece of pieces)slab(g,mat,piece,h,t);
  };
  band(insideEdge,outsideEdge,m.deck,-.085,.17);
  band(insideEdge,outsideEdge,m.charcoal,crown+.06,.12);
  band(mainRadius-1.73,mainRadius+1.73,m.tile,.003,.006);
  for(const s of [-1,1]){
    const r=mainRadius+s*1.65;
    band(r-.075,r+.075,m.ink,.008,.006);
    band(r-.021,r+.021,m.brass,.014,.006);
  }
  const atLift=lifts.some(door=>covers(door,left,right));
  const n=Math.max(1,Math.round((right-left)*1.57));
  for(let i=0;i<n;i++){
    if(sector!==undefined&&Math.abs(left+(right-left)*i/n-sector)<.10)continue;
    const chord=radius=>{
      const a=at(left,radius),b=at(right,radius);
      return a.map((x,j)=>x+(b[j]-x)*i/n);
    };
    // The trim normally laps its neighbours by 2 mm at each end.
    // Leave a 1 cm reveal at a moving cabin without moving the sill.
    const start=chord(insideEdge),end=chord(outsideEdge);
    if(atLift){
      const length=Math.hypot(end[0]-start[0],end[1]-start[1]);
      for(let k=0;k<2;k++)start[k]+=(end[k]-start[k])*.012/length;
    }
    strut(g,m.ink,start,end,.009,.005,.02);
  }
  for(const t of [left,(left+right)/2]){
    const r=(right-left)*rad*mainRadius;
    const [beam]=panel(g,'Ceiling crosspiece',mallPoint(t,insideEdge),mallPoint(t,outsideEdge));
    box(beam,m.bronze,0,6.61,0,6.51,.55,.19);
    box(beam,m.brass,0,6.29,0,4.08,.09,.11);
    const w=.38*r;
    for(const s of [-1,1]){
      const station=group('Frosted overhead');
      g.add(station);const angle=t+(right-left)/4,[x,z]=mallPoint(angle,mainRadius+s*.73);
      station.position.set(x,6.73,z);station.rotation.y=-angle*rad;
      box(station,m.metal,0,0,0,w,.21,1.27);
      box(station,m.luminous,0,-.112,0,w-.15,.05,.87);
      for(let j=-2;j<=2;j++)box(station,m.bronze,j*w/5,-.168,0,.038,.06,1.12);
    }
  }
}

// First and second levels use the same structural pitch. The upper bays
// here are enclosed above a street wall, separate from the working gallery.
function bayWall(g,m,wall,left,right,inside,n,tenant){
  const radius=inside?insideEdge:outsideEdge;
  const a=mallPoint(inside?right:left,radius),b=mallPoint(inside?left:right,radius);
  const [section,w]=panel(g,'Arcade wall',a,b);
  const y=3.37;
  if(!tenant){
    wall(...a,...b,.286);
    box(section,m.wall,0,1.67,-.088,w+.02,3.36,.194);
    const fronts=Math.max(1,Math.round(w/4.1));
    const step=w/fronts;
    for(let j=0;j<fronts;j++){
      const f=group('Shop bay');f.position.x=(j+.5)*step-w/2;section.add(f);
      const variant=(n*13+j*7+Number(inside)*29)%97;
      const type=variant%5;
      const wide=Math.min(3.6,step-.22);
      box(f,m.bronze,0,1.51,.019,wide,2.91,.069);
      box(f,type===1?m.metal:m.charcoal,0,1.47,.066,wide-.14,2.65,.07);
      box(f,type>1?m.glassDark:m.wall,0,1.59,.121,wide-.27,2.12,.066);
      const accent=type===3?m.teal:m.amber;
      if(type<2){
        lintel(f,m,wide,false);
        for(const s of [-1,1]){
          box(f,m.rust,s*.488,1.25,.179,.953,2.48,.069);
          box(f,m.bronze,s*.485,1.28,.211,.808,2.28,.057);
          stripe(f,m.brass,s*.074,1.26,s*.82,1.83,.257,.064);
          stripe(f,m.ink,s*.11,1.18,s*.85,1.73,.26,.106);
          box(f,m.charcoal,s*.992,1.23,.19,.08,2.48,.17);
          box(f,accent,s*.982,1.85,.283,.036,.452,.025);
        }
      }else{
        box(f,m.brass,0,.61,.208,wide-.11,.082,.195);
        for(const s of [-1,1]){
          stripe(f,m.bronze,s*(wide/2-.13),1.95,s*(wide/2-.66),2.66,.179,.142);
          box(f,m.metal,s*wide*.27,1.54,.21,.055,2.13,.071);
        }
        if(type===4||type===2)shopWindow(f,m,wide,variant);
        else for(let k=0;k<3;k++)box(f,k===1?accent:m.bronze,0,.86+k*.103,.176,wide*.46,.026,.041);
      }
      if(type>=2)box(f,accent,0,2.829,.112,wide*.57,.087,.089);
      box(f,m.metal,-step/2,1.68,.151,.214,3.36,.321);
      box(f,m.brass,-step/2,1.93,.317,.065,1.87,.032);
    }
  }
  box(section,m.bronze,0,y,-.01,w+.008,.27,1.22);
  box(section,m.amber,0,y-.06,.607,w,.044,.034);
  box(section,m.wall,0,5.2,-.124,w+.04,3.63,.248);
  box(section,m.charcoal,0,5.05,.06,w-.174,2.63,.16);
  box(section,m.glassDark,0,5.06,.14,w-.334,2.36,.09);
  for(const h of [3.64,4.43,6.46])box(section,h===4.43?m.brass:m.metal,0,h,.375,w+.031,.073,.19);
  const fins=Math.ceil(w/.89);
  for(let i=0;i<fins;i++){
    const x=w*(i/fins-.5);
    box(section,m.bronze,x,4.01,.36,.085,.93,.1);
    if(i%3===0)box(section,m.bronze,x,5.25,.173,.132,3.48,.24);
  }
  box(section,m.cream,0,6.72,.057,w,.106,.754);
  const supports=Math.max(1,Math.round(w/3.9));
  for(let i=0;i<supports;i++){
    const x=w*(i/supports-.5);
    galleryFin(section,m,x);
    for(const s of [-1,1]){
      const span=w/supports/2;
      stripe(section,m.wall,x,4.2,x+s*.429,6.41,.247,.244);
      stripe(section,m.bronze,x+s*.042,4.28,x+s*.481,6.415,.269,.051);
      if(span>1.51)stripe(section,m.metal,x+s*.63,6.36,x+s*(span-.134),5.79,.201,.112);
    }
  }
}
function gate(g,m,wall,moving,t,i){
  const [portal]=panel(g,'Pressure arch '+i,mallPoint(t,insideEdge),mallPoint(t,outsideEdge));
  for(const s of [-1,1]){
    const x=s*2.956;
    box(portal,m.rust,x,5.469,0,.674,2.89,.62);
    for(const q of [-1,1]){
      stripe(portal,m.metal,x-.37*s,3.06,s*1.37,4.518,q*.469,.321);
      stripe(portal,m.amber,x-.46*s,3.055,s*1.30,4.486,q*.508,.056);
    }
  }
  box(portal,m.bronze,0,5.69,0,5.489,2.38,.41);
  for(const sign of [-1,1]){
    const face=group('Area sign');face.rotation.y=sign>0?0:Math.PI;portal.add(face);
    placard(face,m,'ARC '+(1+(i+(sign>0?0:1))%3),2.45,4.84,.227);
    for(let j=0;j<=5;j++)box(face,m.metal,0,5.27+.186*j,.277,4.8-.29*j,.041,.135);
  }
  return sectorGate(portal,m,wall,moving,i);
}

export function concourse(root,m,wall,roomDoors=[]){
  passage(root,m,wall,westRun,3,'SCHOOL');
  passage(root,m,wall,eastRun,5,'MARKET');
  for(const site of publicPads){
    const room=cafeTransporter(m,wallAt(site,wall),site.number);
    room.name=site.name;
    room.position.set(site.x,0,site.z);
    room.rotation.y=site.angle;
    root.add(room);
  }
  const hall=group('Promenade circuit');
  for(let i=0;i<segments.length;i+=6){
    const portion=group('Public arcade '+(i/6+1));
    segments.slice(i,i+6).forEach(([a,b],j)=>{
      floorBay(portion,m,a,b);
      const room=rooms.find(s=>covers(s,a,b));
      const delivery=deliveryLinks.some(p=>covers(p,a,b));
      bayWall(portion,m,wall,a,b,true,i+j,delivery||room?.side<0||ringPads.some(p=>covers(p,a,b))||lifts.some(p=>covers(p,a,b)));
      if(!halls.some(p=>covers(p,a,b)))bayWall(portion,m,wall,a,b,false,i+j,room?.side>0);
    });
    cutBridgeFacades(portion,segments[i][0],segments[Math.min(i+5,segments.length-1)][1]);
    hall.add(batch(portion));
  }
  const arches=group('Promenade sector gates');
  const moving=group('Rolling Promenade sector gates');
  portals.forEach((t,i)=>roomDoors.push(gate(arches,m,wall,moving,t,i)));
  hall.add(batch(arches),moving);
  root.add(hall);
}
