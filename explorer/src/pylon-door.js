import * as T from 'three';
import {batch,box,group,put} from './parts.js';
import {letters} from './fronts.js';

const halfWidth=2.7;
const partHeight=3.40;
const radius=1.16;
const center=1.10;
const toe=.135;
const faceZ=.31;
const leafTravel=1.232;
const templates=new WeakMap();
const toeAngle=Math.asin((toe-center)/radius);
const boltGeometry=new T.CylinderGeometry(.026,.029,.019,8).rotateX(Math.PI/2);
const rollerGeometry=new T.CylinderGeometry(.076,.089,.063,16).rotateX(Math.PI/2);

function shape(g,m,points,z,depth){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return put(g,new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false}),m,0,0,z);
}

function polar(r,t){
  return [Math.cos(t)*r,center+Math.sin(t)*r];
}

function arc(r,start,end,count){
  return Array.from({length:count+1},(_,i)=>polar(r,start+(end-start)*i/count));
}

function aperture(r){
  const points=arc(r,Math.PI-toeAngle,toeAngle,64);
  return [[points[0][0],0],...points,[points.at(-1)[0],0]];
}

function ringBand(g,m,inner,outer,z,depth,from=toeAngle,to=Math.PI-toeAngle){
  const points=[...arc(inner,from,to,48),...arc(outer,to,from,48)];
  shape(g,m,points,z,depth);
}

function plate(g,m,x,y,z,w,h,trim,depth){
  const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2;
  return shape(g,m,[[x0+trim,y0],[x1-trim,y0],[x1,y0+trim],[x1,y1-trim],
    [x1-trim,y1],[x0+trim,y1],[x0,y1-trim],[x0,y0+trim]],z,depth);
}

function bar(g,m,a,b,z,width,depth){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const o=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,Math.hypot(dx,dy),width,depth);
  o.rotation.z=Math.atan2(dy,dx);
}

function partition(g,m){
  const cut=aperture(radius);
  const shield=[[-halfWidth,0],...cut,[halfWidth,0],[halfWidth,partHeight],[-halfWidth,partHeight]];
  for(const sign of [-1,1]){
    shape(g,m.wall,shield,sign<0?-faceZ-.101:faceZ-.014,.115);
  }
  for(const s of [-1,1]){
    box(g,m.charcoal,s*2.603,partHeight/2,0,.194,partHeight,.818);
    box(g,m.rust,s*2.638,1.443,0,.102,2.688,.848);
    plate(g,m.charcoal,s*2.277,1.853,-.416,.40,1.65,.066,.039);
    plate(g,m.charcoal,s*2.277,1.853,.383,.40,1.65,.066,.039);
    const endX=s*2.468;
    box(g,m.bronze,endX,1.171,0,.118,2.34,.250);
    for(const y of [.227,2.197]){
      box(g,m.charcoal,s*2.336,y,0,.204,.153,.244);
      box(g,m.metal,s*2.348,y,0,.102,.096,.265);
    }
  }
  // In the cavity, the top guide floats beyond the pressure leaf and the
  // bottom guide is recessed entirely below the finished deck.
  box(g,m.charcoal,0,2.430,0,5.11,.29,.721);
  box(g,m.metal,0,2.319,-.114,4.94,.047,.078);
  box(g,m.metal,0,2.319,.114,4.94,.047,.078);
  box(g,m.charcoal,0,-.070,0,5.38,.14,.817);
  for(const face of [-1,1])box(g,m.metal,0,-.014,face*.152,5.31,.026,.046);
}

function callPanel(g,m,x){
  plate(g,m.charcoal,x,1.399,.436,.465,.823,.074,.056);
  plate(g,m.metal,x,1.414,.492,.393,.714,.061,.022);
  plate(g,m.glassDark,x,1.565,.519,.302,.285,.038,.010);
  for(let i=0;i<5;i++){
    box(g,i%2===0?m.teal:m.amber,x-.051,1.666-i*.038,.530,
      i%3?.103:.139,.013,.012);
    box(g,m.metal,x+.094,1.666-i*.038,.530,.047,.010,.016);
  }
  put(g,new T.CylinderGeometry(.068,.074,.03,16).rotateX(Math.PI/2),
    m.charcoal,x,1.253,.531);
  put(g,new T.CylinderGeometry(.043,.045,.023,16).rotateX(Math.PI/2),
    m.amber,x,1.253,.553);
  for(const y of [1.11,1.72])for(const sign of [-1,1])put(g,boltGeometry,m.charcoal,
    x+sign*.145,y,.516);
}

