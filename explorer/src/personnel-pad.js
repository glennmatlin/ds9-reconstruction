import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {letters} from './fronts.js';

const half=5.80;
const depth=14.20;
const roof=3.30;
const portal=1.28;
const dampedGreen=new T.MeshStandardMaterial({
  name:'Standby field-sustainer inlay',color:0x657642,emissive:0x668337,
  emissiveIntensity:.39,roughness:.72,metalness:.18,
});
const cooler=new T.MeshStandardMaterial({
  name:'Transport deck ceramic',color:0x3c5054,roughness:.82,metalness:.15,
});
const padCenters=[[-1.29,10.31],[1.29,10.31],[0,11.86]];
const chamber=[
  [-2.96,8.59],[-3.45,9.49],[-3.45,11.33],[-2.66,12.51],[-1.44,13.24],
  [1.44,13.24],[2.66,12.51],[3.45,11.33],[3.45,9.49],[2.96,8.59],
];

function place(g,name,x,z,a=0){
  const unit=group(name);
  unit.position.set(x,0,z);
  unit.rotation.y=a;
  g.add(unit);
  return unit;
}

function outline(w,h,c){
  const x=w/2,y=h/2;
  return [[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c]];
}

function plate(g,m,points,x,y,z,d){
  const profile=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
  return put(g,new T.ExtrudeGeometry(profile,{depth:d,bevelEnabled:false}),m,x,y,z);
}

function panel(g,m,w,h,c,x,y,z,d){
  return plate(g,m,outline(w,h,c),x,y,z,d);
}

function trace(g,m,[ax,ay],[bx,by],z,w,d){
  const line=box(g,m,(ax+bx)/2,(ay+by)/2,z,Math.hypot(bx-ax,by-ay),w,d);
  line.rotation.z=Math.atan2(by-ay,bx-ax);
}

function pipe(g,m,a,b,r){
  const u=new T.Vector3(...a),v=new T.Vector3(...b);
  const mid=u.clone().lerp(v,.5);
  const part=put(g,new T.CylinderGeometry(r,r,u.distanceTo(v),10),m,...mid);
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize());
}

function floor(g,m,x,z,w,d,y){
  return put(g,new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),m,x,y,z);
}

function sign(g,m,label,z,flip,w,y,font=.13){
  const node=place(g,label,0,z,flip?Math.PI:0);
  panel(node,m.bronze,w,.478,.102,0,y,-.049,.07);
  panel(node,m.charcoal,w-.104,.379,.076,0,y,.022,.019);
  panel(node,m.glassDark,w-.263,.288,.06,0,y,.044,.012);
  letters(node,label,m.trim,w-.56,y+.006,font,.059);
  for(const s of [-1,1])box(node,m.teal,s*(w/2-.159),y,.061,.039,.122,.012);
}

function shell(g,m,wall){
  const floorGeometry=new T.BufferGeometry();
  floorGeometry.setAttribute('position',new T.Float32BufferAttribute(
    [-half,0,0,-half,0,depth,half,0,depth,half,0,0],3));
  floorGeometry.setIndex([0,1,2,0,2,3]);
  floorGeometry.computeVertexNormals();
  put(g,floorGeometry,m.deck);
  box(g,m.charcoal,0,roof-.07,depth/2,2*half,.14,depth);
  box(g,m.wall,0,1.582,14.115,2*half,3.164,.17);
  wall(-5.655,14.04,5.655,14.04,.12);
  box(g,m.wall,0,2.975,.196,2*portal,.65,.388);
  box(g,m.charcoal,0,2.719,.414,2.62,.138,.132);
  box(g,m.amber,0,2.653,.485,2.12,.019,.031);
  sign(g,m,'PERSONNEL TRANSPORTER',.121,true,4.52,2.996,.152);
  for(const s of [-1,1]){
    box(g,m.wall,s*(half-.075),1.586,depth/2,.15,3.172,depth);
    box(g,m.charcoal,s*5.692,.181,7.169,.097,.36,13.923);
    box(g,m.bronze,s*5.657,.39,7.168,.075,.057,13.93);
    box(g,m.bronze,s*5.67,2.806,7.169,.098,.179,13.94);
    wall(s*5.53,.031,s*5.53,14.07,.138);
    box(g,m.wall,s*(portal+(half-portal)/2),1.602,.182,half-portal,3.204,.264);
    box(g,m.bronze,s*(portal+.118),1.318,.264,.228,2.635,.525);
    box(g,m.metal,s*(portal+.142),1.222,.499,.203,2.325,.036);
    box(g,m.amber,s*(portal+.145),1.313,.529,.048,1.715,.024);
    wall(s*(portal+.09),.208,s*5.53,.208,.106);
    for(let i=0;i<4;i++){
      const z=1.71+i*3.03;
      const frame=place(g,'Bronze wall cladding',s*5.61,z,-s*Math.PI/2);
      panel(frame,m.charcoal,2.78,2.453,.199,0,1.53,0,.032);
      panel(frame,i%2?m.bronze:m.wall,2.63,2.29,.176,0,1.53,.033,.035);
      plate(frame,m.rust,[[-1.204,.576],[-.487,.451],[.595,2.539],[-.154,2.582],[-1.204,1.342]],
        0,0,.069,.025);
      trace(frame,m.metal,[-.655,.599],[.491,2.338],.102,.033,.022);
      plate(frame,m.charcoal,[[.071,.765],[1.182,.765],[1.182,2.141],[.932,2.391]],
        0,0,.071,.027);
      for(let slot=0;slot<7;slot++)
        box(frame,i===2&&slot===3?m.teal:m.metal,.866,1.37+slot*.137,.114,.405,.031,.018);
      box(frame,m.charcoal,-.057,2.663,.096,2.066,.159,.056);
      box(frame,m.luminous,-.057,2.654,.132,1.678,.046,.026);
    }
  }
  for(const z of [1.12,4.98,8.47,12.91]){
    box(g,m.rust,0,3.114,z,11.21,.159,.396);
    box(g,m.charcoal,0,3.043,z,10.95,.095,.344);
    for(const s of [-1,1]){
      box(g,m.metal,s*3.076,2.986,z,3.861,.054,.212);
      box(g,m.luminous,s*3.076,2.944,z,3.582,.029,.109);
    }
  }
  for(const s of [-1,1]){
    floor(g,m.tile,s*1.02,4.22,.43,8.43,.004);
    floor(g,m.brass,s*1.492,4.22,.056,8.43,.007);
  }
}

