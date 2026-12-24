import {BufferGeometry,CylinderGeometry,Float32BufferAttribute,ShapeUtils,Vector2} from 'three';
import {batch,box,group,put,slab} from './parts.js';

const top=2.64,floorHalf=1.845,roofHalf=1.228,pressure=.106;
const window=[[-.147,1.383],[.151,1.383],[.202,1.485],[.270,1.971],[.227,2.079],
  [-.227,2.079],[-.265,2.027],[-.203,1.465]];
const faces=['bow','stern','port','starboard'];
const hullWidth=y=>floorHalf+(roofHalf-floorHalf)*y/top;
const clip=y=>.292-.071*y/top;
const span=y=>hullWidth(y)-clip(y);
const octagon=(h,c)=>[[-h+c,-h],[h-c,-h],[h,-h+c],[h,h-c],
  [h-c,h],[-h+c,h],[-h,h-c],[-h,-h+c]];
const horizontal=(h,c,y)=>octagon(h,c).map(([x,z])=>[x,y,z]);
const boundary=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];

function surface(g,m,points,triangles){
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(points.flat(),3));
  geo.setIndex(triangles);geo.computeVertexNormals();
  return put(g,geo,m);
}

function ring(g,m,rows,sides=[0,1,2,3,4,5,6,7]){
  const vertices=rows.flat(),triangles=[];
  for(let j=1;j<rows.length;j++)for(const i of sides){
    const a=(j-1)*8+i,b=(j-1)*8+(i+1)%8,c=a+8,d=b+8;
    triangles.push(a,b,c,b,d,c);
  }
  return surface(g,m,vertices,triangles);
}

function facePoint(face,u,y,inset){
  const h=hullWidth(y)-inset;
  if(face==='bow')return [h,y,u];
  if(face==='stern')return [-h,y,u];
  return face==='port'?[u,y,-h]:[u,y,h];
}

function face(g,m,side,outline,holes=[],inset=0){
  const contour=outline.map(p=>new Vector2(...p));
  const cuts=holes.map(hole=>hole.map(p=>new Vector2(...p)));
  const triangles=ShapeUtils.triangulateShape(contour,cuts).flat();
  const coords=[...contour,...cuts.flat()].map(({x,y})=>facePoint(side,x,y,inset));
  return surface(g,m,coords,triangles);
}

function grown(points,xScale,yScale,y0){
  return points.map(([u,y])=>[u*xScale,y0+(y-y0)*yScale]);
}

function windows(g,m,side,glass){
  const outside=grown(window,1.25,1.115,1.76);
  face(g,m.charcoal,side,outside,[window],-.011);
  const inner=grown(window,1.14,1.09,1.76);
  face(g,m.bronze,side,inner,[window],pressure+.007);
  face(g,glass,side,window,[],pressure*.49);
  for(let i=0;i<window.length;i++){
    const a=window[i],b=window[(i+1)%window.length];
    const points=[facePoint(side,...a,0),facePoint(side,...b,0),
      facePoint(side,...b,pressure),facePoint(side,...a,pressure)];
    surface(g,m.metal,points,[0,1,2,0,2,3]);
  }
}

function reinforcing(g,m,side){
  const bow=side==='bow';
  for(const sign of [-1,1]){
    const rib=[];
    for(let i=0;i<=7;i++){
      const t=i/7,y=.285+t*2.28;
      const u=sign*(.966-.16*t+.38*t*(1-t)+(bow?.04:0));
      rib.push([u,y]);
    }
    for(let i=1;i<rib.length;i++){
      const [a,b]=[rib[i-1],rib[i]];
      const d=sign*.025;
      face(g,m.bronze,side,[a,b,[b[0]+d,b[1]],[a[0]+d,a[1]]],[],-.014);
    }
    const low=bow?.735:.19;
    for(let i=0;i<(bow?3:5);i++){
      const u=low+i*(bow?.237:.252),far=sign*(u+.204),near=sign*u;
      face(g,i%3===0?m.metal:m.wall,side,[[near,.048],[far,.048],[far*.947,.263],
        [near*.947,.263]],[],-.021);
    }
    const relief=[[sign*.778,.28],[sign*1.47,.28],[sign*1.159,1.73],[sign*.838,1.82]];
    face(g,m.wall,side,relief,[],-.005);
  }
}

