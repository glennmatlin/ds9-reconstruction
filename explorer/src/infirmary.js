import * as T from 'three';
import {examinationBay} from './exam-bay.js';
import {alongBed,rake} from './exam-plan.js';
import {suites,midpoint} from './stage.js';
import {box,put,slab} from './parts.js';

const medicalBlue = new T.MeshStandardMaterial({
  name:'Infirmary blue upholstery',color:0x426f83,roughness:.92,
});
const displayBlue = new T.MeshBasicMaterial({name:'Medical display cyan',color:0x5ae0e4});
const lens = new T.MeshStandardMaterial({
  name:'Medical instrument light',color:0xcdeaf1,emissive:0xcaf1ff,emissiveIntensity:.82,
});

function placement(parent,name,x,z,angle=0){
  const child=new T.Group();
  child.name=name;
  child.position.set(x,0,z);
  child.rotation.y=angle;
  parent.add(child);
  return child;
}

function collision(part,wall,points,radius=.043){
  const c=Math.cos(part.rotation.y);
  const s=Math.sin(part.rotation.y);
  const outline=points.map(([x,z])=>[
    part.position.x+x*c+z*s,part.position.z-x*s+z*c,
  ]);
  outline.forEach((p,i)=>wall(...p,...outline[(i+1)%outline.length],radius));
}

function beam(g,m,a,b,width=.016,depth=.024){
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const part=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,0,length,width,depth);
  part.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0]);
  return part;
}

function bevelPlan(width,length,cut){
  const x=width/2,z=length/2;
  return [[-x,-z+cut],[-x+cut,-z],[x-cut,-z],[x,-z+cut],
    [x,z-cut],[x-cut,z],[-x+cut,z],[-x,z-cut]];
}

function statusDisplay(g,m,width,height,variation){
  box(g,m.charcoal,0,0,0,width+.095,height+.10,.076);
  box(g,m.trim,0,0,.049,width+.043,height+.044,.031);
  box(g,m.glassDark,0,0,.070,width,height,.018);
  const surface=new T.Group();
  surface.position.z=.082;
  g.add(surface);
  const left=-width*.39, right=width*.39;
  for(const guide of [-.24,-.04,.17]) {
    beam(surface,m.metal,[left,height*guide],[right,height*guide],.008,.006);
  }
  const samples=variation?[.03,.06,.02,.18,.25,-.17,.045,.018,.062,.037]
    :[-.02,.014,.004,.20,-.19,.08,.038,-.039,.011,0];
  for(let i=1;i<samples.length;i++){
    const map=(n)=>[left+(right-left)*n/(samples.length-1),samples[n]*height];
    beam(surface,displayBlue,map(i-1),map(i),.012,.009);
  }
  for(let i=0;i<7;i++){
    box(surface,i===2?m.amber:m.teal,right-i*.072,-height*.37,0,.041,.018,.007);
  }
  box(surface,m.trim,-width*.32,height*.351,0,width*.14,.011,.009);
  box(surface,m.trim,-width*.06,height*.351,0,width*.25,.011,.009);
}

function bed(g,m,wall,x,z,heading,main=false,name=main?'Primary biobed':'Recovery biobed'){
  const unit=placement(g,name,x,z,heading);
  const plan=bevelPlan(.84,2.19,.142);
  slab(unit,m.charcoal,bevelPlan(.49,1.57,.13),.121,.206,.018);
  slab(unit,m.metal,bevelPlan(.55,1.33,.103),.309,.334,.027);
  slab(unit,m.rust,bevelPlan(.61,1.51,.116),.529,.134,.022);
  slab(unit,m.charcoal,bevelPlan(.795,2.145,.135),.638,.121,.02);
  slab(unit,m.wall,plan,.73,.127,.024);
  slab(unit,m.trim,bevelPlan(.76,2.04,.118),.796,.034,.012);
  slab(unit,medicalBlue,bevelPlan(.653,1.75,.103),.833,.064,.026);
  const pillowPlan=bevelPlan(.55,.38,.085).map(([a,b])=>[a,b-.65]);
  slab(unit,medicalBlue,pillowPlan,.878,.082,.022);
  for(const side of [-1,1]){
    box(unit,m.charcoal,side*.431,.737,0,.040,.068,1.01);
    box(unit,lens,side*.454,.737,.15,.013,.018,.43);
    box(unit,m.bronze,side*.415,.71,.80,.077,.132,.23);
    box(unit,m.teal,side*.454,.74,.80,.016,.036,.060);
    box(unit,m.rust,side*.325,.94,-.85,.081,.17,.197);
  }
  box(unit,m.charcoal,0,.933,-.925,.59,.16,.13);
  box(unit,m.teal,0,.95,-.994,.37,.031,.019);
  collision(unit,wall,bevelPlan(.94,2.22,.13),.024);
}

