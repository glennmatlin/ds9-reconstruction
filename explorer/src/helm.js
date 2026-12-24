import * as T from 'three';
import {box,put,slab} from './parts.js';

const cushion=new T.MeshStandardMaterial({name:'Stone-blue flight upholstery',color:0x778d9e,roughness:.91});
const piping=new T.MeshStandardMaterial({name:'Flight upholstery stitching',color:0x9babaf,roughness:.88});
const coral=new T.MeshBasicMaterial({name:'Flight display coral',color:0xdd9685});
const lilac=new T.MeshBasicMaterial({name:'Flight display lavender',color:0xb79dce});
const chairBolt=new T.CylinderGeometry(.024,.029,.031,8);

function place(g,name,x,z,rotation=0){
  const unit=new T.Group();
  unit.name=name;
  unit.position.set(x,0,z);
  unit.rotation.y=rotation;
  g.add(unit);
  return unit;
}

function chamfer(w,d,c){
  const x=w/2,z=d/2;
  return [[-x,-z+c],[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c]];
}

function collision(unit,wall,shape,r=.025){
  const s=Math.sin(unit.rotation.y),c=Math.cos(unit.rotation.y);
  const points=shape.map(([x,z])=>[
    unit.position.x+x*unit.scale.x*c+z*unit.scale.z*s,unit.position.z-x*unit.scale.x*s+z*unit.scale.z*c,
  ]);
  points.forEach((p,i)=>wall(...p,...points[(i+1)%points.length],r));
}

function outline(w,h,c){
  const x=w/2,y=h/2;
  return [[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c]];
}

function plate(g,mat,points,x,y,z,depth=.025){
  const shape=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.012,
    bevelThickness:.010,bevelSegments:1});
  return put(g,geo,mat,x,y,z);
}

function seat(g,m,wall,x,z,angle,isMain){
  const unit=place(g,isMain?'Main flight chair':'Side flight chair',x,z,angle);
  const scale=isMain?1:.92;
  const seatPlan=chamfer(.638*scale,.735*scale,.087);
  slab(unit,m.charcoal,chamfer(.61*scale,.66*scale,.112),.066,.132);
  slab(unit,m.enamel,chamfer(.564*scale,.596*scale,.075),.155,.173,.03);
  slab(unit,m.cool,chamfer(.43*scale,.51*scale,.071),.286,.133,.024);
  slab(unit,m.enamel,chamfer(.617*scale,.697*scale,.098),.408,.113,.029);
  slab(unit,cushion,seatPlan,.526,.133,.043);
  for(const side of [-1,1]){
    const strip=chamfer(.065,.623*scale,.024).map(([u,v])=>[u+side*.268*scale,v]);
    slab(unit,piping,strip,.587,.020,.010);
  }
  const back=new T.Group();
  back.position.set(0,.958,.274*scale);
  back.rotation.x=.135;
  unit.add(back);
  const shoulder=[[-.256,-.378],[.256,-.378],[.283,-.226],[.293,.112],
    [.219,.317],[-.219,.317],[-.293,.112],[-.283,-.226]].map(([a,b])=>[a*scale,b]);
  plate(back,m.enamel,shoulder,0,0,-.018,.117);
  plate(back,cushion,shoulder.map(([a,b])=>[a*.896,b*.937]),0,-.012,-.110,.076);
  plate(back,m.cool,outline(.392*scale,.355,.061),0,-.130,.109,.025);
  for(let slot=0;slot<7;slot++){
    const u=(slot-3)*.050*scale;
    box(back,piping,u,-.134,-.125,.012,.310,.012);
    box(back,m.charcoal,u,-.157,.144,.016,.192,.012);
  }
  box(back,m.metal,0,.14,.100,.186,.039,.027);
  box(back,m.azul,0,.142,.122,.131,.014,.014);
  const head=new T.Group();
  head.position.set(0,.367,.030);
  back.add(head);
  for(const sign of [-1,1])box(head,m.metal,sign*.100,-.055,0,.031,.19,.034);
  plate(head,m.enamel,outline(.361*scale,.225,.048),0,.058,-.026,.116);
  plate(head,cushion,outline(.326*scale,.185,.042),0,.059,-.095,.065);
  for(const side of [-1,1]){
    const u=side*.318*scale;
    box(unit,m.charcoal,u,.679,.215,.072,.297,.081);
    slab(unit,m.enamel,chamfer(.100,.375,.043).map(([a,b])=>[a+u,b-.020]),.806,.06,.026);
    slab(unit,cushion,chamfer(.091,.345,.037).map(([a,b])=>[a+u,b-.020]),.850,.046,.015);
    const joint=put(unit,chairBolt,m.metal,u+side*.052,.714,.234);
    joint.rotation.z=Math.PI/2;
  }
  collision(unit,wall,chamfer(.747*scale,.876*scale,.112),.031);
  return unit;
}