function cabin(g,m,glass){
  const outer=horizontal(floorHalf,clip(0),0),crown=horizontal(roofHalf,clip(top),top);
  ring(g,m.bronze,[outer,crown],[1,3,5,7]);
  ring(g,m.charcoal,[horizontal(floorHalf-pressure,clip(0),0),
    horizontal(roofHalf-pressure,clip(top),top)],[1,3,5,7]);
  for(const side of faces){
    const bow=side==='bow',hole=bow?[]:[window],gap=.635;
    const outline=[[-span(0),0],...(bow?[[-gap,0],[-gap,2.202],[gap,2.202],[gap,0]]:[]),
      [span(0),0],[span(top),top],[-span(top),top]];
    face(g,m.wall,side,outline,hole);
    face(g,m.wall,side,outline,hole,pressure);
    reinforcing(g,m,side);
    if(!bow)windows(g,m,side,glass);
  }

  for(const [i,p] of octagon(floorHalf,clip(0)).entries()){
    const q=octagon(floorHalf,clip(0))[(i+1)%8];
    if(i%2===0)continue;
    const [x,z]=p.map((a,j)=>(a+q[j])/2);
    const signal=group('Armored corner indicator');
    signal.position.set(x*.979,.377,z*.979);
    signal.rotation.y=Math.atan2(x,z);
    g.add(signal);
    box(signal,m.charcoal,0,0,0,.205,.167,.029);
    box(signal,m.teal,0,.001,.019,.141,.098,.008);
    for(const u of [-.045,-.015,.015,.045]){
      const marks=boundary(u-.0055,u+.0055,-.054,.056);
      surface(signal,m.metal,marks.map(([x,y])=>[x,y,.027]),[0,1,2,0,2,3]);
    }
  }
}

function collar(g,m){
  // The drawing leaves the hatch arrangement unspecified. The +X approach
  // is fitted to the sloping bow and the adjacent level docking sill.
  const end=1.87,height=2.158;
  for(const sign of [-1,1]){
    const edge=sign*.600,outer=sign*.758,y=height+.103;
    const side=(a,z0,z1)=>[
      [hullWidth(a)-pressure-.015,a,z0],[end,a,z0],[end,a,z1],[hullWidth(a)-pressure-.015,a,z1],
    ];
    const p=[...side(0,edge,outer),...side(y,edge,outer)];
    surface(g,m.bronze,p,[0,1,4,1,5,4,2,3,6,3,7,6,1,2,5,2,6,5,4,5,6,4,6,7]);
    box(g,m.charcoal,1.824,1.070,sign*.669,.089,2.14,.126);
    box(g,m.teal,1.839,1.371,sign*.599,.049,.605,.018);
    box(g,m.metal,1.834,.157,sign*.603,.054,.103,.019);
  }
  const front=[[-.758,height],[.758,height],[.758,height+.141],[-.758,height+.141]];
  surface(g,m.bronze,front.map(([z,y])=>[end,y,z]),[0,1,2,0,2,3]);
  for(const y of [height,height+.141]){
    surface(g,y===height?m.charcoal:m.bronze,
      [[hullWidth(y)-pressure,y,-.757],[end,y,-.757],[end,y,.757],
        [hullWidth(y)-pressure,y,.757]],[0,1,2,0,2,3]);
  }
  box(g,m.charcoal,1.617,height+.072,0,.482,.123,1.003);
  box(g,m.luminous,1.613,height+.008,0,.217,.010,.736);
  box(g,m.deck,1.634,-.055,0,.472,.110,1.518);
  box(g,m.metal,1.830,-.011,0,.080,.022,1.192);
  box(g,m.brass,1.778,.003,0,.028,.006,1.189);
}

