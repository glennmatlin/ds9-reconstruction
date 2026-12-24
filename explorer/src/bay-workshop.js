import { ExtrudeGeometry, Shape, Vector2, Vector3 } from 'three';
import { letters } from './fronts.js';
import { box, group, put, slab } from './parts.js';

const padX=25.60, padStations=[-11.80,3.90];

function clipped(x,z,w,d,c) {
  const a=x-w/2,b=x+w/2,n=z-d/2,f=z+d/2;
  return [[a+c,n],[b-c,n],[b,n+c],[b,f-c],[b-c,f],[a+c,f],[a,f-c],[a,n+c]];
}

function plate(g,m,points,z,d) {
  const profile=new Shape(points.map(([x,y])=>new Vector2(x,y)));
  return put(g,new ExtrudeGeometry(profile,{depth:d,bevelEnabled:false}),m,0,0,z);
}

function panel(g,m,x,y,w,h,c,z,d) {
  return plate(g,m,clipped(x,y,w,h,c),z,d);
}

function beam(g,m,a,b,w,d) {
  const start=new Vector3(...a), direction=new Vector3(...b).sub(start);
  const part=box(g,m,...start.addScaledVector(direction,.5),w,direction.length(),d);
  part.quaternion.setFromUnitVectors(new Vector3(0,1,0),direction.normalize());
}

function footprint(wall,x,z,w,d) {
  const a=x-w/2,b=x+w/2,n=z-d/2,f=z+d/2;
  wall(a,n,b,n,.025);wall(b,n,b,f,.025);wall(b,f,a,f,.025);wall(a,f,a,n,.025);
}

function craftPosition(g,m,z,i) {
  const pad=group('Small craft position 0'+(i+1));
  g.add(pad);
  slab(pad,m.ink,clipped(padX,z,12.50,7.50,.24),.004,.008);
  slab(pad,m.tile,clipped(padX,z,12.20,7.20,.26),.009,.008);
  for(const a of [-1,1]) {
    box(pad,m.deck,padX+a*2.68,.014,z,4.99,.007,4.22);
    for(const b of [-1,1]) {
      box(pad,m.brass,padX+a*4.46,.018,z+b*3.052,2.236,.009,.156);
      box(pad,m.brass,padX+a*5.54,.018,z+b*2.502,.156,.009,1.202);
      box(pad,m.brass,padX+a*1.82,.018,z+b*3.052,2.718,.009,.156);
      box(pad,m.metal,padX+a*1.438,.016,z+b*1.326,1.818,.007,.051);
      box(pad,m.bronze,padX+a*2.267,.017,z+b*.978,.134,.007,.698);
      for(const dx of [-.185,.185]) {
        box(pad,m.charcoal,padX+a*5.573+dx,.015,z+b*1.031,.156,.007,.217);
        box(pad,m.amber,padX+a*5.573+dx,.019,z+b*1.031,.074,.007,.102);
      }
    }
    for(const d of [-.95,0,.95])box(pad,m.cream,padX+a*4.564,.017,z+d,.386,.007,.048);
  }
  box(pad,m.cream,padX,.018,z,.922,.008,.055);
  box(pad,m.cream,padX,.018,z,.055,.008,.60);
  const numeral=group('Painted position number');
  numeral.position.set(22.53,.0105,z);
  numeral.rotation.set(-Math.PI/2,-Math.PI/2,0,'YXZ');
  letters(numeral,'0'+(i+1),m.trim,1.10,0,.670,0);
  pad.add(numeral);
}

