import {CylinderGeometry,ExtrudeGeometry,Path,Shape} from 'three';
import {box,group,put,slab} from './parts.js';
import {alongBed,bedCenter,bedRim,examLength,hoodCenter,hoodRadius,rake,recoveryReturn,screen} from './exam-plan.js';

function chord(root,m,a,b,y,h,d){
  const [x,z]=a,[u,v]=b;
  const beam=box(root,m,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z)+.004,h,d);
  beam.rotation.y=-Math.atan2(v-z,u-x);
  return beam;
}
function flange(root,m,inner,outer,y,depth,start=0,end=2*Math.PI){
  const [x,z]=hoodCenter;
  const profile=new Shape();
  profile.absarc(0,0,outer,-start,-end,true);
  if(end-start===2*Math.PI){
    const hole=new Path();
    hole.absarc(0,0,inner,0,2*Math.PI,false);
    profile.holes.push(hole);
  }else{
    profile.lineTo(inner*Math.cos(end),-inner*Math.sin(end));
    profile.absarc(0,0,inner,-end,-start,false);
  }
  const geo=new ExtrudeGeometry(profile,{depth,bevelEnabled:false,curveSegments:end-start>6?48:5});
  geo.rotateX(-Math.PI/2);
  put(root,geo,m,x,y-depth/2,z);
}

function hood(root,m){
  const g=group('Suspended examination ring');
  root.add(g);
  const R=hoodRadius,[x,z]=hoodCenter;
  flange(g,m.metal,R-.215,R,2.927,.128);
  flange(g,m.bronze,R-.201,R-.017,2.837,.052);
  flange(g,m.charcoal,R-.213,R-.011,2.632,.125);
  flange(g,m.trim,R-.153,R-.066,2.550,.039);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const radial=r=>[x+Math.cos(a)*r,z+Math.sin(a)*r];
    chord(g,m.metal,radial(R-.20),radial(R-.023),2.752,.122,.062);
    if(i%2===0)chord(g,m.charcoal,radial(R-.196),radial(R-.044),3.055,.13,.128);
    flange(g,m.luminous,R-.133,R-.086,2.521,.021,a+.025,a+Math.PI/6-.025);
  }
  // A fine inlay under the frame marks the outline without a raised step.
  flange(g,m.metal,R-.038,R,.002,.004);
  flange(g,m.trim,R-.080,R-.067,.002,.004);
}

function headwall(root,m,wall,display){
  // The ring's lowest trim is at 2.5105 m. Cap the panels beneath it
  // so the wall skin cannot project through the opening overhead.
  const bank=group('Faceted diagnostic headwall');
  root.add(bank);
  for(const [i,b] of screen.slice(1).entries()){
    const a=screen[i];
    wall(...a,...b,.145);
    const cell=group('Headwall panel '+(i+1));
    const w=Math.hypot(b[0]-a[0],b[1]-a[1]);
    cell.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
    cell.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    bank.add(cell);
    box(cell,m.metal,0,1.24,0,w+.028,2.48,.09);
    box(cell,m.charcoal,0,.135,.055,w,.27,.060);
    box(cell,m.wall,0,.632,.054,w-.054,.69,.037);
    box(cell,m.bronze,0,1.026,.077,w,.079,.089);
    box(cell,m.trim,0,1.797,.051,w-.036,1.238,.028);
    if(i>=1&&i<=3){
      const recess=group('Angled diagnostic recess');
      recess.position.set(0,1.641,.075);
      cell.add(recess);
      display(recess,m,w-.175,i===2?.66:.469,i===2);
    }else{
      box(cell,m.wall,0,1.63,.082,w-.077,1.005,.05);
      for(const side of [-1,1])box(cell,m.metal,side*.18*w,1.67,.119,.023,.63,.038);
    }
    box(cell,m.charcoal,0,2.33,.062,w,.265,.104);
    box(cell,m.luminous,0,2.35,.117,w-.132,.060,.012);
    box(cell,m.trim,0,2.485,.054,w,.05,.164);
    for(const d of i===0?[-1,1]:[1]){
      box(cell,m.bronze,d*w/2,1.255,.017,.048,2.510,.168);
    }
  }
}

function tracedBed(root,m,wall,pad){
  const g=group('Primary biobed');
  root.add(g);
  const [x,z]=bedCenter;
  const fit=(u,v)=>bedRim.map(([a,b])=>{
    const c=Math.cos(rake),s=Math.sin(rake);
    return alongBed(((a-x)*c+(b-z)*s)*u,((b-z)*c-(a-x)*s)*v);
  });
  slab(g,m.charcoal,fit(.68,.71),.082,.164);
  slab(g,m.metal,fit(.51,.56),.334,.34);
  slab(g,m.bronze,fit(.59,.64),.53,.06);
  slab(g,m.charcoal,fit(.89,.80),.61,.10);
  slab(g,m.wall,bedRim,.707,.094);
  slab(g,m.trim,fit(.96,.92),.775,.042);
  slab(g,pad,fit(.86,.75),.836,.08);
  const head=group('Contoured head support');
  head.position.set(x,0,z);head.rotation.y=-rake;g.add(head);
  const u=examLength/2-.50;
  box(head,pad,u,.919,0,.38,.086,.592);
  for(const side of [-1,1]){
    box(head,m.charcoal,u,.921,side*.361,.42,.138,.072);
    box(head,m.teal,u,.960,side*.401,.20,.019,.012);
    box(head,m.metal,-.412,.685,side*.395,1.12,.102,.062);
    box(head,m.teal,-.412,.683,side*.43,.71,.016,.012);
  }
  for(const [i,a] of bedRim.entries())wall(...a,...bedRim[(i+1)%bedRim.length],.036);
}

function recovery(root,m,wall){
  const g=group('Curved recovery screen');
  root.add(g);
  for(const [i,b] of recoveryReturn.slice(1).entries()){
    const a=recoveryReturn[i];
    wall(...a,...b,.085);
    for(const [mat,y,h,w] of [
      [m.charcoal,.11,.22,.155],[m.wall,.643,.846,.120],
      [m.bronze,1.105,.078,.157],[m.metal,1.54,.792,.09],
      [m.trim,1.987,.103,.131],[m.charcoal,2.557,.180,.17],
      [m.luminous,2.444,.047,.075]
    ])chord(g,mat,a,b,y,h,w);
  }
  for(const p of [recoveryReturn[0],recoveryReturn[2],recoveryReturn.at(-1)]){
    put(g,new CylinderGeometry(.083,.083,3.12,12),m.metal,p[0],1.56,p[1]);
    put(g,new CylinderGeometry(.093,.093,.206,12),m.bronze,p[0],2.537,p[1]);
  }
}

export function examinationBay(root,m,wall,display,pad){
  hood(root,m);
  headwall(root,m,wall,display);
  tracedBed(root,m,wall,pad);
  recovery(root,m,wall);
}