function facetedBay(g,m,a,b,index,wall){
  const [x,z]=a,[u,v]=b;
  const dx=u-x,dz=v-z,w=Math.hypot(dx,dz);
  const frame=place(g,'Faceted transporter field-sustainer panel',(x+u)/2,(z+v)/2,
    -Math.atan2(dz,dx));
  wall(x,z,u,v,.181);
  box(frame,m.wall,0,1.55,0,w+.019,3.10,.196);
  const left=-w/2,right=w/2;
  const face=[[left+.08,.336],[right-.08,.336],[right-.08,2.667],
    [right-.219,2.788],[left+.22,2.788],[left+.08,2.667]];
  plate(frame,m.charcoal,face,0,0,-.159,.064);
  const skin=face.map(([x,y])=>[x*.944,1.54+(y-1.54)*.927]);
  plate(frame,index%3?m.bronze:m.rust,skin,0,0,-.187,.03);
  const dark=[
    [left+.192,.521],[right-.192,.521],[right-.192,2.191],[right-.351,2.410],
    [0,2.608],[left+.351,2.410],[left+.192,2.181],
  ];
  plate(frame,m.glassDark,dark,0,0,-.207,.014);
  const strips=Math.max(3,Math.round((w-.35)/.117));
  for(let col=0;col<strips;col++){
    const x=(col+.5-strips/2)*(w-.44)/strips;
    const top=2.47-Math.abs(x)*.30;
    box(frame,m.charcoal,x,(top+.51)/2,-.231,.027,top-.51,.033);
    for(let row=0;row<12;row++){
      const y=.692+row*.148;
      if(y>top-.02)continue;
      box(frame,row===3||row===9?m.bronze:dampedGreen,x,y,-.244,.078,.020,.018);
    }
  }
  for(let i=0;i<dark.length;i++)
    trace(frame,m.brass,dark[i],dark[(i+1)%dark.length],-.239,.025,.034);
  trace(frame,m.metal,[left+.182,.497],[right-.182,.497],-.258,.055,.052);
}

function padPair(g,m,x,z){
  for(const [inner,outer,material,y] of [[0,.357,cooler,.007],[.357,.372,m.trim,.007],[.372,.440,cooler,.007],
    [.440,.474,dampedGreen,.007],[.474,.553,m.metal,.007],[.553,.565,m.charcoal,.007],
    [.565,.592,m.brass,.007]]){
    const geo=inner?new T.RingGeometry(inner,outer,32):new T.CircleGeometry(outer,32);
    put(g,geo.rotateX(-Math.PI/2),material,x,y,z);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    box(g,m.bronze,x+.452*Math.sin(a),.009,z+.452*Math.cos(a),.068,.004,.039).rotation.y=a;
  }
  put(g,new T.CylinderGeometry(.628,.657,.159,16),m.charcoal,x,2.936,z);
  put(g,new T.CylinderGeometry(.536,.561,.085,16),m.bronze,x,2.819,z);
  put(g,new T.CylinderGeometry(.431,.448,.033,24),m.metal,x,2.762,z);
  put(g,new T.CylinderGeometry(.366,.366,.035,24),m.luminous,x,2.736,z);
  put(g,new T.CylinderGeometry(.271,.266,.016,20),cooler,x,2.708,z);
}