function bezel(m,flipped,title){
  const g=group('Pylon gate frame',flipped?180:0);
  const toeX=polar(radius,toeAngle)[0];
  ringBand(g,m.charcoal,radius,1.390,.414,.127);
  ringBand(g,m.bronze,1.20,1.367,.530,.052);
  ringBand(g,m.brass,1.186,1.219,.566,.025);
  ringBand(g,m.metal,1.338,1.374,.565,.022);
  for(const sign of [-1,1]){
    // Flared service pockets are set behind each bronzed outer shoulder.
    shape(g,m.rust,[[sign*1.372,.091],[sign*1.925,.091],[sign*2.032,.322],
      [sign*2.067,2.353],[sign*1.842,2.612],[sign*1.346,2.331],
      [sign*1.561,1.997],[sign*1.588,.883]],.421,.024);
    plate(g,m.metal,sign*1.815,1.841,.446,.212,1.083,.064,.028);
    for(let i=0;i<7;i++)box(g,m.charcoal,sign*1.815,1.519+i*.106,.478,.087,.021,.022);
    box(g,m.charcoal,sign*(toeX+.112),.078,.475,.224,.156,.189);
    box(g,m.bronze,sign*(toeX+.123),.082,.569,.205,.155,.028);
    for(const [a,b] of [[1.08,1.47],[2.05,2.29]]){
      bar(g,m.brass,[sign*a,.288],[sign*b,.288],.459,.057,.032);
    }
  }
  for(let i=0;i<16;i++){
    const angle=toeAngle+.08+i*(Math.PI-2*toeAngle-.16)/15;
    const [x,y]=polar(1.302,angle);
    put(g,boltGeometry,i%4===0?m.brass:m.charcoal,x,y,.591);
  }
  for(const angle of [.38,Math.PI-.38,Math.PI+.61,-.61]){
    const [x,y]=polar(1.385,angle);
    const tab=box(g,m.charcoal,x,y,.552,.172,.253,.148);
    tab.rotation.z=angle-Math.PI/2;
    put(g,rollerGeometry,m.metal,x,y,.647);
    put(g,boltGeometry,m.rust,x,y,.684);
  }
  callPanel(g,m,flipped?-2.16:2.16);
  plate(g,m.charcoal,0,2.87,.425,2.55,.389,.098,.053);
  plate(g,m.glassDark,0,2.87,.478,2.40,.320,.074,.015);
  letters(g,title,m.trim,2.02,2.887,.139,.498);
  return g;
}

function leafSkin(g,m,sign,faceSign){
  const front=group('Transfer leaf cladding',faceSign<0?180:0);
  g.add(front);
  const direction=sign*faceSign;
  const inset=arc(1.079,-.957,Math.PI/2,24)
    .filter(([x])=>x>.047).map(([x,y])=>[direction*x,y]);
  shape(front,m.bronze,[[direction*.045,.132],...inset,[direction*.045,2.155]],.091,.024);
  const half=1.02;
  const rail=[[direction*.149,.576],[direction*.382,.589],[direction*.914,1.49],
    [direction*.860,1.642],[direction*.709,1.622],[direction*.194,.915]];
  shape(front,m.rust,rail,.118,.036);
  bar(front,m.metal,[direction*.240,.762],[direction*.753,1.511],.155,.050,.024);
  ringBand(front,m.charcoal,1.093,1.125,.105,.026,
    direction>0?-.92:Math.PI/2+.049,direction>0?Math.PI/2-.049:Math.PI+.92);
  // The teeth run around the assembled 2.32 m pressure wheel. The two
  // moving halves park inside the existing side pockets, clear of the belts.
  for(let i=0;i<13;i++){
    const a=-.87+i*.194,t=direction>0?a:Math.PI-a;
    bar(front,i%4===0?m.metal:m.rust,polar(1.135,t),polar(1.195,t),.157,.041,.032);
  }
  for(const a of [-.45,.20,.82]){
    const [r,y]=polar(half,a);
    put(front,boltGeometry,m.brass,direction*r,y,.127);
  }
  plate(front,m.charcoal,direction*.236,1.086,.131,.304,.336,.064,.026);
  plate(front,m.rust,direction*.227,1.096,.159,.242,.273,.048,.012);
  bar(front,m.amber,[direction*.176,1.109],[direction*.288,1.111],.176,.022,.009);
  for(const y of [.215,1.995])bar(front,m.brass,[direction*.062,y],[direction*.216,y],.119,.049,.018);
}

