import {CylinderGeometry,DodecahedronGeometry,ExtrudeGeometry,LatheGeometry,Path,Shape,Vector2} from 'three';
import {place} from './express.js';
import {letters} from './fronts.js';
import {batch,box,group,put} from './parts.js';
import {sortingCollars,sortingEntry,sortingExtent,sortingPlan,sortingPoint} from './sorting-plan.js';

const {depth,half,roof,opening}=sortingExtent;

function barriers(wall,x0,x1,z0,z1,r=.07){
  wall(x0,z0,x1,z0,r);wall(x1,z0,x1,z1,r);
  wall(x1,z1,x0,z1,r);wall(x0,z1,x0,z0,r);
}

function shell(g,m,wall,site){
  box(g,m.deck,-depth/2+.026,-.070,0,depth+.052,.140,2*half);
  box(g,m.charcoal,-depth/2,roof-.082,0,depth,.164,2*half);
  box(g,m.wall,-depth+.10,2.016,0,.20,4.032,2*half);
  wall(-depth+.14,-half+.10,-depth+.14,half-.10,.13);
  for(const z of [-1,1]){
    const plate=new Shape([[-depth,0],[0,0],[0,4.056],[-depth,4.056]].map(p=>new Vector2(...p)));
    const opening=new Path();
    opening.absarc(site.x,site.y,.320,0,Math.PI*2,true);
    plate.holes.push(opening);
    const body=new ExtrudeGeometry(plate,{depth:.18,bevelEnabled:false,curveSegments:12});
    put(g,body,m.wall,0,0,z>0?half-.18:-half);
    wall(-depth+.12,z*(half-.12),0,z*(half-.12),.14);
    for(const y of [.20,1.28,3.85]){
      box(g,y===1.28?m.bronze:m.charcoal,-depth/2,y,z*(half-.214),depth-.36,y===.20?.27:.083,.108);
    }
  }

  const gap=opening/2;
  for(const [a,b] of [[-half,sortingEntry-gap],[sortingEntry+gap,half]]){
    const z=(a+b)/2,d=b-a;
    box(g,m.wall,-.091,2.018,z,.182,4.036,d);
    box(g,m.charcoal,-.219,.287,z,.077,.388,d);
    wall(-.09,a,-.09,b,.113);
  }
  box(g,m.wall,-.091,3.418,sortingEntry,.182,1.236,opening);
  for(const side of [-1,1]){
    const z=sortingEntry+side*(gap+.090);
    box(g,m.bronze,-.236,1.402,z,.286,2.804,.150);
    box(g,m.charcoal,-.397,1.401,z,.064,2.745,.126);
    box(g,m.amber,-.434,1.636,z,.019,.612,.041);
    wall(-.445,z,-.095,z,.104);
  }
  box(g,m.charcoal,-.21,3.17,sortingEntry,.24,.34,opening+.28);
  const sign=place(group('Access sign'),{x:-.339,z:sortingEntry,y:0,angle:-Math.PI/2});
  g.add(sign);
  letters(sign,'ORE WORKS',m.trim,1.65,3.185,.108,.001);

  for(const x of [-3.36,-7.78,-16.92,-21.05]){
    box(g,m.charcoal,x,3.865,0,.331,.36,2*(half-.16));
    box(g,m.bronze,x+.198,3.837,0,.108,.285,2*(half-.24));
    for(const s of [-1,1]){
      box(g,m.metal,x,3.630,s*10.22,.738,.096,3.16);
      box(g,m.luminous,x,3.579,s*10.22,.472,.017,2.733);
      box(g,m.charcoal,x,1.94,s*(half-.31),.46,3.87,.478);
      box(g,m.bronze,x,1.964,s*(half-.556),.238,2.84,.067);
      wall(x-.12,s*(half-.39),x+.12,s*(half-.39),.17);
    }
  }
  for(const z of [-9.0,9.0]){
    box(g,m.ink,-depth/2,.004,z,depth-.60,.008,.077);
    box(g,m.brass,-depth/2,.005,z+Math.sign(z)*.21,depth-.60,.010,.035);
  }
}

function collarMesh(g,m,side,{x,y,bore}){
  const model=(mat,trace,label)=>{
    const mesh=put(g,new LatheGeometry(trace.map(([r,d])=>new Vector2(r,d)),24),mat,x,y,0);
    mesh.name=label;
    mesh.rotation.x=side*Math.PI/2;
  };
  const nose=half-.002,tail=5.72;
  model(m.charcoal,[[bore,tail],[.372,tail],[.416,tail+.36],[.416,nose-.30],
    [.493,nose-.29],[.493,nose],[bore,nose],[bore,tail]],'Hollow ore feed');
  model(m.bronze,[[bore,nose],[.432,nose],[.550,nose-.036],[.550,nose-.143],
    [.499,nose-.208],[.402,nose-.207]],'Mated ore feed collar');
  for(const t of [6.61,7.79,10.81,13.97]){
    model(m.metal,[[.410,t-.12],[.468,t-.08],[.468,t+.08],[.410,t+.12]],'Ore feed clamp');
    box(g,m.charcoal,x,y+.649,side*t,.112,.504,.093);
  }
  box(g,m.metal,x,y-.195,side*5.56,1.44,1.05,.278);
  box(g,m.bronze,x,y-.147,side*5.374,1.22,.86,.121);
}

