import * as THREE from 'three';
import {batch, box, group, put, slab} from './parts.js';

// The Stage 17 plan shows a wild octagonal holding set. The Technical
// Manual cutaway informs the adjoining bays and flared wall treatment.
// Cell orientations, depth, furniture and finishes fit this reconstruction.
const outline=[
  [-3.8,-1.57],[-1.57,-3.86],[1.57,-3.86],[3.8,-1.57],
  [3.8,1.57],[1.57,3.86],[-1.57,3.86],[-3.8,1.57]
];
const ceiling=3.10;

function material(name,color,roughness=.68){
  return new THREE.MeshStandardMaterial({name,color,roughness,metalness:.24,side:THREE.DoubleSide});
}

function fixture(g,name,x,z,angle=0){
  const o=group(name);
  o.position.set(x,0,z);
  o.rotation.y=angle;
  g.add(o);
  return o;
}

function wallFrame(g,name,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  return [
    fixture(g,name,(a[0]+b[0])/2,(a[1]+b[1])/2,-Math.atan2(dz,dx)),
    Math.hypot(dx,dz)
  ];
}

function line(g,m,a,b,z,w,d=w){
  const o=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,
    Math.hypot(b[0]-a[0],b[1]-a[1]),w,d);
  o.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0]);
}

function cutRect(x,y,w,h,c){
  const [a,b,c0,d]=[x-w/2,x+w/2,y-h/2,y+h/2];
  return [[a+c,c0],[b-c,c0],[b,c0+c],[b,d-c],[b-c,d],[a+c,d],[a,d-c],[a,c0+c]];
}

function face(g,m,points,z,depth=0){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  const geom=depth?
    new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}):
    new THREE.ShapeGeometry(shape);
  return put(g,geom,m,0,0,z);
}

function octagon(radius,x=0,z=0){
  return Array.from({length:8},(_,i)=>{
    const a=(i+0.5)*Math.PI/4;
    return [x+radius*Math.cos(a),z+radius*Math.sin(a)];
  });
}

function floorLine(g,m,a,b,y,w){
  const o=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,
    Math.hypot(b[0]-a[0],b[1]-a[1])+.004,.007,w);
  o.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
}

function ring(g,m,r,y,w){
  const points=octagon(r);
  for(const [i,a] of points.entries())floorLine(g,m,a,points[(i+1)%points.length],y,w);
}

function fan(g,m,width,bottom,top,z){
  const h=top-bottom, w=width/2;
  const ribs=[
    [-w*.92,top-.27],[-w*.56,top-.08],[-w*.21,top],
    [w*.21,top],[w*.56,top-.08],[w*.92,top-.27]
  ];
  for(const [i,end] of ribs.entries()){
    const x=(i-2.5)*width*.057;
    line(g,i===2||i===3?m.bronze:m.greenRib,[x,bottom+.15*h],end,z,.065,.046);
  }
  for(const s of [-1,1]){
    line(g,m.charcoal,[s*w*.43,bottom+.038],[s*w*.95,top-.317],z-.014,.098,.032);
  }
  box(g,m.charcoal,0,bottom+.119,z+.014,width*.357,.199,.078);
  box(g,m.teal,0,bottom+.124,z+.059,width*.163,.027,.018);
}

function centralWall(g,m,wall,a,b,decorate=true){
  const [frame,width]=wallFrame(g,'Holding bulkhead',a,b);
  box(frame,m.green,0,ceiling/2,-.049,width,ceiling,.098);
  box(frame,m.charcoal,0,.147,.058,width,.294,.116);
  box(frame,m.bronze,0,.319,.102,width-.017,.054,.059);
  box(frame,m.charcoal,0,2.895,.026,width,.218,.077);
  box(frame,m.luminous,0,2.845,.073,width-.068,.044,.028);
  if(decorate){
    face(frame,m.charcoal,cutRect(0,1.589,width-.15,2.176,.16),.045,.029);
    face(frame,m.patina,cutRect(0,1.589,width-.244,2.091,.15),.077,.021);
    face(frame,m.green,cutRect(0,1.589,width-.395,1.923,.133),.103);
    fan(frame,m,width-.465,.81,2.43,.133);
  }
  wall(...a,...b,decorate?.197:.151);
}

function entry(g,m,wall){
  centralWall(g,m,wall,[-3.8,1.57],[-3.8,1.03],false);
  centralWall(g,m,wall,[-3.8,-1.03],[-3.8,-1.57],false);
  const here=fixture(g,'Staff lobby opening',-3.8,0,Math.PI/2);
  box(here,m.green,0,2.89,-.039,2.06,.42,.078);
  box(here,m.bronze,0,2.696,.100,2.054,.071,.228);
  box(here,m.charcoal,0,2.756,.135,2.04,.064,.280);
  box(here,m.teal,0,2.695,.246,1.55,.022,.032);
  box(here,m.metal,0,.004,.110,2.051,.008,.228);
}

