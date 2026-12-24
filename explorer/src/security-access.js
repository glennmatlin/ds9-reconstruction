import {group,box,slab,batch} from './parts.js';
import {holding} from './holding.js';
import {letters} from './fronts.js';
import {officeStart,officeEnd,officeReturn,passage,holdingCenter,holdingMouth,chamberX} from './security-plan.js';

function innerFrame(m,width,span){
  const g=group('Staff entrance');
  const wing=(width-span)/2;
  for(const s of [-1,1]){
    const x=s*(span+wing)/2;
    box(g,m.charcoal,x,1.559,0,wing+.04,3.118,.155);
    box(g,m.metal,x,1.43,.086,wing-.075,2.83,.05);
    box(g,m.bronze,x,1.42,.123,wing-.165,2.51,.03);
    for(const sign of [-1,1]){
      box(g,m.ink,s*(span/2+.061),1.28,sign*.11,.12,2.56,.185);
      box(g,m.teal,s*(span/2+.036),1.31,sign*.21,.031,2.31,.025);
    }
    for(let i=0;i<6;i++){
      box(g,m.brass,x,1.43+(i-2.5)*.149,.15,wing-.19,.045,.026).rotation.z=s*.35;
    }
  }
  box(g,m.bronze,0,2.846,0,span+.22,.55,.21);
  box(g,m.charcoal,0,2.821,.116,span+.18,.33,.026);
  letters(g,'HOLDING',m.trim,1.092,2.82,.134,.135);
  box(g,m.metal,0,.003,0,span,.012,.37);
  return g;
}

function desk(hall,m,wall){
  const g=group('Security check-in');
  // The front faces west into the approach and the backing follows the east wall.
  const x=23.60,z=.42;
  g.position.set(x,0,z);g.rotation.y=-Math.PI/2;hall.add(g);
  const face=[[-1.26,.22],[-.84,.70],[1.24,.70],[1.24,-.13],[-.78,-.13],[-1.26,.06]];
  slab(g,m.charcoal,face,.44,.88,.012);
  slab(g,m.bronze,face,.894,.105,.054);
  slab(g,m.glassDark,face,.957,.028);
  for(let i=0;i<face.length;i++){
    const [u,d]=face[i],[a,b]=face[(i+1)%face.length];
    wall(x-d,z+u,x-b,z+a,.108);
  }
  box(g,m.metal,.20,.49,.702,2.08,.55,.047);
  for(const h of [.32,.63])box(g,m.teal,.20,h,.727,1.88,.017,.011);
  const readout=group('Check-in display');
  readout.position.set(.12,1.098,.405);
  readout.rotation.x=-.62;
  g.add(readout);
  box(readout,m.charcoal,0,0,0,1.07,.34,.095);
  box(readout,m.glassDark,0,0,.051,.994,.267,.014);
  for(let j=0;j<7;j++){
    box(readout,j%3?m.teal:m.amber,-.4+j*.132,-.088,.062,.101,.033,.01);
    box(readout,m.trim,-.4+j*.132,.022,.062,.078,.092,.01);
  }
  box(g,m.charcoal,.10,1.854,-.305,2.50,.85,.115);
  box(g,m.glassDark,.10,1.854,-.225,2.37,.696,.06);
  const label=group('Control desk sign');
  label.position.x=.10;
  g.add(label);
  letters(label,'CHECK IN',m.teal,1.41,1.91,.152,-.179);
  for(let i=0;i<13;i++)box(g,i<10?m.brass:m.teal,-.86+i*.16,1.672,-.176,.12,.053,.014);
}

function fittings(g,m){
  const panel=group('Holding threshold');
  panel.position.set(chamberX,0,holdingCenter[1]);panel.rotation.y=-Math.PI/2;g.add(panel);
  box(panel,m.charcoal,0,2.868,.088,2.6,.45,.207);
  letters(panel,'SECURITY',m.trim,1.6,2.865,.149,.204);
  for(const side of [-1,1]){
    box(panel,m.bronze,side*1.115,1.398,.074,.189,2.797,.247);
    box(panel,m.teal,side*1.059,1.367,.202,.029,2.383,.023);
  }
  for(const [x,z,a] of [[16.87,2.18,-.717],[18.67,3.88,-.716],[20.73,4.45,0],
    [22.56,3.15,Math.PI/2],[22.40,.04,Math.PI/2],[23.36,-2.95,-1.04]]){
    const strip=group('Perimeter light');
    strip.rotation.y=a;strip.position.set(x,3.01,z);g.add(strip);
    box(strip,m.charcoal,0,0,0,1.39,.231,.467);
    box(strip,m.bronze,0,-.111,0,1.23,.064,.36);
    box(strip,m.luminous,0,-.153,0,1.08,.038,.246);
    for(let i=-4;i<=4;i++)box(strip,m.metal,i*.11,-.182,0,.022,.034,.358);
  }
}

export function securityAccess(root,m,wall,partition,doorway){
  const hall=group('Security perimeter and control desk');
  const [cx,cz]=holdingCenter;
  const chamber=holding(m,(a,b,c,d,r)=>wall(cx+a,cz+b,cx+c,cz+d,r));
  chamber.position.set(cx,0,cz);root.add(chamber);
  slab(hall,m.deck,passage,-.091,.182);
  slab(hall,m.charcoal,passage,3.17,.1);
  for(let i=0;i<passage.indexOf(officeReturn);i++){
    if(passage[i]!==holdingMouth[0])partition(hall,m,passage[i],passage[i+1],false,wall);
  }
  const span=1.46;
  const width=Math.hypot(officeEnd[0]-officeStart[0],officeEnd[1]-officeStart[1]);
  const door=doorway(hall,root,m,{id:'staff',title:'Security access',outline:[officeEnd,officeStart],span},
    wall,innerFrame(m,width,span));
  desk(hall,m,wall);
  fittings(hall,m);
  root.add(batch(hall));
  return door;
}
