import * as T from 'three';
import {box,put,slab} from './parts.js';

const width=15.36;
const depth=12.60;
const height=3.30;
const leather=new T.MeshStandardMaterial({
  name:'Oxblood quarters upholstery',color:0x613b35,roughness:.87,
});
const fabric=new T.MeshStandardMaterial({
  name:'Woven quarters linen',color:0xada095,roughness:.98,
});
const cloth=new T.MeshStandardMaterial({
  name:'Slate-blue quarters blanket',color:0x445963,roughness:.98,
});

function local(g,name,x,z,rotation=0){
  const node=new T.Group();
  node.name=name;
  node.position.set(x,0,z);
  node.rotation.y=rotation;
  g.add(node);
  return node;
}

function rectangle(w,d,cut=0){
  const x=w/2,z=d/2;
  return cut===0?[[-x,-z],[x,-z],[x,z],[-x,z]]:[
    [-x,-z+cut],[-x+cut,-z],[x-cut,-z],[x,-z+cut],
    [x,z-cut],[x-cut,z],[-x+cut,z],[-x,z-cut],
  ];
}

function edges(node,wall,points,r=.02){
  const c=Math.cos(node.rotation.y),s=Math.sin(node.rotation.y);
  const world=points.map(([x,z])=>[
    x*c+z*s+node.position.x,z*c-x*s+node.position.z,
  ]);
  world.forEach((p,i)=>wall(...p,...world[(i+1)%world.length],r));
}

function panel(g,m,points,z,depth=.026) {
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return put(g,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),m,0,0,z);
}

function trace(g,m,a,b,z,h=.025,d=.025) {
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const part=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,Math.hypot(dx,dy),h,d);
  part.rotation.z=Math.atan2(dy,dx);
}

function room(g,m,wall){
  const half=width/2;
  box(g,m.deck,0,-.071,depth/2,width,.142,depth);
  box(g,m.charcoal,0,height-.08,depth/2,width,.16,depth);
  for(const sign of [-1,1]){
    const x=sign*(half-.11);
    box(g,m.wall,x,height/2,depth/2,.22,height,depth);
    box(g,m.rust,sign*(half-.21),.132,depth/2,.071,.262,depth);
    box(g,m.bronze,sign*(half-.182),2.817,depth/2,.114,.214,depth);
    wall(x,0,x,depth,.18);
    const frontSpan=half-1;
    box(g,m.wall,sign*(half+1)/2,height/2,.125,frontSpan,height,.25);
    box(g,m.charcoal,sign*(half+1)/2,.19,.269,frontSpan,.379,.042);
    box(g,m.bronze,sign*1.15,1.241,.231,.23,2.482,.27);
    box(g,m.amber,sign*1.202,1.375,.374,.024,.433,.025);
    wall(sign*1.118,.158,sign*half,.158,.106);
    for(let i=0;i<5;i++) {
      const bay=local(g,'Structural quarters bay',sign*(half-.248),1.33+i*2.11,-sign*Math.PI/2);
      const inset=[[-.96,.356],[.95,.356],[.99,1.91],[.62,2.749],
        [-.60,2.749],[-.98,1.92]];
      panel(bay,m.charcoal,inset,0,.018);
      panel(bay,i%2===0?m.bronze:m.rust,
        inset.map(([u,y])=>[u*.942,1.54+(y-1.54)*.955]),.023,.023);
      panel(bay,m.wall,[[-.833,.491],[.833,.491],[.883,1.864],[.562,2.648],
        [-.56,2.648],[-.885,1.864]],.046,.018);
      trace(bay,m.rust,[-.87,.967],[.87,.967],.075,.076);
      trace(bay,m.metal,[-.84,.935],[.84,.935],.089,.015);
      trace(bay,m.bronze,[.82,.377],[.82,1.86],.076,.073,.046);
      trace(bay,m.charcoal,[.82,1.88],[.49,2.688],.077,.079,.039);
      for(let slot=0;slot<8;slot++)
        box(bay,slot<2?m.amber:m.metal,-.582+slot*.131,2.544,.075,.081,.018,.02);
    }
  }
  box(g,m.bronze,0,2.901,.154,2.25,.798,.306);
  box(g,m.charcoal,0,2.603,.299,1.65,.161,.042);
  box(g,m.amber,0,2.597,.324,1.20,.020,.012);
  for(const z of [1.55,4.31,7.07,9.83]) {
    box(g,m.bronze,0,3.026,z,width-.32,.166,.25);
    box(g,m.charcoal,0,2.925,z,width-.58,.082,.31);
    for(const side of [-1,1]){
      box(g,m.trim,side*2.98,2.874,z,4.98,.038,.16);
      box(g,m.luminous,side*2.98,2.854,z,4.73,.015,.084);
    }
  }
  for(const x of [-5.82,5.82]){
    box(g,m.charcoal,x,3.065,5.40,.319,.178,10.80);
    box(g,m.bronze,x,2.962,5.40,.204,.065,10.80);
  }
}