function switchRow(g,palette,xc,z,count,spread){
  const pitch=spread/count;
  for(let i=0;i<count;i++){
    const x=xc+(i-(count-1)/2)*pitch;
    box(g,palette[i%palette.length],x,.028,z,pitch*.74,.017,.036);
  }
}

function printedLine(g,m,[ax,az],[bx,bz],thick=.011){
  const part=box(g,m,(ax+bx)/2,.023,(az+bz)/2,Math.hypot(bx-ax,bz-az),.014,thick);
  part.rotation.y=-Math.atan2(bz-az,bx-ax);
}

function navDisplay(g,m,width,depth,mode){
  slab(g,m.glassDark,chamfer(width,depth,.046),.008,.019,.009);
  const gridW=width*.74, gridZ=depth*.63;
  for(let i=0;i<4;i++){
    const z=(i/3-.5)*gridZ;
    printedLine(g,m.cool,[-gridW/2,z],[gridW/2,z],.006);
  }
  for(let i=0;i<7;i++){
    const x=(i/6-.5)*gridW;
    printedLine(g,m.cool,[x,-gridZ/2],[x,gridZ/2],.006);
  }
  if(mode==='range'){
    for(let r=.039;r<gridZ*.48;r+=.042){
      const ring=put(g,new T.RingGeometry(r,r+.007,36),m.azul,0,.040,0);
      ring.rotation.x=-Math.PI/2;
    }
    printedLine(g,m.teal,[-.025,.138],[.144,-.101],.013);
    printedLine(g,m.luminous,[-.146,.035],[-.082,-.009],.014);
  } else {
    const signal=[.16,.08,.115,.02,.053,-.12,-.035,.04,.083,-.026];
    for(let i=1;i<signal.length;i++){
      const sample=j=>[(j/(signal.length-1)-.5)*gridW,signal[j]*depth*1.85];
      printedLine(g,m.azul,sample(i-1),sample(i),.012);
    }
    for(let i=0;i<6;i++){
      const length=(i%3+1)*.012+.023;
      box(g,i%2===0?lilac:coral,gridW*(i/6-.40),.040,-depth*.32,length,.009,.015);
    }
  }
  switchRow(g,[coral,m.amber,lilac,m.azul],0,depth*.389,8,width*.77);
}

function controlDeck(g,m,side,type){
  const panelGroup=new T.Group();
  const w=type==='main'?1.30:1.22;
  panelGroup.name=side<0&&type==='main'?'Pilot flight controls':'Flight console displays';
  panelGroup.position.set(0,.894,type==='main'?.04:-.015);
  panelGroup.rotation.x=.22;
  g.add(panelGroup);
  slab(panelGroup,m.charcoal,chamfer(w,.65,.073),0,.034,.010);
  const readout=new T.Group();
  readout.position.set(side*.318,0,-.085);
  panelGroup.add(readout);
  navDisplay(readout,m,.461,.393,type==='main'?'range':'systems');
  const tracker=new T.Group();
  tracker.position.set(-side*.251,0,-.085);
  panelGroup.add(tracker);
  navDisplay(tracker,m,.421,.382,type==='main'?'systems':'range');
  for(const row of [0,1]){
    const palette=row===0?[m.amber,lilac,coral,m.azul]:[m.azul,m.teal,coral];
    switchRow(panelGroup,palette,.11,row*.058+.172,13,w*.70);
  }
  const interactionMesh=box(panelGroup,m.azul,-.44,.026,.222,.105,.024,.085);
  if(side<0&&type==='main')interactionMesh.name='Pilot controls activation pad';
  return panelGroup;
}

