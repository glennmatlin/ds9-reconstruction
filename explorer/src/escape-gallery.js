import {batch,box,group} from './parts.js';
import {letters} from './fronts.js';
import {buildAsrv} from './asrv.js';
import {buildLifeboat} from './lifeboat.js';

const roof=2.80,entryOverlap=.010;
const interfaceY={habitat:-1.70,lower:-1.28,docking:-.65};
const portal=.720;
const displayInside=.848,displayOutside=1.433;
const seatRadius=.061;
const craftKits=new WeakMap();
const between=(a,b)=>(a+b)/2;

function bulkhead(g,m,wall,x,z0,z1,y0=0,y1=2.76){
  if(z1-z0<.001)return;
  box(g,m,x-.062,between(y0,y1),between(z0,z1),.124,y1-y0,z1-z0);
  if(wall)wall(x-.061,z0,x-.061,z1,.073);
}

function bench(g,m,wall,bank,side){
  const {gallery,face,width,gate}=bank;
  const z=side*(width-.486),a=z-.329,b=z+.329;
  if(gate[0]<b+.25&&gate[1]>a-.25)return;
  const x=between(gallery,face),w=Math.min(1.69,face-gallery-.380);
  box(g,m.charcoal,x,.188,z,w-.066,.368,.590);
  box(g,m.metal,x,.436,z,w,.142,.637);
  const pads=w>1.44?3:2;
  for(let i=0;i<pads;i++){
    const at=x+w*((i+.5)/pads-.5);
    box(g,bank.kind==='habitat'?m.rust:m.wall,at,.519,z-side*.045,w/pads-.064,.096,.491);
    box(g,m.charcoal,at,.833,z+side*.226,w/pads-.061,.607,.101).rotation.x=side*.124;
    box(g,m.bronze,at,.852,z+side*.174,w/pads-.116,.469,.063).rotation.x=side*.124;
  }
  for(const s of [-1,1]){
    box(g,m.metal,x+s*(w*.5-.038),.679,z,.061,.311,.595);
  }
  const left=x-w/2,right=x+w/2;
  wall(left,a,right,a,seatRadius);wall(right,a,right,b,seatRadius);
  wall(right,b,left,b,seatRadius);wall(left,b,left,a,seatRadius);
}

function hall(g,m,wall,bank){
  const {gallery,face,width}=bank,length=face-gallery;
  const span=2*width, from=gallery-entryOverlap,mid=between(from,face);
  box(g,m.deck,mid,-.081,0,face-from,.162,span);
  box(g,m.charcoal,mid,roof-.075,0,face-from,.150,span);
  for(const side of [-1,1]){
    const z=side*(width-.063);
    box(g,m.wall,mid,1.328,z,face-from,2.656,.126);
    box(g,m.charcoal,mid,.238,side*(width-.140),face-from,.369,.060);
    box(g,m.bronze,mid,1.189,side*(width-.142),face-from,.048,.057);
    box(g,m.metal,mid,2.429,side*(width-.143),face-from,.119,.064);
    wall(from,z,face,z,.098);
    bench(g,m,wall,bank,side);
  }
  const x=gallery+Math.min(.405,length*.24);
  box(g,m.charcoal,x,2.547,0,.144,.208,span-.27);
  box(g,m.bronze,x,2.432,0,.104,.037,span-.42);
  box(g,m.luminous,x,2.405,0,.079,.016,span-.62);
  box(g,m.metal,face-.382,2.571,0,.293,.157,span-.280);
  box(g,m.luminous,face-.386,2.478,0,.168,.023,span-.43);
  for(const v of [.30,.57]){
    box(g,v<.4?m.brass:m.ink,gallery+length*v,.003,0,.041,.006,span-.44);
  }
}

function liner(g,m,bank,t){
  const {face,podX,half,kind}=bank;
  const upper=kind==='upper',end=podX+half;
  const low=upper?.93-half:interfaceY[kind],high=upper?.93+half:2.714;
  const x=between(face,end),depth=end-face;
  const light=upper?m.metal:m.charcoal;

  for(const s of [-1,1]){
    const z=t+s*(half+.044);
    box(g,light,x,between(low,high),z,depth,high-low,.088);
    box(g,m.bronze,x,2.462,t+s*(half-.018),depth,.053,.065);
    for(const at of [face+depth*.23,face+depth*.73]){
      box(g,m.metal,at,between(low+.124,2.325),t+s*(half-.019),.101,2.325-low-.124,.059);
    }
  }
  box(g,m.charcoal,x,high+.033,t,depth,.066,2*half+.172);
  if(upper)box(g,m.charcoal,x,low-.042,t,depth,.084,2*half+.172);
  else box(g,light,end+.044,between(low,high),t,.088,high-low,2*half);
  box(g,m.metal,face-.045,low/2,t,.090,-low,2*half);

  const y=high-.034;
  for(const s of [-1,1]){
    const z=t+s*(half-.211);
    box(g,m.metal,x,y,z,depth-.26,.065,.138);
    box(g,m.teal,x,y-.040,z,depth-.58,.016,.053);
  }
}