function cradle(g,m,wall,science) {
  const carrier=group('Swappable module cradle');
  g.add(carrier);
  const x=25.00,z=-6.03;
  const w=science?4.28:4.52;
  footprint(wall,x,z,w,1.816);
  slab(carrier,m.charcoal,clipped(x,z,w,1.80,.139),.156,.312);
  for(const s of [-1,1]){
    slab(carrier,m.bronze,clipped(x,z+s*.649,w-.103,.425,.108),.399,.226);
    box(carrier,m.metal,x,.510,z+s*.652,w-.475,.098,.193);
    for(const u of [-1.44,1.44]){
      box(carrier,m.rust,x+u,.535,z+s*.553,.38,.266,.338);
      box(carrier,m.brass,x+u,.680,z+s*.553,.297,.049,.284);
    }
  }
  for(const u of [-1.71,-.57,.57,1.71]){
    box(carrier,m.trim,x+u,.354,z+.874,.286,.052,.033);
  }
}

function cargo(g,m){
  const part=group('Cargo payload module');
  g.add(part);
  const x=25.00, front=-5.342;
  panel(part,m.metal,x,1.531,4.178,1.767,.283,-6.760,1.345);
  panel(part,m.trim,x,1.591,3.922,1.454,.199,-5.430,.085);
  panel(part,m.bronze,x,1.485,3.623,1.117,.103,front,.045);
  for(const s of [-1,1]){
    const u=x+s*.889;
    panel(part,m.charcoal,u,1.510,1.672,.950,.088,front+.032,.049);
    panel(part,m.wall,u,1.517,1.499,.792,.081,front+.078,.024);
    for(const dx of [-.523,-.260,0,.260,.523]){
      box(part,m.metal,u+dx,1.516,front+.120,.058,.589,.040);
    }
    box(part,m.bronze,u+s*.485,1.323,front+.153,.192,.102,.045);
    box(part,m.amber,u+s*.485,1.336,front+.183,.131,.028,.017);
    box(part,m.charcoal,x+s*1.864,1.154,front-.092,.126,.547,.185);
  }
  for(const z of [-6.553,-5.724]){
    slab(part,m.trim,clipped(x,z,3.88,.257,.080),2.434,.079);
    box(part,m.bronze,x,2.484,z,3.127,.037,.104);
  }
  box(part,m.rust,x,2.280,front-.040,3.192,.096,.255);
  box(part,m.trim,x,2.281,front+.099,.686,.036,.022);
}

function sciencePack(g,m) {
  const part=group('Science payload module');
  g.add(part);
  const x=25.00,front=-5.389;
  panel(part,m.charcoal,x,1.481,3.819,1.695,.281,-6.746,1.400);
  panel(part,m.trim,x,1.708,3.438,1.558,.268,-6.605,1.166);
  panel(part,m.metal,x,1.777,2.818,1.220,.214,front-.057,.143);
  panel(part,m.glassDark,x,1.839,2.583,.730,.144,front+.084,.024);
  for(const dx of [-1.031,-.631,-.229,.229,.631,1.031]){
    box(part,m.metal,x+dx,1.853,front+.110,.072,.561,.034);
  }
  for(const [i,dx] of [-.837,-.422,0,.422,.837].entries()){
    const h=.113+.041*(i%3);
    box(part,m.teal,x+dx,1.729+h/2,front+.118,.214,h,.016);
  }
  for(const s of [-1,1]){
    panel(part,m.bronze,x+s*1.565,1.178,.496,.606,.089,front+.018,.123);
    box(part,m.charcoal,x+s*1.581,1.215,front+.139,.339,.292,.055);
    for(const y of [1.15,1.245,1.34])box(part,m.metal,x+s*1.58,y,front+.179,.262,.024,.024);
    slab(part,m.metal,clipped(x+s*1.12,-6.012,.522,1.042,.101),2.579,.167);
    box(part,m.teal,x+s*1.120,2.674,-6.023,.313,.028,.565);
  }
  slab(part,m.bronze,clipped(x,-6.041,.633,1.199,.125),2.593,.217);
  slab(part,m.glassDark,clipped(x,-6.041,.432,.910,.114),2.721,.064);
}