function station(g,m,wall){
  // The earlier pedestal stood partly behind both adjoining wall skins.
  // Seat the wall bracket on the finished middle flat.
  const [a,b]=suites[0].outline.slice(12,14);
  const unit=placement(g,'Diagnostic station',...midpoint(a,b),Math.atan2(a[1]-b[1],b[0]-a[0]));
  box(unit,m.bronze,0,1.382,.129,.786,1.34,.078);
  box(unit,m.metal,0,1.49,.206,.745,1.04,.092);
  const display=placement(unit,'Diagnostic monitor',0,.270);
  display.position.y=1.592;
  statusDisplay(display,m,.686,.479,true);
  box(unit,m.charcoal,0,1.039,.298,.844,.087,.371).rotation.x=-.177;
  box(unit,m.trim,0,1.088,.303,.773,.027,.311).rotation.x=-.177;
  for(let i=0;i<8;i++){
    box(unit,i===1?m.amber:m.teal,(i-3.5)*.078,1.119,.376,.054,.016,.049).rotation.x=-.177;
  }
  for(const side of [-1,1]){
    const seat=box(unit,m.metal,side*.271,.881,.268,.066,.068,.330);
    seat.rotation.x=-.67;
  }
  collision(unit,wall,bevelPlan(.862,.389,.043).map(([x,z])=>[x,z+.296]),.021);
}

function console(g,m,wall,x,z,angle){
  const unit=placement(g,'Bedside monitor',x,z,angle);
  const width=.63;
  slab(unit,m.charcoal,bevelPlan(width+.13,.55,.085),.082,.134,.015);
  slab(unit,m.rust,bevelPlan(width*.81,.35,.073),.58,1.02,.022);
  for(const side of [-1,1])box(unit,m.trim,side*(width*.35),.65,.092,.055,.72,.132);
  box(unit,m.charcoal,0,.985,.11,width+.047,.123,.51).rotation.x=-.22;
  box(unit,m.metal,0,1.053,.13,width-.085,.057,.413).rotation.x=-.22;
  for(let i=0;i<6;i++){
    box(unit,i%3===1?m.amber:m.teal,(i-2.5)*(width-.13)/6,1.083,.240,.050,.016,.036);
  }
  const screen=new T.Group();
  screen.position.set(0,1.25,.020);
  screen.rotation.x=-.33;
  unit.add(screen);
  statusDisplay(screen,m,width-.105,.27,false);
  collision(unit,wall,bevelPlan(width+.153,.80,.095).map(([a,b])=>[a,b+.098]));
}

function sampleCabinet(g,m,wall,x,z,angle){
  const unit=placement(g,'Medical supply cabinet',x,z,angle);
  slab(unit,m.charcoal,bevelPlan(1.18,.45,.055),.093,.166,.01);
  box(unit,m.wall,0,.540,0,1.13,.92,.423);
  box(unit,m.trim,0,1.013,.012,1.17,.059,.48);
  for(const side of [-1,1]){
    box(unit,m.bronze,side*.324,.505,.222,.49,.777,.047);
    box(unit,m.metal,side*.176,.75,.255,.17,.026,.027);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.143;
    put(unit,new T.CylinderGeometry(.033,.039,.12,8),i%2?m.trim:medicalBlue,x,1.102,.047);
    put(unit,new T.CylinderGeometry(.034,.034,.028,8),m.metal,x,1.172,.047);
  }
  box(unit,m.charcoal,.455,1.065,.025,.153,.051,.145);
  collision(unit,wall,bevelPlan(1.19,.51,.056));
}

function ceilingLamp(g,m,x,z,heading,primary){
  const unit=placement(g,primary?'Articulated examination light':'Recessed medical ceiling light',x,z,heading);
  if(primary){
    put(unit,new T.CylinderGeometry(.22,.22,.086,16),m.charcoal,0,3.073,0);
    put(unit,new T.CylinderGeometry(.069,.069,.34,10),m.metal,0,2.868,0);
    box(unit,m.charcoal,0,2.70,.24,.139,.11,.536);
    box(unit,m.metal,0,2.535,.48,.103,.35,.115);
    const rim=put(unit,new T.CylinderGeometry(.373,.398,.126,24),m.trim,0,2.37,.48);
    rim.scale.z=.77;
    const chief=put(unit,new T.CylinderGeometry(.337,.337,.047,24),m.charcoal,0,2.282,.48);
    chief.scale.z=.79;
    for(const [x,z] of [[-.172,-.09],[.0,-.09],[.172,-.09],[-.172,.09],[.0,.09],[.172,.09]]){
      put(unit,new T.CylinderGeometry(.064,.064,.023,14),lens,x,2.248,z+.48);
    }
  } else {
    slab(unit,m.charcoal,bevelPlan(.57,1.51,.146),3.035,.136,.014);
    slab(unit,m.trim,bevelPlan(.504,1.423,.132),2.97,.045,.012);
    for(let i=0;i<7;i++)box(unit,lens,0,2.941,.163*(i-3),.366,.022,.123);
  }
}

// The Stage 17 drawing places a primary bed in the rounded end bay. The
// cutaway supports the pedestals and monitors. Clearances are fitted here.
export function furnishInfirmary(g,m,wall){
  const room=new T.Group();
  room.name='Infirmary furnishings';
  g.add(room);
  examinationBay(room,m,wall,statusDisplay,medicalBlue);
  bed(room,m,wall,-13.05,5.41,1.19);
  console(room,m,wall,-10.68,6.29,-.22);
  station(room,m,wall);
  sampleCabinet(room,m,wall,-13.39,3.51,0);
  ceilingLamp(room,m,...alongBed(.59,0),-Math.PI/2-rake,true);
  ceilingLamp(room,m,-12.76,5.41,1.19,false);
  ceilingLamp(room,m,-14.75,4.29,Math.PI/2,false);
  return room;
}

export {bed as clinicBed,console as clinicConsole,ceilingLamp as clinicLamp};