function cellFloor(g,m,depth){
  const deck=[[-1.57,0],[1.57,0],[1.57,-depth],[-1.57,-depth]];
  slab(g,m.deck,deck,-.062,.124);
  slab(g,m.charcoal,deck,ceiling+.055,.110);
  box(g,m.ink,0,.004,-.047,3.09,.008,.086);
  box(g,m.bronze,0,.011,-.029,2.66,.006,.033);
  box(g,m.ink,0,.005,-depth*.51,2.43,.01,depth*.54);
  box(g,m.tile,0,.009,-depth*.51,2.36,.009,depth*.51);
}

function sides(g,m,wall,convert,depth){
  for(const side of [-1,1]){
    box(g,m.green,side*1.565,1.554,-depth/2,.103,3.108,depth);
    box(g,m.charcoal,side*1.488,.13,-depth/2,.079,.26,depth-.027);
    box(g,m.patina,side*1.484,1.653,-depth/2,.059,1.752,depth-.359);
    box(g,m.greenRib,side*1.442,1.59,-depth/2,.047,1.587,depth-.469);
    box(g,m.teal,side*1.412,2.54,-depth*.47,.041,.033,depth*.52);
    wall(...convert(side*1.54,0),...convert(side*1.54,-depth),.138);
  }
  box(g,m.green,0,ceiling/2,-depth-.041,3.18,ceiling,.097);
  box(g,m.charcoal,0,.14,-depth+.049,3.09,.28,.116);
  face(g,m.charcoal,cutRect(0,1.572,2.94,2.282,.18),-depth+.054,.041);
  face(g,m.patina,cutRect(0,1.585,2.75,2.165,.16),-depth+.092,.024);
  face(g,m.green,cutRect(0,1.585,2.56,1.98,.14),-depth+.119);
  fan(g,m,2.30,.89,2.44,-depth+.144);
  wall(...convert(-1.56,-depth),...convert(1.56,-depth),.191);
}

function bunk(g,m,wall,convert,depth){
  const z=-depth+.479;
  const hull=[[-1.04,z-.301],[1.04,z-.301],[1.142,z-.184],[1.142,z+.27],
    [.98,z+.394],[-.98,z+.394],[-1.142,z+.27],[-1.142,z-.184]];
  slab(g,m.charcoal,hull.map(([x,p])=>[x*.874,z+(p-z)*.89]),.134,.266,.009);
  slab(g,m.metal,hull,.338,.209,.02);
  slab(g,m.bronze,hull.map(([x,p])=>[x*.966,z+(p-z)*.958]),.466,.059,.01);
  slab(g,m.cellLinen,hull.map(([x,p])=>[x*.914,z+(p-z)*.898]),.524,.063,.019);
  box(g,m.trim,-.725,.584,z-.019,.383,.067,.430);
  box(g,m.charcoal,0,.383,z+.372,1.64,.042,.039);
  box(g,m.teal,0,.386,z+.398,1.31,.017,.015);
  for(const [i,a] of hull.entries())wall(...convert(...a),...convert(...hull[(i+1)%hull.length]),.036);
}

function field(g,m,wall,convert){
  const opening=[[-1.191,.153],[1.191,.153],[1.224,.341],[1.224,2.297],
    [.982,2.615],[-.982,2.615],[-1.224,2.297],[-1.224,.341]];
  face(g,m.field,opening,.079);
  for(const [i,a] of opening.entries()){
    const b=opening[(i+1)%opening.length];
    line(g,m.charcoal,a,b,.087,.153,.138);
    line(g,m.bronze,a,b,.170,.075,.037);
    line(g,m.teal,a,b,.194,i===0?.025:.018,.019);
  }
  for(const side of [-1,1]){
    const x=1.395*side;
    box(g,m.green,x,1.48,.057,.332,2.96,.265);
    box(g,m.patina,x,1.506,.208,.239,2.839,.054);
    box(g,m.charcoal,x,1.467,.249,.168,.421,.044);
    for(let i=0;i<4;i++){
      box(g,i===3?m.amber:m.teal,x,1.595-i*.068,.277,.096-i*.008,.023,.018);
    }
  }
  box(g,m.green,0,2.936,.041,3.14,.327,.258);
  box(g,m.charcoal,0,2.832,.197,2.51,.087,.071);
  box(g,m.teal,0,2.837,.238,1.403,.029,.022);
  box(g,m.amber,.819,2.837,.239,.087,.021,.023);
  box(g,m.amber,-.819,2.837,.239,.087,.021,.023);
  wall(...convert(-1.57,.122),...convert(1.57,.122),.125);
}