function stage(g,m,wall){
  slab(g,cooler,chamber,.003,.006);
  for(const [z,w] of [[8.616,5.86],[8.854,6.10],[9.096,6.40]]){
    floor(g,m.ink,0,z,w,.109,.008);
    floor(g,m.trim,0,z+.049,w-.072,.038,.010);
    for(const s of [-1,1])floor(g,m.amber,s*(w/2-.352),z-.079,.278,.063,.012);
  }
  for(let i=1;i<chamber.length;i++)facetedBay(g,m,chamber[i-1],chamber[i],i,wall);
  for(const pos of padCenters)padPair(g,m,...pos);
  box(g,m.charcoal,0,3.010,8.594,6.421,.318,.67);
  box(g,m.bronze,0,2.827,8.447,6.127,.149,.382);
  box(g,m.amber,0,2.752,8.237,5.624,.027,.051);
  sign(g,m,'TRANSPORTER STANDBY',8.189,true,2.748,2.953,.109);
  for(const s of [-1,1]){
    const pillar=place(g,'Angled transporter portal buttress',s*3.206,8.67,0);
    const edge=[[-.142,.04],[.325,.04],[.527,.317],[.382,2.988],
      [.206,3.168],[-.208,2.992],[-.245,.338]];
    plate(pillar,m.bronze,edge.map(([x,y])=>[s*x,y]),0,0,-.31,.626);
    plate(pillar,m.rust,edge.map(([x,y])=>[s*x*.78,1.53+(y-1.53)*.913]),0,0,-.335,.035);
    box(pillar,m.charcoal,s*.24,1.622,-.368,.078,1.81,.062);
    box(pillar,m.amber,s*.241,1.713,-.404,.031,1.22,.026);
    wall(s*3.304,8.349,s*3.304,9.032,.446);
    const a=[s*2.43,.968,8.57],b=[s*2.46,1.039,8.81],c=[s*2.657,1.071,9.08],d=[s*2.919,1.11,9.37];
    for(const [u,v] of [[a,b],[b,c],[c,d]])pipe(g,m.trim,u,v,.043);
    for(const p of [a,c,d]){
      pipe(g,m.metal,[p[0]+s*.123,.05,p[2]+.063],p,.040);
      box(g,m.bronze,p[0]+s*.125,.048,p[2]+.062,.194,.096,.181);
    }
    wall(a[0],a[2],d[0],d[2],.113);
  }
}

function console(g,m,wall){
  const unit=place(g,'Operator console',3.866,5.03,-Math.PI/2);
  slab(unit,m.charcoal,[[-.970,-.392],[1.048,-.37],[1.233,.082],
    [1.023,.452],[-.954,.452],[-1.204,.137]],.325,.650);
  slab(unit,m.bronze,[[-.943,-.395],[.981,-.396],[1.142,-.25],
    [1.14,.382],[-.986,.407],[-1.18,.268]],.723,.201,.028);
  const board=group('Transporter console readouts');
  board.position.set(0,.956,.005);
  board.rotation.x=.231;
  unit.add(board);
  box(board,m.charcoal,0,-.029,0,2.423,.109,.727);
  for(const x of [-.606,.305]){
    box(board,m.bronze,x,.033,-.025,.771,.034,.509);
    box(board,m.glassDark,x,.053,-.029,.717,.012,.455);
    for(let i=0;i<6;i++){
      const height=.01+(i%3)*.024;
      box(board,i%2?m.teal:m.amber,x+(.093*(i-2.5)),.069,-.114,.059,.013,.073+height);
      box(board,m.cool??m.metal,x+(.093*(i-2.5)),.067,.041,.066,.010,.027);
    }
  }
  for(let i=0;i<9;i++)box(board,i===7?m.red:m.bronze,(i-4)*.227,.062,.236,.179,.019,.078);
  for(const x of [-.886,.886]){
    box(unit,m.rust,x,.278,.397,.422,.401,.116);
    box(unit,m.amber,x,.379,.458,.157,.033,.025);
  }
  for(const [x,z,x2,z2] of [[3.43,3.79,4.33,3.79],[4.33,3.79,4.33,6.28],
    [4.33,6.28,3.43,6.28],[3.43,6.28,3.43,3.79]])wall(x,z,x2,z2,.074);
}

export const padPath=[
  [0,-2.40],[0,.68],[0,3.09],[0,6.02],[0,8.55],[-1.29,10.31],[0,11.86],
  [1.29,10.31],[0,8.55],[2.41,6.18],[2.42,4.57],[1.79,2.75],[0,1.48],[0,-2.40],
];

export function personnelPad(m){
  const g=group('Habitat personnel transporter');
  const walls=[];
  const wall=(...edge)=>walls.push(edge);
  shell(g,m,wall);
  stage(g,m,wall);
  console(g,m,wall);
  // Manual pp. 72–74 supports the personnel units, faceted pressure grids,
  // overhead scanners and operating station. The flush 3-place layout is a
  // fitted Habitat room based on Ops rather than a dimensioned source plan.
  return {
    mesh:batch(g),walls,
    path:padPath,
    views:[
      {name:'Transport chamber',point:[0,6.02],target:[0,11.26],pitch:.03},
      {name:'Operator console',point:[2.42,4.57],target:[4.03,5.05],pitch:-.19},
    ],
  };
}