function guard(g,m,wall){
  for(const s of [-1,1]){
    const z=s*6.78;
    wall(-20.35,z,-4.13,z,.097);
    box(g,m.charcoal,-12.24,.165,z,16.22,.328,.148);
    box(g,m.metal,-12.24,1.135,z,16.25,.119,.144);
    box(g,m.bronze,-12.24,1.219,z,16.13,.048,.088);
    for(let i=0;i<8;i++){
      const x=-20.23+i*2.287;
      box(g,m.charcoal,x,.687,z,.131,1.133,.119);
      box(g,m.bronze,x,.648,z+s*.081,.060,.728,.039);
    }
    for(let i=1;i<46;i++){
      const x=-20.16+i*.346;
      box(g,m.metal,x,.702,z,.029,.746,.029);
    }
  }
  for(const x of [-20.36,-4.08]){
    wall(x,-6.78,x,6.78,.12);
    box(g,m.charcoal,x,.505,0,.22,1.01,13.59);
    box(g,m.bronze,x,1.061,0,.105,.11,13.60);
    for(const z of [-5,-2.5,0,2.5,5]){
      box(g,m.rust,x,.685,z,.252,.268,.582);
    }
  }
}

function station(g,m,wall,x,z,n,index){
  const direction=Math.sign(z),d=direction;
  box(g,m.charcoal,x,.107,z,2.92,.21,1.62);
  box(g,m.wall,x,.512,z,2.76,.82,1.42);
  box(g,m.bronze,x,.855,z,2.88,.127,1.53);
  box(g,m.metal,x,.949,z,3.04,.116,1.66);
  box(g,m.charcoal,x,1.133,z+d*.543,2.79,.39,.681).rotation.x=-d*.27;
  box(g,m.glassDark,x,1.282,z+d*.47,2.39,.042,.438).rotation.x=-d*.27;
  for(let i=0;i<8;i++){
    const at=x-.99+i*.275;
    box(g,i%3===0?m.amber:m.teal,at,1.306,z+d*(.437+i%2*.058),.112,.028,.068)
      .rotation.x=-d*.27;
    box(g,m.bronze,at,.51,z-d*.725,.037,.381,.024);
  }
  if(n===2){
    for(const s of [-1,1]){
      const at=x+s*.86;
      box(g,m.ink,at,1.014,z-d*.285,.572,.047,.572);
      for(let j=0;j<3;j++)box(g,m.rust,at-.157+j*.146,1.081,z-d*.258,.080,.092,.109)
        .rotation.y=.37+j*.45;
    }
  }else{
    box(g,n===3?m.teal:m.amber,x,1.504,z+d*.693,.12,.092,.084);
    box(g,m.metal,x,1.385,z+d*.694,.13,.222,.103);
  }
  if(index%2===0)box(g,m.brass,x,.203,z-d*.728,2.43,.058,.028);
  barriers(wall,x-1.47,x+1.47,z-.78,z+.78,.060);
}

function roller(g,m,x,y,z,r,length,axis='x'){
  const object=put(g,new CylinderGeometry(r,r,length,16),m,x,y,z);
  if(axis==='x')object.rotation.z=Math.PI/2;
  else object.rotation.x=Math.PI/2;
  return object;
}

function sloping(g,m,x0,x1,y0,y1,z,w,h){
  const rise=y1-y0,run=x1-x0;
  box(g,m,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(run,rise),h,w).rotation.z=Math.atan2(rise,run);
}

function sortingTables(g,m){
  const ore=new DodecahedronGeometry(.18,0);
  for(const s of [-1,1]){
    const z=s*2.82;
    const x0=-18.70,x1=-5.27,y0=.79,y1=1.56;
    sloping(g,m.charcoal,x0,x1,y0,y1,z,2.65,.258);
    for(const side of [-1,1]){
      sloping(g,m.bronze,x0,x1,y0+.246,y1+.246,z+side*1.267,.182,.289);
      sloping(g,m.metal,x0,x1,y0+.405,y1+.405,z+side*1.286,.148,.061);
    }
    for(let i=1;i<32;i++){
      const t=i/32,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
      box(g,i%6===0?m.bronze:m.metal,x,y+.141,z,.095,.066,2.37).rotation.z=.057;
    }
    for(const x of [-17.4,-13.35,-9.0,-6.3]){
      box(g,m.charcoal,x,.431,z,.37,.863,2.25);
      box(g,m.bronze,x,.487,z,.488,.361,1.31);
    }
    for(let i=0;i<19;i++){
      const x=-5.88-(i*.643)%10.93,t=(x-x0)/(x1-x0);
      const lump=put(g,ore,[m.rust,m.charcoal,m.bronze][i%3],x,y0+(y1-y0)*t+.246,z+((i*43)%17-8)*.112);
      lump.rotation.set(i*.43,i*.27,i*.18);lump.scale.setScalar(.44+(i%5)*.13);
    }
  }
  box(g,m.bronze,-12.45,.853,0,2.81,1.704,1.16);
  box(g,m.charcoal,-12.45,2.411,0,1.84,1.638,1.174);
}

