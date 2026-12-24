import {batch,box,group,rad,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {letters} from './fronts.js';
import {insideEdge,mallPoint} from './promenade-plan.js';
import {locate} from './ring-layout.js';

const inner=85.4,half=1.4,streetHalf=1.72;
const delta=Math.asin(streetHalf/insideEdge)/rad;
const street=Math.sqrt(insideEdge**2-streetHalf**2)-inner;
const underside=3.105;

// Printed p. 112 connects the lower corridor to the security gates and
// turbolifts. The six bearings and the 2.8 m passages are fitted.
export const deliveryLinks=[
  [17.5,'gate'],[137.5,'gate'],[257.5,'gate'],
  [86.5,'lift'],[206.5,'lift'],[326.5,'lift'],
].map(([bearing,kind],i)=>{
  const [x,z]=mallPoint(bearing,inner);
  const number=1+i%3;
  return {bearing,kind,half,id:kind+'-'+number,
    name:(kind==='gate'?'Security gate ':'Turbolift lobby ')+number,
    lo:bearing-delta,hi:bearing+delta,mouth:street,pose:{x,z,angle:-bearing*rad}};
});

function local(g,name,x,z,angle=0){
  const child=group(name);
  child.position.set(x,0,z);
  child.rotation.y=angle;
  g.add(child);
  return child;
}
function label(g,m,text,z,angle,accent){
  const part=local(g,text,0,z,angle);
  face(part,m.bronze,[[-1.260,3.028],[1.260,3.028],[1.340,3.104],
    [1.340,3.222],[1.263,3.292],[-1.263,3.292],[-1.340,3.222],[-1.340,3.104]],0,.043);
  box(part,m.charcoal,0,3.168,.049,2.411,.178,.022);
  letters(part,text,m.luminous,2.066,3.168,.116,.063);
  for(const s of [-1,1])box(part,accent,s*1.158,3.166,.064,.035,.085,.013);
}

function frame(g,m,z,accent,outer){
  const limit=outer?1.775:1.585;
  const profile=[[-limit,0],[-half,0],[-half,2.941],[-1.235,3.029],
    [1.235,3.029],[half,2.941],[half,0],[limit,0],[limit,3.295],[-limit,3.295]];
  face(g,m.charcoal,profile,z-.108,.216);
  face(g,m.bronze,profile,z-.132,.024);
  face(g,m.bronze,profile,z+.108,.024);
  box(g,m.metal,0,3.063,z,2.393,.054,.174);
  box(g,m.luminous,0,3.028,z,2.105,.016,.104);
  for(const s of [-1,1]){
    box(g,m.metal,s*1.451,1.387,z,.085,2.747,.242);
    box(g,accent,s*1.456,1.481,z+.127,.039,1.158,.026);
    box(g,accent,s*1.456,1.481,z-.127,.039,1.158,.026);
  }
}
function sides(g,m,s,accent){
  const x=s*(half+.105);
  box(g,m.wall,x,1.613,street/2,.203,3.226,street);
  box(g,m.charcoal,s*1.464,.204,street/2,.112,.408,street);
  box(g,m.bronze,s*1.437,.451,street/2,.065,.075,street);
  box(g,m.bronze,s*1.443,2.745,street/2,.080,.221,street);
  for(const [j,z] of [2.18,5.83,9.49,13.14].entries()){
    const fixture=local(g,'Angular sleeve plate',s*1.523,z,-s*Math.PI/2);
    face(fixture,m.charcoal,[[-1.405,.561],[1.405,.561],[1.405,2.508],
      [.91,2.685],[-.99,2.685],[-1.405,2.380]],.041,.031);
    face(fixture,j%2?m.metal:m.bronze,[[-1.287,.669],[1.292,.669],[1.292,2.416],
      [.832,2.569],[-.913,2.569],[-1.287,2.311]],.073,.023);
    face(fixture,m.wall,[[-1.183,.779],[-.543,.779],[.984,2.434],
      [-.848,2.478],[-1.183,2.214]],.097,.014);
    face(fixture,m.glassDark,[[.516,.872],[1.146,.872],[1.146,1.897],
      [.922,2.056],[.507,1.678]],.098,.016);
    for(let i=0;i<6;i++)
      box(fixture,i===4?accent:m.metal,.863,1.013+i*.126,.118,.327,.027,.009);
    box(fixture,m.luminous,-.531,2.555,.113,.824,.022,.014);
  }
}

function sleeve(m,site){
  const g=group(site.name+' delivery link');
  const accent=site.kind==='gate'?m.amber:m.teal;
  const footprint=[[-1.596,-.08],[1.596,-.08],[1.596,street-.476],
    [streetHalf,street-.102],[streetHalf,street],[-streetHalf,street],
    [-streetHalf,street-.102],[-1.596,street-.476]];
  slab(g,m.deck,footprint,-.083,.166);
  slab(g,m.charcoal,footprint,underside+.085,.17);
  box(g,m.tile,0,.003,street/2,1.94,.006,street-.36);
  for(const s of [-1,1]){
    sides(g,m,s,accent);
    box(g,m.brass,s*1.175,.005,street/2,.046,.007,street-.36);
    box(g,m.ink,s*1.244,.006,street/2,.044,.008,street-.36);
    for(const z of [1.14,4.78,8.43,12.09,street-.45])
      box(g,accent,s*1.178,.009,z,.083,.008,.203);
  }
  for(const z of [.19,3.98,7.66,11.29,street-.064])frame(g,m,z,accent,z>14);
  label(g,m,site.name.toUpperCase(),.044,Math.PI,accent);
  label(g,m,'DELIVERY LOOP',street+.087,0,accent);
  return batch(g);
}

export function deliveryPassages(root,m,wall){
  const links=group('Promenade delivery passages');
  for(const site of deliveryLinks){
    const {pose}=site;
    const g=sleeve(m,site);
    g.position.set(pose.x,0,pose.z);
    g.rotation.y=pose.angle;
    links.add(g);
    for(const s of [-1,1]){
      const line=s*(half+.122);
      wall(...locate(pose,line,0),...locate(pose,line,street+.018),.122);
      wall(...locate(pose,line,street+.018),...locate(pose,s*(streetHalf+.054),street+.018),.118);
    }
  }
  root.add(links);
}