function leaf(m,sign){
  const half=group(sign<0?'Port rolling pressure leaf':'Starboard rolling pressure leaf');
  const trace=arc(radius,toeAngle,Math.PI/2,32);
  const rim=[...trace.map(([x,y])=>[x*sign,y]),
    [0,0],[trace[0][0]*sign,0]];
  shape(half,m.charcoal,rim,-.087,.174);
  box(half,m.charcoal,sign*.018,1.13,0,.036,2.26,.185);
  leafSkin(half,m,sign,1);
  leafSkin(half,m,sign,-1);
  return batch(half);
}

function telltale(g,m,sign){
  const stand=group('Transfer pressure telltales',sign<0?180:0);
  g.add(stand);
  box(stand,m.charcoal,0,2.659,.440,.24,.103,.036);
  const locked=box(stand,m.red,0,2.659,.463,.153,.034,.017);
  const cleared=box(stand,m.teal,0,2.659,.463,.153,.034,.017);
  return {locked,cleared};
}

function gateTemplate(m,title){
  if(!templates.has(m))templates.set(m,{leaves:[leaf(m,-1),leaf(m,1)],frames:new Map()});
  const {leaves,frames}=templates.get(m);
  if(!frames.has(title)){
    const fixed=group('Pressure gate partition and frame');
    partition(fixed,m);
    fixed.add(bezel(m,false,title),bezel(m,true,title));
    frames.set(title,batch(fixed));
  }
  return {frame:frames.get(title).clone(),leaves:leaves.map(part=>part.clone())};
}

// The local Technical Manual and passenger passage supply the nominal
// diameter, segmented gate leaf vocabulary and service finishes. The twin
// sliding pockets and small flush toe relief adapt this opening for visitors.
export function pressureGate(root,m,wall,level,depth,divider=false){
  const gate=group(divider?'Pylon compartment divider':'Pylon passenger transfer gate');
  gate.position.z=depth;
  root.add(gate);
  const {frame,leaves}=gateTemplate(m,divider?'COMPARTMENT DIVIDER':'PRESSURE TRANSFER');
  gate.add(frame);
  const signals=[telltale(gate,m,-1),telltale(gate,m,1)];
  gate.add(...leaves);
  for(const sign of [-1,1]){
    // Both roller banks stand proud of the partition. Keep the approach
    // outside the hardware, including at an oblique walking angle.
    const edge=sign*.706;
    for(const side of [-1,1]){
      const z=depth+side*.69;
      wall(edge,z,sign*halfWidth,z,.065);
    }
    wall(edge,depth-.69,edge,depth+.69,.065);
  }
  const gap={x1:-.706,z1:depth,x2:.706,z2:depth,r:.077};
  function move(t){
    const fraction=T.MathUtils.clamp(t,0,1);
    leaves.forEach((part,i)=>{part.position.x=(2*i-1)*leafTravel*fraction;});
    for(const {locked,cleared} of signals){
      locked.visible=fraction!==1;
      cleared.visible=fraction===1;
    }
  }
  move(0);
  return {
    level,gap,
    near:([x,z])=>Math.abs(x)<1.57&&Math.abs(z-depth)<2.07,
    move,
  };
}