function screen(g,m,w,h){
  box(g,m.charcoal,0,0,0,w+.09,h+.08,.082);
  box(g,m.trim,0,0,.047,w+.039,h+.032,.025);
  box(g,m.glassDark,0,0,.064,w,h,.022);
  const left=-.42*w,right=.44*w;
  for(const scale of [-.28,-.06,.15,.34])trace(g,m.metal,[left,scale*h],[right,scale*h],.081,.009,.009);
  const pattern=[-.04,.013,.024,-.08,.18,-.12,-.02,.01,.06,.028];
  for(let i=1;i<pattern.length;i++){
    const line=j=>[left+(right-left)*j/(pattern.length-1),pattern[j]*h];
    trace(g,m.teal,line(i-1),line(i),.088,.010,.01);
  }
  for(let i=0;i<8;i++)box(g,i%3===1?m.amber:m.teal,left+.089*i,-.38*h,.090,.043,.012,.013);
}

function seat(g,m,w,d,side=1){
  const profile=rectangle(w,d,.122);
  slab(g,m.charcoal,rectangle(w*.82,d*.80,.12),.145,.29,.027);
  slab(g,m.bronze,profile,.347,.151,.029);
  for(let i=0;i<side;i++){
    const x=(i-(side-1)/2)*w/side;
    const cushion=rectangle(w/side-.063,d-.11,.08).map(([u,v])=>[u+x,v+.028]);
    slab(g,leather,cushion,.449,.109,.033);
    const back=box(g,leather,x,.703,-d/2+.102,w/side-.065,.492,.224);
    back.rotation.x=.113;
    box(g,m.rust,x,.576,-d/2+.008,w/side-.045,.353,.071).rotation.x=.13;
  }
  for(const x of [-w*.465,w*.465]){
    box(g,m.bronze,x,.581,.062,.098,.306,d*.783);
    box(g,leather,x,.711,.062,.126,.080,d*.79);
  }
  return profile;
}

function chair(g,m,wall,x,z,angle){
  const node=local(g,'Lounge chair',x,z,angle);
  edges(node,wall,seat(node,m,.894,.881),.048);
}

function lounge(g,m,wall){
  const couch=local(g,'Settee',5.87,8.66,-Math.PI/2);
  edges(couch,wall,seat(couch,m,2.70,1.20,3),.070);
  chair(g,m,wall,3.85,6.68,.36);
  chair(g,m,wall,3.97,10.43,Math.PI-.32);
  const table=local(g,'Low lounge table',4.04,8.66,.06);
  const shape=rectangle(1.34,1.37,.25);
  slab(table,m.charcoal,rectangle(.77,.77,.2),.19,.38,.014);
  slab(table,m.bronze,shape,.418,.105,.023);
  slab(table,m.trim,rectangle(1.26,1.27,.22),.483,.029,.013);
  slab(table,m.glassDark,rectangle(1.11,1.11,.19),.498,.019,.007);
  box(table,m.metal,-.245,.522,.177,.246,.033,.331).rotation.y=.21;
  box(table,m.teal,-.245,.542,.177,.172,.008,.251).rotation.y=.21;
  put(table,new T.CylinderGeometry(.048,.045,.131,12),m.wall,.34,.574,-.23);
  edges(table,wall,shape,.043);
}

function sleeping(g,m,wall){
  const bed=local(g,'Raised sleeping berth',-5.94,6.75,Math.PI/2);
  const outline=rectangle(1.91,2.44,.19);
  slab(bed,m.charcoal,rectangle(1.61,2.14,.235),.171,.342,.022);
  slab(bed,m.bronze,outline,.407,.183,.026);
  slab(bed,m.trim,rectangle(1.78,2.31,.139),.511,.042,.018);
  slab(bed,fabric,rectangle(1.68,2.20,.14),.620,.17,.05);
  slab(bed,cloth,rectangle(1.63,1.54,.14).map(([x,z])=>[x,z+.265]),.72,.048,.029);
  for(const x of [-.435,.435])slab(bed,fabric,rectangle(.66,.39,.1)
    .map(([u,z])=>[u+x,z-.789]),.757,.11,.048);
  for(const x of [-.95,.95]){
    box(bed,m.rust,x,.411,.053,.040,.094,1.62);
    box(bed,m.amber,x,.401,.65,.044,.025,.294);
  }
  edges(bed,wall,outline,.058);
  const niche=local(g,'Bedside alcove',-7.28,6.74,Math.PI/2);
  const border=[[-1.72,.11],[1.72,.11],[1.72,2.49],[1.37,2.76],
    [-1.37,2.76],[-1.72,2.49]];
  panel(niche,m.charcoal,border,0,.24);
  panel(niche,m.bronze,[[-1.56,.239],[1.56,.239],[1.56,2.348],[1.34,2.58],
    [-1.34,2.58],[-1.56,2.348]],.243,.026);
  panel(niche,m.rust,[[-1.45,.59],[1.45,.59],[1.45,2.292],[1.14,2.46],
    [-1.14,2.46],[-1.45,2.292]],.27,.020);
  box(niche,m.charcoal,0,2.526,.304,2.44,.099,.155);
  box(niche,m.luminous,0,2.49,.399,2.35,.038,.077);
  for(let i=0;i<18;i++)box(niche,m.bronze,(i-8.5)*.156,1.434,.312,.023,.99,.038);
  wall(-6.94,5.02,-6.94,8.46,.052);
  for(const z of [5.15,8.38]){
    box(g,m.bronze,-6.41,.327,z,.714,.654,.715);
    box(g,m.trim,-6.41,.671,z,.750,.049,.75);
    edges(local(g,'Bedside cabinet collider',-6.41,z),wall,rectangle(.75,.75),.026);
  }
}