function mainConsole(g,m,wall,side){
  const unit=place(g,side<0?'Port flight console':'Starboard flight console',side*.815,-9.850);
  const bottom=chamfer(1.366,1.06,.14);
  const footwell=chamfer(1.36,.66,.091).map(([x,z])=>[x,z-.15]);
  slab(unit,m.cool,footwell,.360,.672,.019);
  slab(unit,m.enamel,chamfer(1.445,1.08,.171),.752,.20,.031);
  slab(unit,m.enamel,chamfer(1.392,1.034,.151),.851,.049,.018);
  box(unit,m.cool,0,.601,.36,1.23,.077,.139);
  box(unit,m.enamel,0,.653,.386,1.214,.072,.144);
  box(unit,m.azul,0,.659,.466,.57,.020,.024);
  const desk=controlDeck(unit,m,side,'main');
  desk.position.y=.911;
  box(unit,m.cool,0,.765,.553,1.092,.13,.05);
  box(unit,m.charcoal,0,.771,.582,1.018,.083,.024);
  for(let i=0;i<12;i++){
    const shade=[m.azul,lilac,m.amber,m.teal][Math.floor(i/3)];
    box(unit,shade,(i-5.5)*.077,.769,.597,.059,.025,.009);
  }
  for(const s of [-1,1]){
    box(unit,m.cool,s*.563,.761,.519,.099,.098,.1);
    box(unit,m.charcoal,s*.584,.885,.274,.063,.041,.303);
  }
  collision(unit,wall,bottom,.071);
}

function lateralConsole(g,m,wall,side){
  const unit=place(g,side<0?'Port side station':'Starboard side station',
    side*2.17,-7.743,-side*Math.PI/2);
  unit.scale.z=0.62;
  const bounds=chamfer(1.37,.534,.096);
  slab(unit,m.cool, bounds,.350,.656,.021);
  slab(unit,m.enamel,chamfer(1.43,.542,.115),.768,.185,.027);
  slab(unit,m.enamel,chamfer(1.38,.50,.093),.860,.045,.014);
  box(unit,m.rust,0,.610,.276,1.19,.073,.045);
  controlDeck(unit,m,side,'lateral');
  collision(unit,wall,chamfer(1.46,.624,.091),.040);
}

function pedestal(g,m,wall){
  const unit=place(g,'Flight pedestal',0,-8.95);
  const bounds=chamfer(.282,.495,.068);
  slab(unit,m.charcoal,bounds,.087,.174);
  slab(unit,m.enamel,chamfer(.256,.435,.054),.482,.668,.033);
  const bezel=new T.Group();
  bezel.position.set(0,.797,.132);
  bezel.rotation.x=-1.0;
  unit.add(bezel);
  navDisplay(bezel,m,.230,.269,'systems');
  const grip=put(unit,new T.CylinderGeometry(.028,.027,.132,12),m.cool,0,.917,-.095);
  grip.rotation.z=Math.PI/2;
  box(unit,m.azul,0,.579,.243,.131,.024,.030);
  box(unit,m.charcoal,0,.531,.235,.142,.060,.027);
  collision(unit,wall,bounds,.042);
}

// The Danube cutaways establish the four-seated layout and freestanding
// pedestal. Screen content, controls and seat dimensions are reconstructions.
export function helm(m,wall){
  const g=new T.Group();
  g.name='Danube runabout cockpit furnishings';
  for(const side of [-1,1]){
    mainConsole(g,m,wall,side);
    lateralConsole(g,m,wall,side);
    seat(g,m,wall,side*.870,-8.497,0,true);
    seat(g,m,wall,side*1.555,-7.681,-side*Math.PI/2,false);
  }
  pedestal(g,m,wall);
  return g;
}