function roof(g,m){
  ring(g,m.charcoal,[horizontal(hullWidth(2.389),clip(2.389),2.389),
    horizontal(hullWidth(2.511),clip(2.511),2.511)]);
  slab(g,m.charcoal,octagon(hullWidth(2.451),clip(2.451)),2.450,.122);
  const edges=[
    horizontal(hullWidth(2.550),clip(2.550),2.550),
    horizontal(roofHalf,clip(top),top),horizontal(1.180,.202,top),
    horizontal(1.121,.187,2.604),horizontal(.997,.172,2.511),
    horizontal(.962,.155,2.504),
  ];
  ring(g,m.bronze,edges);
  ring(g,m.charcoal,[horizontal(1.120,.185,2.606),horizontal(1.005,.171,2.523)]);
  ring(g,m.brass,[horizontal(.933,.151,2.511),horizontal(.815,.131,2.533),
    horizontal(.765,.117,2.499)]);
  slab(g,m.wall,octagon(.761,.114),2.479,.039);
  slab(g,m.charcoal,octagon(.368,.061),2.506,.023);
  slab(g,m.metal,octagon(.286,.065),2.525,.019);
  for(const sign of [-1,1]){
    box(g,m.charcoal,-.086,2.349,sign*.604,1.56,.084,.098);
    box(g,m.luminous,-.085,2.303,sign*.603,1.280,.014,.060);
  }
}

function equipment(g,m){
  slab(g,m.deck,octagon(1.823,.294),-.065,.130);
  slab(g,m.charcoal,octagon(1.818,.303),-.160,.132);
  ring(g,m.metal,[
    horizontal(1.752,.294,-.352),horizontal(1.862,.316,-.294),
    horizontal(1.870,.315,-.112),horizontal(floorHalf,.292,0),
  ]);
  ring(g,m.bronze,[horizontal(1.868,.316,-.289),horizontal(1.869,.315,-.243)]);
  const rows=[
    horizontal(1.060,.217,-2.050),horizontal(1.214,.231,-1.961),
    horizontal(1.633,.288,-1.508),horizontal(1.669,.303,-1.267),
    horizontal(1.501,.273,-1.128),horizontal(1.332,.258,-.901),
  ];
  ring(g,m.wall,rows);
  ring(g,m.metal,[horizontal(1.591,.290,-1.521),horizontal(1.643,.301,-1.484),horizontal(1.661,.303,-1.424)]);
  slab(g,m.charcoal,octagon(1.060,.217),-2.034,.032);
  slab(g,m.charcoal,octagon(1.332,.258),-.924,.046);
  put(g,new CylinderGeometry(.737,.893,.628,14),m.charcoal,0,-.610,0);
  for(const x of [-1,1])for(const z of [-1,1]){
    const tower=group('Armored connecting housing');
    tower.position.set(x*1.106,0,z*1.106);tower.rotation.y=Math.atan2(x,z);
    g.add(tower);
    put(tower,new CylinderGeometry(.263,.303,.571,6),m.wall,0,-.649,0);
    put(tower,new CylinderGeometry(.278,.291,.098,6),m.metal,0,-.359,0);
    put(tower,new CylinderGeometry(.302,.309,.106,6),m.bronze,0,-.904,0);
    box(tower,m.charcoal,0,-.670,.238,.174,.315,.055);
    box(tower,m.bronze,0,-.681,.274,.113,.249,.028);
    for(const y of [-.192,-1.373]){
      const r=y>-.5?1.856:1.646;
      const beacon=group('Protected locator');
      beacon.position.set(x*(r-.165),y,z*(r-.165));
      beacon.rotation.y=Math.atan2(x,z);
      g.add(beacon);
      box(beacon,m.charcoal,0,0,0,.137,.063,.029);
      box(beacon,m.teal,0,0,.017,.087,.036,.009);
    }
  }
  for(const s of [-1,1]){
    for(const x of [-.855,-.422,0,.422,.855]){
      const c=box(g,m.bronze,x,-1.702,s*1.457,.055,.327,.077);
      c.rotation.set(s*.713,0,s*x*.17);
    }
  }
}