function wardrobe(g,m,wall){
  const node=local(g,'Wardrobe and equipment cabinet',-6.33,2.52,Math.PI/2);
  const w=2.65,d=.75;
  slab(node,m.charcoal,rectangle(w,d,.081),.087,.174);
  box(node,m.wall,0,1.374,0,w-.04,2.406,d);
  for(let b=0;b<3;b++){
    const x=(b-1)*.849;
    const shape=[[x-.386,.271],[x+.386,.271],[x+.386,2.286],
      [x+.262,2.535],[x-.259,2.535],[x-.386,2.278]];
    panel(node,b%2===0?m.bronze:m.rust,shape,d/2,.017);
    trace(node,m.charcoal,[x-.287,.419],[x-.287,2.216],d*.535,.037);
    box(node,m.trim,x+.289,1.313,d*.546,.056,.31,.042);
    box(node,m.amber,x+.282,1.615,d*.567,.027,.090,.017);
  }
  edges(node,wall,rectangle(w,d+.07),.04);
}

function work(g,m,wall){
  const station=local(g,'Workstation',5.71,2.10,0);
  const shape=rectangle(2.42,.92,.134);
  slab(station,m.charcoal,rectangle(2.13,.69,.14),.40,.80);
  slab(station,m.bronze,shape,.787,.142,.022);
  slab(station,m.trim,rectangle(2.29,.84,.105),.864,.032,.015);
  const readout=new T.Group();
  readout.position.set(.07,1.224,-.273);
  readout.rotation.x=-.16;
  station.add(readout);
  screen(readout,m,1.05,.529);
  const keyboard=box(station,m.glassDark,.07,.887,.214,1.04,.032,.361);
  keyboard.rotation.x=-.055;
  for(let row=0;row<3;row++)for(let i=0;i<9;i++){
    box(station,i%5===0?m.teal:m.trim,.07+(i-4)*.103,.91,.113+row*.077,.068,.015,.042);
  }
  edges(station,wall,shape,.036);
  chair(g,m,wall,5.64,3.13,Math.PI);
  const replicator=local(g,'Cardassian food replicator',7.07,4.70,-Math.PI/2);
  box(replicator,m.bronze,0,1.378,0,1.64,2.756,.65);
  box(replicator,m.charcoal,0,1.445,.342,1.37,.896,.097);
  box(replicator,m.glassDark,0,1.468,.388,1.04,.713,.052);
  box(replicator,m.trim,0,1.089,.441,1.096,.057,.176);
  box(replicator,m.luminous,0,1.771,.436,.868,.032,.042);
  box(replicator,m.rust,0,2.045,.356,1.057,.204,.062);
  for(let i=0;i<7;i++)box(replicator,i%4===1?m.teal:m.amber,(i-3)*.115,2.046,.397,.067,.030,.018);
  edges(replicator,wall,rectangle(1.67,.97),.043);
}

function shower(g,m,wall){
  const booth=local(g,'Sonic shower and washroom',-6.16,9.84,Math.PI/2);
  const plan=rectangle(1.86,1.64,.22);
  slab(booth,m.charcoal,plan,.066,.132);
  slab(booth,m.charcoal,plan,2.679,.145,.043);
  box(booth,m.wall,0,1.362,-.742,1.65,2.66,.15);
  for(const side of [-1,1]){
    box(booth,m.bronze,side*.81,1.378,-.125,.225,2.66,1.18);
    box(booth,m.metal,side*.687,1.38,.575,.131,2.56,.492);
    box(booth,m.amber,side*.675,1.39,.826,.027,1.76,.033);
  }
  const window=[[-.505,.37],[.505,.37],[.606,.657],[.606,2.277],[.38,2.511],
    [-.38,2.511],[-.606,2.277],[-.606,.657]];
  panel(booth,m.glassDark,window,.668,.037);
  for(let i=0;i<11;i++)box(booth,m.bronze,0,.628+i*.144,.711,.81-i*.02,.016,.022);
  box(booth,m.trim,0,1.257,.740,.052,.195,.050);
  box(booth,m.teal,0,2.33,.742,.23,.032,.026);
  edges(booth,wall,plan,.046);
}

// Technical Manual pp. 106–107 gives the living area, adjoining sleeping and
// washing space, window bays, work terminals and replicator. The placement,
// soft furnishings and visible closed sonic shower are reconstruction choices.
export function quarters(m,wall){
  const g=new T.Group();
  g.name='Habitat Ring resident quarters';
  room(g,m,wall);
  wardrobe(g,m,wall);
  work(g,m,wall);
  sleeping(g,m,wall);
  shower(g,m,wall);
  lounge(g,m,wall);
  return g;
}
