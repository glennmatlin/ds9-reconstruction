import * as THREE from 'three';
import {box,group,put,slab} from './parts.js';
import {tableCenter} from './wardroom-plan.js';

const halfDepth=.724;
const chairOffset=.815;
const tableDepthScale=.93;
const chairs=[-3.823,-2.548,-1.274,0,1.274,2.548,3.823];

// The wardroom cutaway establishes the long illuminated table, divided
// surface and opposed high-backed seating. The scaled details are fitted.
function outline(w,d,corner,x=0,z=0){
  const [a,b,p,q]=[x-w/2,x+w/2,z-d/2,z+d/2];
  return [[a+corner,p],[b-corner,p],[b,p+corner],[b,q-corner],
    [b-corner,q],[a+corner,q],[a,q-corner],[a,p+corner]];
}

function frame(g,name,x,y,z,angle=0){
  const n=group(name);
  n.position.set(x,y,z);
  n.rotation.y=angle;
  g.add(n);
  return n;
}

function boundary(node,wall,points,r=.023){
  const a=node.rotation.y,c=Math.cos(a),s=Math.sin(a);
  const world=points.map(([x,z])=>[node.position.x+x*node.scale.x*c+z*node.scale.z*s,
    node.position.z-x*node.scale.x*s+z*node.scale.z*c]);
  for(const [i,p] of world.entries())wall(...p,...world[(i+1)%world.length],r);
}

function cylinder(g,m,x,y,z,top,bottom,h,segments=14){
  return put(g,new THREE.CylinderGeometry(top,bottom,h,segments),m,x,y,z);
}

function bevelShape(g,m,points,z,depth,edge){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  const geo=new THREE.ExtrudeGeometry(shape,{
    depth,bevelEnabled:edge>0,bevelSegments:1,bevelThickness:edge,bevelSize:edge,steps:1
  });
  return put(g,geo,m,0,0,z);
}

function stem(g,m,a,b,r){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
  const d=end.clone().sub(start);
  const shaft=put(g,new THREE.CylinderGeometry(r,r,d.length(),6),m,...start.lerp(end,.5));
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
}

function longOctagon(x0,x1,z,chamfer,cut){
  return [[x0+chamfer,-z],[x1-chamfer,-z],[x1,-z+cut],[x1,z-cut],
    [x1-chamfer,z],[x0+chamfer,z],[x0,z-cut],[x0,-z+cut]];
}

function mainTop(g,m){
  const body=longOctagon(-4.80,4.80,halfDepth,.399,.287);
  slab(g,m.charcoal,longOctagon(-4.72,4.72,.688,.393,.279),.720,.142,.011);
  slab(g,m.metal,longOctagon(-4.78,4.78,.711,.401,.290),.791,.120,.012);
  slab(g,m.bronze,longOctagon(-4.801,4.801,.724,.402,.289),.847,.037);
  slab(g,m.trim,longOctagon(-4.787,4.787,.706,.405,.294),.878,.032,.006);
  const tiles=[
    longOctagon(-4.682,-2.069,.628,.325,.235),
    longOctagon(-2.026,2.026,.628,.113,.045),
    longOctagon(2.069,4.682,.628,.325,.235)
  ];
  for(const panel of tiles){
    slab(g,m.charcoal,panel,.896,.018);
    const midpoint=(panel[0][0]+panel[1][0])*.5;
    const rim=panel.map(([x,z])=>[midpoint+(x-midpoint)*.971,z*.963]);
    slab(g,m.lampTop,rim,.909,.018,.004);
  }
  for(const x of [-2.052,2.052]){
    box(g,m.brass,x,.916,0,.037,.021,1.335);
    for(const z of [-.702,.702])box(g,m.bronze,x,.866,z,.043,.105,.037);
  }
  for(const z of [-.708,.708]){
    box(g,m.charcoal,0,.764,z,8.73,.045,.035);
    for(const x of [-3.23,-1.13,1.13,3.23]){
      box(g,m.amber,x,.769,z+Math.sign(z)*.019,1.08,.019,.009);
    }
  }
  return body;
}

function pedestal(g,m){
  slab(g,m.charcoal,longOctagon(-3.856,3.856,.367,.257,.116),.055,.11);
  slab(g,m.metal,longOctagon(-3.687,3.687,.325,.226,.115),.128,.103,.019);
  slab(g,m.charcoal,longOctagon(-3.69,3.69,.252,.237,.113),.344,.378);
  box(g,m.metal,0,.575,0,8.327,.162,.521);
  for(const x of [-2.79,0,2.79]){
    slab(g,m.metal,longOctagon(x-1.02,x+1.02,.309,.232,.136),.362,.438,.013);
    slab(g,m.bronze,longOctagon(x-.787,x+.787,.327,.122,.118),.560,.043);
    for(const side of [-1,1]){
      box(g,m.charcoal,x,.388,side*.324,.973,.166,.062);
      box(g,m.bronze,x,.39,side*.357,.873,.13,.024);
      for(let i=-4;i<=4;i++)box(g,i===4?m.amber:m.charcoal,x+i*.087,.388,side*.373,.047,.057,.018);
    }
  }
}