function seatPad(g,m,outline,y,h){
  const rows=[[-h/2,.948],[-h/2+.016,1],[h/2,.930]]
    .map(([v,s])=>outline.map(([x,z])=>[x*s,y+v,z*s]));
  ring(g,m,rows);
  const cap=[];
  for(let i=1;i<7;i++)cap.push(0,i,i+1);
  surface(g,m,rows[0],cap);
  surface(g,m,rows[2],cap.slice().reverse());
}

function seats(g,m,edges){
  function block(outline,r=.036){
    for(const [i,p] of outline.entries())edges.push([...p,...outline[(i+1)%outline.length],r]);
  }
  for(const sign of [-1,1])for(const x of [-.954,-.180,.594]){
    const t=sign*1.079,seat=group('Contoured acceleration seat');
    seat.position.set(x,0,t);
    g.add(seat);
    const pad=octagon(.291,.048).map(([x,z])=>[x,z*.91]);
    seatPad(seat,m.charcoal,pad,.370,.147);
    seatPad(seat,m.rust,pad.map(([x,z])=>[x*.89,z*.94-sign*.027]),.475,.098);
    box(seat,m.metal,0,.192,sign*.048,.278,.384,.275);
    box(seat,m.charcoal,0,.072,sign*.038,.423,.116,.400);
    const back=box(seat,m.charcoal,0,.836,sign*.211,.529,.776,.123);
    back.rotation.x=sign*.159;
    const cushion=box(seat,m.rust,0,.861,sign*.134,.445,.662,.075);
    cushion.rotation.x=sign*.159;
    box(seat,m.bronze,0,1.188,sign*.214,.363,.246,.144);
    box(seat,m.charcoal,0,1.210,sign*.120,.310,.188,.083);
    for(const dir of [-1,1]){
      box(seat,m.bronze,dir*.266,.599,sign*.083,.050,.278,.071);
      box(seat,m.charcoal,dir*.271,.715,-sign*.045,.077,.077,.345);
      box(seat,m.brass,dir*.116,.883,sign*.082,.027,.488,.039).rotation.z=-dir*.166;
    }
    box(seat,m.metal,0,.618,sign*.060,.106,.052,.036);
    block(boundary(x-.308,x+.308,t-.283*sign,t+.358*sign));
  }
}

function inside(g,m,edges){
  const stand=octagon(hullWidth(2.05)-pressure-.052,.237);
  for(const [i,p] of stand.entries()){
    const q=stand[(i+1)%stand.length];
    if(i!==2)edges.push([...p,...q,.033]);
  }
  const edge=stand[2][0];
  for(const s of [-1,1]){
    const z=s*.600;
    edges.push([edge,s*(edge-.237),edge,z,.033],[edge,z,1.87,z,.029]);
    box(g,m.glassDark,-1.257,1.07,s*.718,.115,.364,.384);
    box(g,m.metal,-1.192,1.061,s*.724,.018,.254,.283);
    box(g,m.teal,-1.174,1.131,s*.728,.016,.073,.134);
    for(let i=0;i<5;i++)box(g,m.amber,-1.170,1.013,s*.724+(i-2)*.049,.013,.026,.028);
    box(g,m.ink,.183,.006,s*.384,2.231,.010,.029);
  }
}

export function buildLifeboat(m){
  const g=group('Cardassian six-seat lifeboat'),edges=[];
  const glass=m.glassDark.clone();
  glass.name='Lifeboat pressure glazing';
  glass.transparent=true;glass.opacity=.46;glass.depthWrite=false;
  equipment(g,m);cabin(g,m,glass);roof(g,m);collar(g,m);
  inside(g,m,edges);seats(g,m,edges);
  return {mesh:batch(g),edges};
}
