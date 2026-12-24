import {batch,box,group,slab} from './parts.js';
import {place} from './express.js';
import {letters} from './fronts.js';
import {locate,relative} from './ring-layout.js';
import {clearHeight} from './column-plan.js';
import {bypassClear,bypassHatches,bypassLevel,bypassOutline,bypassPocket,bypassWidth} from './column-bypass-plan.js';

const jamb=bypassWidth*.5;
const thickness=.142;

function cable(g,m,x,y,z,length,metal){
  box(g,m.charcoal,x,y,-.030-z,length,.061,.049);
  box(g,metal,x,y,-.012-z,length-.018,.020,.020);
}

function wallRun(g,m,wall,a,b,trace){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const node=place(group('EPS and monitoring wall'),{
    x:(a[0]+b[0])/2,y:0,z:(a[1]+b[1])/2,angle:-Math.atan2(dz,dx),
  });
  g.add(node);
  wall(...a,...b,.041);
  box(node,m.wall,0,bypassClear*.5,-thickness/2-.033,length,bypassClear,thickness);
  for(const y of [.093,1.281])box(node,m.bronze,0,y,-.027,length-.010,.082,.049);
  for(const [y,tone] of [[.29,m.bronze],[.338,m.amber],[1.155,m.teal]])cable(node,m,0,y,0,length-.076,tone);
  const count=Math.max(1,Math.ceil(length/1.08));
  for(let i=0;i<count;i++){
    const slot=length*(i+.5)/count-length/2;
    box(node,m.charcoal,slot,.774,-.068,length/count-.109,.588,.072);
    box(node,m.metal,slot,.774,-.029,length/count-.183,.490,.029);
    if(i%2===trace%2){
      box(node,m.glassDark,slot,.802,-.020,.301,.307,.020);
      for(let j=0;j<4;j++)box(node,j===1?m.amber:m.teal,slot,.889-j*.060,-.006,.193-(j%3)*.028,.018,.010);
      continue;
    }
    for(let j=0;j<5;j++)box(node,m.charcoal,slot,.898-j*.061,-.014,.265,.022,.010);
  }
}

function flight(g,m,wall){
  const tube=group('Lower Core maintenance conduit');
  g.add(tube);
  slab(tube,m.deck,bypassOutline,-.076,.152);
  slab(tube,m.charcoal,bypassOutline,bypassClear+.071,.142);
  const [a,b,c,d,e,f]=bypassOutline;
  for(const [i,[p,q]] of [[b,c],[c,d],[e,f],[f,a]].entries())wallRun(tube,m,wall,p,q,i);
  for(const [x,z,w,d] of [
    [8.25,2.23,1.17,.169],[8.25,2.88,1.17,.169],[8.25,3.53,1.17,.169],
    [7.66,3.53,.163,1.17],[6.91,3.53,.163,1.17],[6.48,3.53,.163,1.17],
  ]){
    box(tube,m.charcoal,x,bypassClear+.032,z,w,.060,d);
    box(tube,m.luminous,x,bypassClear+.009,z,w*.73,.018,d*.72);
    box(tube,m.ink,x,.003,z,w*.53,.006,d);
  }
  box(tube,m.brass,8.25,.004,2.76,.041,.006,1.40);
  box(tube,m.brass,7.20,.006,3.39,1.75,.007,.042);
}

function mark(g,m,title,face,angle){
  const sign=place(group(title),{x:0,y:1.612,z:face,angle});
  g.add(sign);
  box(sign,m.bronze,0,0,0,1.34,.244,.056);
  box(sign,m.glassDark,0,0,.033,1.256,.171,.024);
  letters(sign,title,m.trim,1.136,0,.104,.050);
  for(const s of [-1,1])box(sign,m.teal,s*.581,0,.046,.028,.104,.012);
}

function frame(g,m){
  // Each pocket has cheeks, an outer stop and a web above the clear
  // aperture. The grille translates inside the slot between the cheeks.
  box(g,m.wall,0,(bypassClear+clearHeight)/2,0,bypassPocket*2,clearHeight-bypassClear,.154);
  box(g,m.charcoal,0,bypassClear+.057,0,bypassPocket*2-.028,.114,.232);
  box(g,m.cream,0,.003,0,2*jamb,.006,.227);
  for(const s of [-1,1]){
    const middle=s*(jamb+bypassPocket)/2,w=bypassPocket-jamb;
    for(const d of [-1,1]){
      box(g,m.wall,middle,.698,d*.107,w,1.396,.037);
      box(g,m.metal,s*(jamb+.044),.701,d*.123,.088,1.402,.051);
      box(g,m.bronze,middle,.327,d*.131,w-.122,.094,.032);
      box(g,m.bronze,middle,1.204,d*.131,w-.122,.094,.032);
      box(g,m.charcoal,s*1.274,.812,d*.135,.170,.308,.044);
      box(g,m.teal,s*1.274,.878,d*.162,.079,.038,.012);
      box(g,m.amber,s*1.274,.791,d*.161,.062,.030,.012);
    }
    box(g,m.charcoal,s*(bypassPocket-.023),.699,0,.046,1.398,.193);
  }
  mark(g,m,'ACCESS TUNNEL',-.163,Math.PI);
  mark(g,m,'MAINTENANCE',.163,0);
}

function leaf(g,m,side){
  const door=group('Retracting conduit grille');
  const width=jamb+.005;
  box(door,m.charcoal,0,.699,0,width,1.386,.056);
  for(const z of [-.043,.043]){
    box(door,m.bronze,0,.699,z,width-.034,1.346,.024);
    box(door,m.rust,0,.692,z+Math.sign(z)*.016,width-.10,1.206,.012);
    for(const d of [-1,1])box(door,m.metal,d*.193,.692,z+Math.sign(z)*.024,.038,1.156,.012);
    for(let j=0;j<9;j++)box(door,j%3===0?m.bronze:m.charcoal,0,.25+j*.108,z+Math.sign(z)*.029,.419,.038,.011);
    box(door,m.amber,-side*.23,1.218,z+Math.sign(z)*.017,.052,.022,.012);
  }
  const mesh=batch(door);
  g.add(mesh);
  return mesh;
}

function hatch(g,m,wall,doors,pose){
  const mount=place(group(pose.name+' frame'),pose),track=place(group(pose.name+' leaves'),pose);
  const housing=group('Maintenance pressure frame');
  frame(housing,m);
  mount.add(batch(housing));
  g.add(mount,track);
  const slides=[-1,1].map(s=>leaf(track,m,s));
  const [x1,z1]=locate(pose,-jamb,0),[x2,z2]=locate(pose,jamb,0);
  // Keep the approach collision on the visible pocket cheek, including
  // its lamps and trim. The throat between the two jambs remains open.
  for(const s of [-1,1])wall(...locate(pose,s*jamb,0),...locate(pose,s*bypassPocket,0),.175);
  const move=t=>slides.forEach((slide,i)=>{slide.position.x=(i?1:-1)*(.325+.704*t);});
  move(0);
  doors.push({name:pose.name,level:bypassLevel,gap:{x1,z1,x2,z2,r:.072},move,
    near(point){const [u,d]=relative(pose,point);return Math.abs(u)<1.08&&Math.abs(d)<1.91;}});
}

export function buildColumnBypass(root,m,wall,doors){
  const g=group('Lower Core 24 maintenance bypass');
  const lining=group('Fitted conduit');
  flight(lining,m,wall);
  g.add(batch(lining));
  for(const pose of bypassHatches)hatch(g,m,wall,doors,pose);
  root.add(g);
}