function separatorBank(g,m){
  for(const x of [-16.35,-8.55]){
    box(g,m.charcoal,x,.185,0,4.24,.37,8.57);
    for(const z of [-1.24,1.24])box(g,m.charcoal,x,.535,z,3.85,1.071,2.30);
    roller(g,m.metal,x,1.897,0,1.329,3.725);
    for(const d of [-1.89,-1.70,-1.28,-.72,.72,1.28,1.70,1.89]){
      roller(g,Math.abs(d)>1.35?m.bronze:m.charcoal,x+d,1.897,0,1.374,.096);
    }
    for(const d of [-1.997,1.997]){
      roller(g,m.bronze,x+d,1.897,0,1.118,.264);
      roller(g,m.charcoal,x+d+Math.sign(d)*.168,1.897,0,.667,.096);
    }
    for(const s of [-1,1]){
      box(g,m.wall,x,1.186,s*3.26,3.58,.646,1.09);
      box(g,m.glassDark,x,1.192,s*3.829,3.23,.403,.055);
      for(let j=0;j<11;j++)box(g,j%3===0?m.bronze:m.metal,x-1.38+j*.276,1.19,s*3.876,.076,.306,.030);
    }
  }
  box(g,m.wall,-12.45,1.499,0,2.76,2.998,2.10);
  box(g,m.bronze,-12.45,3.162,0,3.014,.33,9.92);
}

function discharge(g,m){
  const funnel=new CylinderGeometry(1.31,.55,1.62,6);
  for(const x of [-16.9,-12.45,-8.05])for(const z of [-2.78,2.78]){
    box(g,m.charcoal,x,.19,z,3.25,.38,3.42);
    box(g,m.wall,x,.86,z,2.32,1.31,2.37);
    put(g,funnel,m.bronze,x,2.433,z).rotation.y=Math.PI/6;
    box(g,m.metal,x,3.36,z,2.647,.28,2.52);
    box(g,m.charcoal,x,1.056,z+Math.sign(z)*1.20,1.81,.36,.16);
    for(const d of [-.53,-.34,-.15,.04,.23,.42]){
      box(g,m.wall,x+d,1.054,z+Math.sign(z)*1.292,.077,.211,.041);
    }
  }
  for(const z of [-4.63,4.63]){
    sloping(g,m.charcoal,-19.11,-5.36,.54,1.23,z,1.248,.389);
    for(let i=0;i<16;i++){
      const t=i/15,x=-19.10+t*13.71,y=.56+t*.68;
      box(g,i%4===0?m.bronze:m.metal,x,y+.202,z,.096,.061,1.14).rotation.z=.05;
    }
  }
  box(g,m.charcoal,-12.45,3.084,0,1.26,.428,9.12);
}

const fit={2:sortingTables,3:separatorBank,4:discharge};
const kits=new WeakMap();

export function buildSorting(floor,m,wall,area){
  const plan=sortingPlan(area);
  if(!plan)return;
  if(!kits.has(m))kits.set(m,new Map());
  const byDeck=kits.get(m);
  if(!byDeck.has(area.n)){
    const prototype=group(plan.name),edges=[];
    const add=(...edge)=>edges.push(edge);
    const [{x,height:y,insideRadius}]=sortingCollars(area);
    const site={x,y,bore:insideRadius/Math.cos(Math.PI/24)};
    shell(prototype,m,add,site);
    guard(prototype,m,add);
    for(const s of [-1,1])collarMesh(prototype,m,s,site);
    for(const [i,x] of [-7.05,-12.45,-17.85].entries()){
      station(prototype,m,add,x,13.38,area.n,i);
      if(i!==1)station(prototype,m,add,x,-13.38,area.n,i);
    }
    fit[area.n](prototype,m);
    byDeck.set(area.n,{room:batch(prototype),edges});
  }
  const {room,edges}=byDeck.get(area.n);
  const [x,z]=sortingPoint(area,0,0);
  const mesh=place(room.clone(),{x,z,y:0,angle:area.tip.axis.angle});
  mesh.name=area.id+' · '+plan.name;
  floor.add(mesh);
  for(const [x,z,u,t,r] of edges)wall(...sortingPoint(area,x,z),...sortingPoint(area,u,t),r);
  return mesh;
}