function inspection(g,m,wall,science) {
  const arch=group(science?'Diagnostic gantry':'Handling gantry');
  g.add(arch);
  const z=-6.21, columns=[22.34,27.85];
  for(const [i,x] of columns.entries()){
    const s=i===0?1:-1;
    footprint(wall,x,z,.612,1.06);
    slab(arch,m.bronze,clipped(x,z,.612,1.06,.096),.104,.208);
    const shape=[[x-.222,.194],[x+.222,.194],[x+.197,2.949],
      [x+s*.554,3.887],[x+s*.298,4.120],[x-.204,3.533]];
    plate(arch,m.metal,shape,z-.323,.646);
    box(arch,m.charcoal,x,1.514,z+.340,.214,2.594,.061);
    box(arch,m.brass,x,1.593,z+.383,.078,1.365,.038);
    box(arch,m.luminous,x,2.063,z+.405,.085,.493,.022);
    box(arch,m.charcoal,x,3.518,z,.493,.162,.803);
    beam(arch,m.bronze,[x,3.01,z+.350],[x+s*.579,4.126,z+.350],.084,.062);
  }
  const mid=(columns[0]+columns[1])/2;
  box(arch,m.charcoal,mid,4.060,z,5.80,.551,.766);
  box(arch,m.metal,mid,4.281,z,5.92,.242,.814);
  box(arch,m.rust,mid,4.104,z+.393,5.60,.121,.083);
  for(let i=-6;i<=6;i++)box(arch,m.charcoal,mid+i*.410,4.295,z+.418,.226,.080,.028);
  box(arch,m.luminous,mid,3.805,z+.292,4.52,.033,.102);
  if(science){
    for(const s of [-1,1]){
      const x=mid+s*1.035;
      beam(arch,m.metal,[x,3.843,z],[x+s*.238,3.283,z+.453],.193,.201);
      slab(arch,m.bronze,clipped(x+s*.238,z+.453,.567,.585,.113),3.240,.171);
      slab(arch,m.teal,clipped(x+s*.238,z+.453,.355,.376,.087),3.137,.031);
    }
  }else{
    const x=mid-.370;
    box(arch,m.metal,x,3.869,z,1.154,.235,.567);
    for(const s of [-1,1]){
      beam(arch,m.bronze,[x+s*.202,3.766,z],[x+s*.121,3.193,z],.046,.049);
    }
    box(arch,m.rust,x,3.170,z,.563,.174,.380);
    box(arch,m.brass,x,3.064,z,.431,.058,.270);
  }
}

function console(g,m,wall,science) {
  const node=group(science?'Science bench console':'Cargo handling console');
  g.add(node);
  const x=27.599,z=-4.739;
  footprint(wall,x,z,.901,.678);
  slab(node,m.charcoal,clipped(x,z,.898,.674,.097),.098,.196);
  slab(node,m.bronze,clipped(x,z,.649,.437,.072),.508,.836);
  slab(node,m.metal,clipped(x,z,.892,.670,.095),.964,.157);
  const display=group('Angled service readout');
  display.position.set(x,1.105,z-.078);
  display.rotation.x=-.38;
  node.add(display);
  box(display,m.charcoal,0,0,0,.764,.406,.083);
  box(display,m.glassDark,0,0,.054,.669,.313,.025);
  for(let i=0;i<6;i++){
    const y=.050+((i*3)%5)*.018;
    box(display,i===1?m.amber:science?m.teal:m.trim,(i-2.5)*.088,-.088+y/2,.072,.043,y,.013);
  }
  box(node,m.trim,x,.886,z+.303,.399,.032,.060);
}

export function bayWorkshop(g,m,wall,variant) {
  if(variant!==1 && variant!==2)throw new RangeError('Unknown hangar workshop variant '+variant);
  const area=group('Small craft positions and payload servicing');
  g.add(area);
  for(const [i,z] of padStations.entries())craftPosition(area,m,z,i);
  const science=variant===2;
  const cell=group(science?'Science module service cell':'Cargo module service cell');
  area.add(cell);
  cradle(cell,m,wall,science);
  if(science)sciencePack(cell,m);
  else cargo(cell,m);
  inspection(cell,m,wall,science);
  console(cell,m,wall,science);
}
