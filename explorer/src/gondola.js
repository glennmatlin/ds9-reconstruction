import {ExtrudeGeometry,Path,Shape,ShapeUtils,Vector2} from 'three';
import {bladePoint} from './blade-plan.js';
import {batch,box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';
import {gondolaPortCenters,gondolaPortOutline} from './gondola-ports.js';
import {gondolaDoor,gondolaFootprint,gondolaFront,gondolaPlan,gondolaRear} from './gondola-plan.js';

const ceiling=3.86;
const high=4.04;
const ark=9.70;
const archMouth=[[-2.18,0],[-2.18,2.57],[-1.87,3.03],[1.87,3.03],[2.18,2.57],[2.18,0]];
const ends=Object.freeze({left:-7.85,right:7.85,rearLeft:-11.80,rearRight:10.55});
const back=gondolaRear-gondolaFront;
const kits=new WeakMap();

function face(g,m,outline,x,depth,holes=[]){
  const vectors=poly=>poly.map(([t,y])=>new Vector2(-t,y));
  const shape=new Shape(vectors(outline));
  const exterior=ShapeUtils.isClockWise(shape.getPoints());
  for(const poly of holes){
    const points=vectors(poly);
    if(ShapeUtils.isClockWise(points)===exterior)points.reverse();
    shape.holes.push(new Path(points));
  }
  const geom=new ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  geom.rotateY(Math.PI/2);
  return put(g,geom,m,x,0,0);
}

function liner(g,m,a,b,y,h,d,offset=-d/2){
  const [x,z]=a,[u,t]=b,dx=u-x,dz=t-z,len=Math.hypot(dx,dz);
  const nx=-dz/len,nz=dx/len;
  if(x===0||u===0){
    const lo=offset-d/2,hi=offset+d/2;
    const corners=[[x+nx*lo,z+nz*lo],[u+nx*lo,t+nz*lo],[u+nx*hi,t+nz*hi],[x+nx*hi,z+nz*hi]];
    const cut=[];
    for(const [i,a] of corners.entries()){
      const b=corners[(i+1)%corners.length];
      if(a[0]>=0)cut.push(a);
      if(a[0]*b[0]<0)cut.push([0,a[1]+(b[1]-a[1])*a[0]/(a[0]-b[0])]);
    }
    return slab(g,m,cut,y,h);
  }
  const strip=box(g,m,(x+u)/2+nx*offset,y,(z+t)/2+nz*offset,len,h,d);
  strip.rotation.y=Math.atan2(-dz,dx);
  return strip;
}

function outline(left,right,top,bottom=0){
  return [[left,bottom],[right,bottom],[right,top],[left,top]];
}

function front(g,m,walls){
  const openings=gondolaPortCenters.map(t=>gondolaPortOutline(t).map(([z,y])=>[z,y-457.74]));
  face(g,m.wall,outline(ends.left,ends.right,ceiling),0,.155,openings);
  for(const [i,inner] of openings.entries()){
    const t0=gondolaPortCenters[i],mid=1.36;
    const surround=inner.map(([t,y])=>[t0+(t-t0)*1.186,mid+(y-mid)*1.21]);
    face(g,m.charcoal,surround,.149,.097,[inner]);
    const bezel=inner.map(([t,y])=>[t0+(t-t0)*1.088,mid+(y-mid)*1.095]);
    face(g,m.bronze,bezel,.244,.045,[inner]);
    box(g,m.trim,.320,.555,t0,.25,.124,1.920);
    for(const d of [-1,1]){
      box(g,m.bronze,.232,1.365,t0+d*1.083,.124,.978,.10);
      box(g,m.teal,.309,1.209,t0+d*1.084,.061,.156,.046);
    }
  }
  for(const [y,d] of [[.259,.192],[2.435,.160],[3.59,.204]])
    box(g,m.metal,d/2+.141,y,0,d,.197,ends.right-ends.left);
  for(const t of [-7.17,-2.49,2.49,7.17]){
    box(g,m.bronze,.124,2.624,t,.213,.582,.132);
    box(g,m.luminous,.249,2.614,t,.064,.387,.075);
  }
  walls.push([.17,ends.left,.17,ends.right,.103]);
}

function rear(g,m,walls){
  const {t,half,height}=gondolaDoor;
  const {rearLeft:a,rearRight:b}=ends;
  for(const [s,v] of [[a,t-half],[t+half,b]]){
    face(g,m.wall,outline(s,v,ceiling),back-.148,.148);
    lineRear(g,m,s,v,.278,.278);
    lineRear(g,m,s,v,3.459,.164);
    walls.push([back-.055,s,back-.055,v,.098]);
  }
  face(g,m.wall,outline(t-half,t+half,ceiling,height),back-.148,.148);
  box(g,m.bronze,back-.154,height+.106,t,.187,.212,2.65);
  box(g,m.luminous,back-.252,height+.097,t,.039,.057,2.07);
  for(const s of [-1,1]){
    box(g,m.charcoal,back-.153,1.438,t+s*(half+.083),.203,2.876,.166);
    box(g,m.amber,back-.271,2.126,t+s*(half+.078),.039,.346,.057);
  }
  box(g,m.metal,back-.049,-.018,t,.164,.044,2.388);
}

function lineRear(g,m,a,b,y,h){
  box(g,m.bronze,back-.173,y,(a+b)/2,.086,h,b-a);
}

function arch(g,m,walls){
  const outer=[[-11.80,0],...archMouth,[11.132,0],[11.132,ceiling],[-11.80,ceiling]];
  face(g,m.wall,outer,ark-.147,.294);
  const bronze=[
    [-2.390,0],...archMouth,[2.390,0],[2.390,2.64],[1.98,3.25],
    [-1.98,3.25],[-2.390,2.64],
  ];
  face(g,m.bronze,bronze,ark-.254,.508);
  for(const s of [-1,1]){
    box(g,m.charcoal,ark-.016,1.584,s*2.47,.554,.334,.254);
    box(g,m.teal,ark-.305,1.602,s*2.47,.055,.141,.145);
    box(g,m.amber,ark+.306,1.602,s*2.47,.055,.141,.145);
    box(g,m.metal,ark,3.356,s*3.665,.184,.266,2.690);
  }
  box(g,m.charcoal,ark+.159,3.557,0,.121,.369,3.901);
  const sign=group('Docking control arch plaque');
  sign.rotation.y=Math.PI/2;
  sign.position.x=ark+.232;
  g.add(sign);
  letters(sign,'DOCKING CONTROL',m.trim,3.412,3.557,.172,.012);
  walls.push([ark,-11.80,ark,-2.18,.145],[ark,2.18,ark,11.132,.145]);
}

function cover(g,m,walls){
  slab(g,m.deck,gondolaFootprint,-.071,.142);
  const roof=gondolaFootprint.map(([x,t])=>[x===back?x+.022:x,t]);
  slab(g,m.charcoal,roof,(high+ceiling)/2,high-ceiling);
  for(const [i,a] of gondolaFootprint.entries()){
    const b=gondolaFootprint[(i+1)%gondolaFootprint.length];
    if(i===4||i===10)continue;
    liner(g,m.wall,a,b,ceiling/2,ceiling,.153);
    liner(g,m.bronze,a,b,.214,.297,.072,.028);
    liner(g,m.metal,a,b,3.45,.178,.098,.043);
    liner(g,m.charcoal,a,b,3.65,.217,.25,.115);
    walls.push([...a,...b,.068]);
  }
  for(const x of [2.14,6.12,9.70,13.04,17.28]){
    box(g,m.bronze,x,3.749,0,.342,.221,x<3?15.33:18.92);
    for(const t of [-4.25,0,4.25]){
      box(g,m.luminous,x,3.62,t,.165,.041,2.92);
      box(g,m.metal,x,3.653,t+1.57,.242,.083,.164);
    }
  }
  for(const [a,b] of [[[.55,1.61],[9.6,1.61]],[[.55,-1.62],[9.6,-1.62]],[[11.7,-3.18],[18.2,-9.04]]])
    liner(g,m.cream,a,b,.0025,.005,.063,0);
}

function cabinet(g,m,walls){
  const x=14.35,z=7.63;
  const shape=[[-1.53,-1.15],[1.22,-1.15],[1.62,-.78],[1.62,1.15],[-1.53,1.15]]
    .map(([u,t])=>[x+u,z+t]);
  slab(g,m.charcoal,shape,1.32,2.64);
  slab(g,m.bronze,shape,2.695,.11);
  box(g,m.metal,x,1.452,z-1.159,2.91,2.361,.125);
  for(const u of [-.92,0,.92]){
    box(g,m.charcoal,x+u,1.548,z-1.235,.856,1.924,.063);
    box(g,m.wall,x+u,1.530,z-1.281,.750,1.817,.047);
    box(g,m.bronze,x+u+.22,1.505,z-1.319,.061,.34,.04);
    for(let i=0;i<4;i++)box(g,m.charcoal,x+u,2.098-i*.084,z-1.315,.54,.029,.021);
  }
  for(const [i,a] of shape.entries())walls.push([...a,...shape[(i+1)%shape.length],.07]);
}

function console(g,m,walls,s){
  const x=5.09,z=s*3.87,angle=-s*.298;
  const unit=group(s<0?'Tracking station':'Docking control station');
  unit.position.set(x,0,z);unit.rotation.y=angle;g.add(unit);
  const footprint=[[-.64,-1.26],[.57,-1.26],[.76,-1.07],[.76,1.07],
    [.57,1.26],[-.64,1.26],[-.79,1.11],[-.79,-1.11]];
  slab(unit,m.charcoal,footprint,.426,.852);
  slab(unit,m.bronze,footprint,.895,.123);
  box(unit,m.metal,.31,.974,0,.705,.142,2.52);
  box(unit,m.charcoal,.805,.452,0,.097,.387,2.10);
  box(unit,m.teal,.859,.471,0,.023,.064,1.723);

  const screen=group('Canted docking readout');
  screen.position.set(-.285,1.097,0);screen.rotation.z=-.27;unit.add(screen);
  box(screen,m.charcoal,0,0,0,.756,.285,2.399);
  box(screen,m.glassDark,-.014,.156,0,.641,.050,2.248);
  for(let i=0;i<9;i++){
    const a=(i-4)*.226;
    box(screen,i===3?m.amber:m.teal,-.123,.186,a,.169+.033*(i%4),.014,.157);
    box(screen,m.trim,.157,.186,a,.082,.013,.093);
  }
  for(const a of [-.81,.81]){
    box(unit,m.charcoal,.198,1.066,a,.338,.069,.636);
    for(let k=0;k<3;k++)box(unit,k===1?m.amber:m.teal,.207,1.11,a+(k-1)*.168,.171,.024,.115);
  }
  const c=Math.cos(angle),d=Math.sin(angle);
  const points=footprint.map(([u,t])=>[x+c*u+d*t,z-d*u+c*t]);
  for(const [i,a] of points.entries())walls.push([...a,...points[(i+1)%points.length],.104]);
}

function rails(g,m,walls){
  for(const s of [-1,1]){
    const a=[2.59,s*1.76],corner=[2.59,s*6.81],b=[1.83,s*7.63];
    for(const [u,v] of [[a,corner],[corner,b]]){
      liner(g,m.charcoal,u,v,.981,.123,.149,0);
      liner(g,m.metal,u,v,.433,.061,.071,0);
      walls.push([...u,...v,.078]);
    }
    for(const [x,z] of [a,[2.59,s*4.31],corner,b]){
      box(g,m.bronze,x,.472,z,.146,.944,.145);
      box(g,m.metal,x,.044,z,.263,.088,.274);
    }
  }
}

function fitting(m){
  const g=group('Docking gondola fitted cabin'),walls=[];
  cover(g,m,walls);
  front(g,m,walls);
  rear(g,m,walls);
  arch(g,m,walls);
  cabinet(g,m,walls);
  rails(g,m,walls);
  for(const s of [-1,1])console(g,m,walls,s);
  const chunks=g.children.filter(o=>o.name.includes('station')||o.name.includes('plaque'));
  for(const child of chunks)g.remove(child);
  const mesh=batch(g);
  for(const chunk of chunks){
    const part=batch(chunk);
    part.position.copy(chunk.position);
    part.quaternion.copy(chunk.quaternion);
    mesh.add(part);
  }
  return {mesh,walls};
}

export function buildGondola(floor,m,wall,area){
  const plan=gondolaPlan(area);
  if(!plan)return;
  if(!kits.has(m))kits.set(m,fitting(m));
  const {mesh,walls}=kits.get(m);
  const root=mesh.clone();
  root.name=plan.name;
  const [x,z]=bladePoint(area,gondolaFront,0);
  root.position.set(x,0,z);
  root.rotation.y=area.tip.axis.angle;
  floor.add(root);
  for(const [a,b,c,d,r] of walls)wall(...bladePoint(area,gondolaFront+a,b),...bladePoint(area,gondolaFront+c,d),r);
  return root;
}