function surround(g,m,wall,bank,t,index,glass){
  const {face,half,kind}=bank;
  const tint=kind==='habitat'?m.bronze:m.metal;
  const left=t-half,right=t+half;
  const base=1.041,top=2.286;
  const head=2.213;

  // Each pressure wall has two real observation apertures beside the dock.
  bulkhead(g,m.charcoal,undefined,face,t-portal,t+portal,head,2.76);
  for(const s of [-1,1]){
    const side=width=>t+s*width;
    const windowLow=Math.min(side(displayInside),side(displayOutside));
    const windowHigh=Math.max(side(displayInside),side(displayOutside));
    const a=s>0?side(portal):left,b=s>0?right:side(portal);
    bulkhead(g,m.wall,wall,face,a,windowLow);
    bulkhead(g,m.wall,wall,face,windowHigh,b);
    bulkhead(g,m.wall,wall,face,windowLow,windowHigh,0,base);
    bulkhead(g,m.wall,undefined,face,windowLow,windowHigh,top,2.76);
    const width=windowHigh-windowLow,center=between(windowLow,windowHigh);
    box(g,glass,face-.050,between(base,top),center,.034,top-base,width);
    for(const z of [windowLow,windowHigh])box(g,tint,face-.134,between(base,top),z,.127,top-base+.124,.068);
    for(const y of [base,top])box(g,tint,face-.133,y,center,.128,.061,width+.068);
    box(g,m.charcoal,face-.151,base-.083,center,.087,.093,width+.082);
    box(g,m.cream,face-.202,base-.089,center,.015,.019,width*.86);
    const z=side(portal+.050);
    box(g,m.charcoal,face-.144,1.110,z,.190,2.22,.118);
    box(g,tint,face-.229,1.110,z,.078,2.20,.095);
    box(g,kind==='habitat'?m.amber:m.teal,face-.273,1.517,z,.017,.461,.028);
    wall(face-.238,z,face+.008,z,.079);
  }
  box(g,tint,face-.157,2.322,t,.280,.215,1.666);
  box(g,m.charcoal,face-.309,2.322,t,.030,.148,1.488);
  const title=group('Dock '+String(index+1).padStart(2,'0'));
  title.rotation.y=-Math.PI/2;
  title.position.set(face-.334,0,t);
  g.add(title);
  letters(title,String(index+1).padStart(2,'0'),m.trim,.344,2.324,.117,0);
  box(g,m.amber,face-.327,2.319,t-.507,.015,.057,.116);
  box(g,m.teal,face-.327,2.319,t+.507,.015,.057,.116);
}

function bridge(g,m,wall,bank,t){
  const {face,podX,kind}=bank;
  const hull=kind==='habitat'?1.87:1.50;
  const mouth=podX-hull;
  const from=face-.019,to=mouth+.018,length=to-from;
  const guard=kind==='habitat'?.624:.592;
  const x=between(from,to);
  box(g,m.deck,x,-.063,t,length,.126,2*guard+.116);
  box(g,m.metal,x,-.019,t,length,.038,2*guard+.102);
  box(g,m.brass,face+.031,.002,t,.045,.004,2*(guard-.069));
  for(const side of [-1,1]){
    const z=t+side*guard;
    box(g,m.charcoal,between(face,mouth),.359,z,mouth-face,.716,.082);
    box(g,m.bronze,between(face,mouth),.734,z,mouth-face,.072,.094);
    box(g,m.metal,between(face,mouth),.872,z,mouth-face,.058,.068);
    wall(face-.044,z,mouth+.034,z,.051);
  }
}

function craft(m,kind){
  if(!craftKits.has(m))craftKits.set(m,{});
  const family=kind==='habitat'?'cardassian':'starfleet';
  const kits=craftKits.get(m);
  kits[family]??=(family==='cardassian'?buildLifeboat:buildAsrv)(m);
  return kits[family];
}

export function buildEscapeGallery(m,bank){
  const g=group(bank.name+' · Boarding gallery'),edges=[];
  const wall=(...edge)=>edges.push(edge);
  const glass=m.glassDark.clone();
  glass.name='Boarding gallery observation glazing';
  glass.transparent=true;glass.opacity=.31;glass.depthWrite=false;
  const {face,width,offsets,half,podX,kind}=bank;
  const model=craft(m,kind);
  hall(g,m,wall,bank);
  let start=-width;
  for(const [index,t] of offsets.entries()){
    bulkhead(g,m.wall,wall,face,start,t-half);
    liner(g,m,bank,t);
    surround(g,m,wall,bank,t,index,glass);
    bridge(g,m,wall,bank,t);
    const boat=model.mesh.clone();
    boat.name=bank.boats?.[index]?.name??'Escape craft '+(index+1);
    boat.position.set(podX,0,t);boat.rotation.y=Math.PI;
    g.add(boat);
    for(const [x,z,u,v,r] of model.edges)wall(podX-x,t-z,podX-u,t-v,r);
    start=t+half;
  }
  bulkhead(g,m.wall,wall,face,start,width);
  return {mesh:batch(g),edges};
}