function cell(g,m,wall,title,x,z,angle,depth){
  const inside=fixture(g,title,x,z,angle);
  const convert=(u,v)=>[
    x+Math.cos(angle)*u+Math.sin(angle)*v,
    z-Math.sin(angle)*u+Math.cos(angle)*v
  ];
  cellFloor(inside,m,depth);
  sides(inside,m,wall,convert,depth);
  bunk(inside,m,wall,convert,depth);
  field(inside,m,wall,convert);
  box(inside,m.charcoal,0,2.913,-depth*.60,1.391,.162,.382);
  box(inside,m.luminous,0,2.818,-depth*.59,1.185,.037,.189);
  for(const x of [-.37,0,.37])box(inside,m.greenRib,x,2.788,-depth*.6,.041,.032,.32);
}

function chamberDeck(g,m){
  slab(g,m.deck,outline,-.062,.124);
  slab(g,m.charcoal,outline,ceiling+.055,.110);
  slab(g,m.tile,octagon(2.496),.006,.012);
  ring(g,m.ink,2.49,.015,.12);
  ring(g,m.bronze,2.387,.016,.043);
  ring(g,m.ink,2.18,.014,.023);
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4,x=Math.cos(a),z=Math.sin(a);
    floorLine(g,m.charcoal,[x*2.42,z*2.42],[x*2.06,z*2.06],.017,.038);
    floorLine(g,i%2?m.teal:m.trim,[x*2.34,z*2.34],[x*2.11,z*2.11],.021,.018);
  }
  slab(g,m.green,octagon(2.46),2.966,.268);
  slab(g,m.charcoal,octagon(2.329),2.848,.071);
  ring(g,m.bronze,2.206,2.799,.091);
  ring(g,m.luminous,2.134,2.787,.032);
  ring(g,m.patina,1.101,2.789,.051);
  for(let j=-3;j<=3;j++){
    box(g,m.greenRib,j*.28,2.81,0,.049,.069,1.215);
  }
  box(g,m.luminous,0,2.806,-.676,1.22,.03,.052);
  box(g,m.luminous,0,2.806,.676,1.22,.03,.052);
}

function control(g,m,wall){
  const desk=fixture(g,'Holding status terminal',-2.58,-2.26,.73);
  const base=[[-.483,-.193],[.483,-.193],[.516,.066],[.414,.293],
    [-.414,.293],[-.516,.066]];
  slab(desk,m.charcoal,base,.08,.16);
  slab(desk,m.greenRib,base,.462,.687);
  slab(desk,m.bronze,base,.861,.119);
  const panel=group('Status readout');
  panel.position.set(0,1.025,-.043);
  panel.rotation.x=-.43;
  desk.add(panel);
  face(panel,m.charcoal,cutRect(0,0,.933,.368,.062),-.031,.068);
  face(panel,m.glassDark,cutRect(0,0,.811,.279,.056),.04,.028);
  for(let i=0;i<4;i++){
    box(panel,i===1?m.amber:m.teal,-.081+i*.032,.077-i*.053,.078,.513-i*.074,.017,.016);
  }
  const pts=base.map(([x,z])=>[
    -2.58+Math.cos(.73)*x+Math.sin(.73)*z,
    -2.26-Math.sin(.73)*x+Math.cos(.73)*z
  ]);
  for(const [i,a] of pts.entries())wall(...a,...pts[(i+1)%pts.length],.033);
}

export function holding(palette,wall){
  const root=group('Security holding chamber');
  const m={
    ...palette,
    green:material('Aged green holding panels',0x45605a),
    greenRib:material('Green structural ribs',0x6a8174),
    patina:material('Deep verdigris recess',0x2b4442),
    cellLinen:material('Cell bench upholstery',0x766e62,.91),
    field:new THREE.MeshStandardMaterial({
      name:'Closed transparent cell field',color:0x3bcfc6,emissive:0x198c87,
      emissiveIntensity:.15,transparent:true,opacity:.145,depthWrite:false,
      side:THREE.DoubleSide,forceSinglePass:true,roughness:.8
    })
  };
  chamberDeck(root,m);
  for(const i of [0,2,4,6])centralWall(root,m,wall,outline[i],outline[i+1]);
  entry(root,m,wall);
  cell(root,m,wall,'North holding cell',0,-3.86,0,2.262);
  cell(root,m,wall,'East holding cell',3.8,0,-Math.PI/2,2.365);
  cell(root,m,wall,'South holding cell',0,3.86,Math.PI,2.262);
  control(root,m,wall);
  const merged=batch(root);
  for(const mesh of merged.children){
    if(mesh.material===m.field){
      mesh.castShadow=false;
      mesh.receiveShadow=false;
      mesh.renderOrder=1;
    }
  }
  return merged;
}
