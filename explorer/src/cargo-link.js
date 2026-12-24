import { batch,box,group,slab } from './parts.js';
import { letters } from './fronts.js';
import { cargoAtHold,cargoLink } from './cargo-link-plan.js';
import { locate } from './ring-layout.js';

function rail(g,m,a,b,y,h,d) {
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const bar=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,d);
  bar.rotation.y=-Math.atan2(dz,dx);
}

function deck(g,m,poly) {
  slab(g,m.deck,poly,-.073,.146);
  slab(g,m.charcoal,poly,3.166,.148);
}

function wallCourse(g,m,a,b,n,wall) {
  const p=d=>a.map((v,j)=>v+n[j]*d);
  const q=d=>b.map((v,j)=>v+n[j]*d);
  slab(g,m.wall,[a,b,q(.146),p(.146)],1.556,3.112);
  rail(g,m.charcoal,p(.005),q(.005),.163,.326,.088);
  rail(g,m.bronze,p(-.043),q(-.043),.338,.046,.038);
  rail(g,m.charcoal,p(-.013),q(-.013),2.953,.181,.087);
  rail(g,m.amber,p(-.064),q(-.064),2.867,.024,.025);
  const along=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const bays=Math.max(1,Math.round(along/3.85));
  const width=along/bays;
  for(let i=0;i<bays;i++){
    const u=(i+.5)/bays;
    const node=group('Freight panel bay');
    node.position.set(a[0]+u*(b[0]-a[0]),0,a[1]+u*(b[1]-a[1]));
    node.rotation.y=Math.atan2(-n[0],-n[1]);g.add(node);
    box(node,m.charcoal,0,1.494,.006,width-.129,2.141,.034);
    box(node,m.metal,0,1.494,.028,width-.233,2.054,.024);
    box(node,m.wall,0,1.49,.049,width-.327,1.944,.021);
    for(const s of [-1,1]){
      box(node,m.rust,s*(width/2-.106),1.604,.04,.111,2.513,.082);
      const cheek=box(node,m.bronze,s*(width/2-.454),2.223,.059,.801,.116,.057);
      cheek.rotation.z=-s*.755;
      box(node,m.charcoal,s*(width/2-.31),.739,.056,.187,.518,.048);
    }
    for(const h of [1.18,1.81])box(node,m.metal,0,h,.063,width-.356,.017,.017);
    const side=i%2?1:-1;
    box(node,m.charcoal,.223*width*side,1.496,.067,.673,.408,.025);
    for(let k=0;k<5;k++){
      box(node,k<4?m.metal:m.trim,.223*width*side,1.346+k*.071,.086,.56,.033,.012);
    }
    box(node,m.bronze,-.221*width*side,1.478,.071,.432,.574,.029);
    box(node,m.glassDark,-.221*width*side,1.478,.090,.341,.491,.016);
    box(node,i%3?m.amber:m.teal,-.221*width*side,1.599,.102,.242,.041,.014);
  }
  wall(...a,...b,.119);
}

function rib(g,m,name,x,z,angle,w) {
  const p=group(name);p.position.set(x,0,z);p.rotation.y=angle;g.add(p);
  box(p,m.charcoal,0,3.011,0,w,.272,.340);
  box(p,m.bronze,0,2.885,0,w-.08,.094,.394);
  box(p,m.metal,0,2.822,0,w-.104,.069,.315);
  box(p,m.luminous,0,2.784,0,w*.62,.026,.164);
  for(const s of [-1,1]){
    box(p,m.rust,s*(w/2-.09),2.961,0,.184,.267,.382);
    box(p,m.trim,s*(w/2-.128),2.846,0,.095,.122,.339);
  }
}

function sign(g,m,x,z,yaw,label) {
  const p=group(label);
  p.position.set(x,0,z);p.rotation.y=yaw;g.add(p);
  box(p,m.bronze,0,2.989,0,2.46,.281,.093);
  box(p,m.charcoal,0,2.992,.055,2.36,.222,.026);
  letters(p,label,m.trim,1.98,2.993,.132,.073);
  for(const s of [-1,1])box(p,m.teal,s*1.092,2.992,.070,.048,.078,.023);
}

function plates(g,m,x,z) {
  for(const s of [-1,1]){
    box(g,m.charcoal,x+s*.97,.008,z,.45,.014,2.77);
    for(const dz of [-.87,0,.87]){
      box(g,m.metal,x+s*.97,.017,z+dz,.35,.007,.055);
    }
  }
}

export function buildCargoLink(m,wall) {
  const {x,from,to,mouth,outboard,port,headroom}=cargoLink;
  const root=group(cargoLink.name);
  const add=(a,b,c,d,r)=>wall(...locate(port,a,b),...locate(port,c,d),r);
  const end=u=>cargoAtHold(u)-.095;
  deck(root,m,[[from,mouth+.018],[to,mouth+.018],[to,end(to)],[from,end(from)]]);
  const lo=outboard.z-outboard.half,hi=outboard.z+outboard.half;
  deck(root,m,[[to-.018,lo],[outboard.end,lo],[outboard.end,hi],[to-.018,hi]]);
  wallCourse(root,m,[from,mouth],[from,end(from)],[-1,0],add);
  wallCourse(root,m,[to,mouth],[to,hi],[1,0],add);
  wallCourse(root,m,[to,lo],[to,end(to)],[1,0],add);
  wallCourse(root,m,[to,lo],[outboard.end,lo],[0,-1],add);
  wallCourse(root,m,[to,hi],[outboard.end,hi],[0,1],add);
  box(root,m.wall,to+.073,(headroom+3.112)/2,outboard.z,.146,3.112-headroom,2*outboard.half);
  box(root,m.bronze,to-.118,2.835,outboard.z,.255,.126,2*outboard.half);
  for(const c of [-5.33,-9.28,-13.30,-18.85,-22.85,-26.78,-29.75]){
    rib(root,m,'Inset cargo handling frame',x,c,0,3.20);
    plates(root,m,x,c);
  }
  for(const c of [655.42,659.32,663.28,666.28]){
    rib(root,m,'Cross-passage frame',c,outboard.z,Math.PI/2,2.60);
    for(const s of [-1,1])box(root,m.brass,c,.012,outboard.z+s*.896,1.22,.010,.056);
  }
  for(const s of [-1,1]){
    const u=x+s*.232;
    rail(root,m.brass,[u,-4.18],[u,-28.53],.007,.012,.037);
  }
  sign(root,m,x,-3.05,0,'FREIGHT D01');
  sign(root,m,x,-30.32,Math.PI,'AUXILIARY BERTH');
  sign(root,m,654.15,outboard.z,-Math.PI/2,'CARGO BAY 4');
  box(root,m.metal,outboard.end-.028,2.999,outboard.z,.151,.461,2.78);
  sign(root,m,outboard.end-.12,outboard.z,-Math.PI/2,'BAY 4');
  sign(root,m,x-1.47,outboard.z,Math.PI/2,'PORT 4     /     D01');
  return batch(root);
}