function endConsole(g,m){
  const terminal=frame(g,'Screen-end tabletop conference control',-4.316,.906,0,-Math.PI/2);
  slab(terminal,m.metal,outline(.689,.438,.068),.050,.088,.013);
  const panel=group('Angled conference controls');
  terminal.add(panel);
  panel.position.set(0,.134,-.029);
  panel.rotation.x=-.412;
  bevelShape(panel,m.bronze,outline(.643,.373,.071),-.028,.049,.006);
  bevelShape(panel,m.glassDark,outline(.554,.295,.054),.021,.015,.002);
  for(let i=0;i<4;i++){
    box(panel,i===1?m.amber:m.teal,-.027+.027*i,.088-i*.054,.042,.387-i*.049,.018,.012);
  }
  for(let i=-2;i<=2;i++)box(terminal,i%2?m.amber:m.teal,i*.106,.104,.145,.064,.020,.041);
}

function chair(g,m,wall,x,side){
  const seat=frame(g,'Wardroom high-back chair',x,0,tableCenter+side*chairOffset,side<0?Math.PI:0);
  cylinder(seat,m.charcoal,0,.050,0,.178,.165,.100,11);
  cylinder(seat,m.metal,0,.188,0,.075,.090,.208,10);
  cylinder(seat,m.bronze,0,.275,0,.089,.090,.059,10);
  cylinder(seat,m.metal,0,.368,0,.067,.063,.202,10);
  for(let i=0;i<5;i++){
    const a=(i+.20)*Math.PI*2/5,dx=Math.cos(a),dz=Math.sin(a);
    stem(seat,m.metal,[dx*.092,.092,dz*.092],[dx*.278,.049,dz*.278],.033);
    cylinder(seat,m.charcoal,dx*.277,.026,dz*.277,.030,.029,.052,7);
  }
  slab(seat,m.metal,outline(.521,.501,.106,0,.006),.449,.084,.013);
  slab(seat,m.upholstery,outline(.488,.471,.105,0,-.001),.513,.079,.025);
  box(seat,m.lightCloth,0,.555,-.116,.347,.007,.020);
  for(const s of [-1,1]){
    stem(seat,m.metal,[s*.204,.456,.146],[s*.260,.675,.081],.024);
    stem(seat,m.bronze,[s*.245,.597,.176],[s*.267,.684,.071],.021);
    const rest=box(seat,m.upholstery,s*.267,.700,.005,.077,.049,.257);
    rest.rotation.y=s*.032;
  }
  const shell=group('Swept back shell');
  seat.add(shell);
  shell.position.set(0,.848,.216);
  shell.rotation.x=.153;
  const back=[
    [-.176,-.278],[.176,-.278],[.241,-.203],[.237,-.030],
    [.192,.119],[.173,.361],[.122,.453],[-.121,.453],
    [-.173,.361],[-.192,.119],[-.237,-.030],[-.241,-.203]
  ];
  bevelShape(shell,m.metal,back,-.032,.075,.014);
  bevelShape(shell,m.upholstery,back.map(([x,y])=>[x*.905,y*.901]),-.071,.048,.017);
  bevelShape(shell,m.backCloth,back.map(([x,y])=>[x*.857,y*.840]),.049,.021,.008);
  box(shell,m.metal,0,.168,.085,.146,.031,.031);
  box(shell,m.lightCloth,0,-.084,-.096,.290,.020,.013);
  boundary(seat,wall,outline(.647,.689,.098,0,.027),.017);
}

export function wardroomTable(g,palette,wall){
  const m={
    ...palette,
    lampTop:new THREE.MeshStandardMaterial({
      name:'Illuminated wardroom tabletop',color:0xdfdbc5,emissive:0xc9cebd,
      emissiveIntensity:.33,roughness:.39,metalness:.13,side:THREE.DoubleSide
    }),
    upholstery:new THREE.MeshStandardMaterial({
      name:'Charcoal meeting chair upholstery',color:0x3a3a42,roughness:.92,side:THREE.DoubleSide
    }),
    lightCloth:new THREE.MeshStandardMaterial({
      name:'Slate chair seam',color:0x686565,roughness:.86,side:THREE.DoubleSide
    }),
    backCloth:new THREE.MeshStandardMaterial({
      name:'Wardroom chair back panel',color:0x4e4c52,roughness:.80,side:THREE.DoubleSide
    })
  };
  const table=frame(g,'Wardroom conference table',0,0,tableCenter);
  // Narrow the tabletop across its short axis to retain the chair arm
  // clearance and both wall-side aisles in the shallower stage footprint.
  table.scale.z=tableDepthScale;
  pedestal(table,m);
  const outside=mainTop(table,m);
  endConsole(table,m);
  boundary(table,wall,outside,.034);
  for(const side of [-1,1])for(const x of chairs)chair(g,m,wall,x,side);
}
