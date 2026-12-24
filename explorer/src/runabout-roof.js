import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {chamfered,molded} from './runabout-glazing.js';

// Measured from midships, positive z toward the stern. The two plans
// bracket the centre of the raised cap at 3.32 to 3.36 m aft.
const capZ=3.35;

function pad(g,m,x,y,z,w,h,d,b) {
  const a=w/2,c=d/2;
  const loop=[[-a+b,-c],[a-b,-c],[a,-c+b],[a,c-b],[a-b,c],[-a+b,c],[-a,c-b],[-a,-c+b]];
  return slab(g,m,loop.map(([u,v])=>[x+u,z+v]),y,h);
}

function core(g,m) {
  pad(g,m.enamel,0,3.562,capZ,2.276,.278,2.096,.236);
  pad(g,m.metal,0,3.715,capZ,2.108,.038,1.946,.19);
  pad(g,m.cool,0,3.751,capZ,1.991,.042,1.867,.18);
  const ring=(material,top,base,bottom,height)=>{
    put(g,new T.CylinderGeometry(top,base,height,48),material,0,bottom+height/2,capZ);
  };
  ring(m.charcoal,.837,.889,3.763,.074);
  ring(m.alloy,.798,.835,3.831,.111);
  ring(m.metal,.738,.801,3.937,.046);
  ring(m.charcoal,.683,.693,3.978,.019);
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    box(g,m.cool,.4*Math.sin(a),4.008,capZ+.4*Math.cos(a),.086,.032,.539).rotation.y=a;
  }
  ring(m.metal,.264,.294,3.99,.048);
  ring(m.enamel,.195,.222,4.035,.015);
}

function banks(g,m,z) {
  pad(g,m.charcoal,0,3.475,z,2.39,.079,1.55,.069).name='Roof bank bed';
  for(const side of [-1,1]){
    const x=side*.48;
    box(g,m.cool,x,3.536,z,.712,.05,1.496).name='Roof bank base';
    for(let j=0;j<4;j++){
      const along=z+(j-1.5)*.362;
      box(g,m.metal,x,3.6,along,.61,.086,.324).name='Roof bank block';
      box(g,m.enamel,x,3.647,along,.436,.022,.245).name='Roof bank lid';
    }
    const cheek=side*1.043;
    box(g,m.enamel,cheek,3.589,z,.238,.16,1.539);
    for(let j=0;j<9;j++){
      box(g,m.charcoal,cheek,3.674,z+(j-4)*.16,.197,.014,.066);
    }
  }
  box(g,m.metal,0,3.55,z,.161,.088,1.527);
}

function forward(g,m,belt) {
  // Two slopes and the recessed five-bar intake ahead of the roof break.
  pad(g,m.charcoal,0,3.077,-4.57,1.236,.029,.685,.048).name='Fore grille bed';
  for(let j=-2;j<=2;j++)box(g,m.metal,0,3.103,-4.57+j*.128,1.137,.028,.066);
  for(const side of [-1,1]){
    pad(g,m.enamel,side*.866,3.106,-2.73,.835,.104,.51,.043);
    for(let j=0;j<3;j++)box(g,m.cool,side*(.613+j*.248),3.166,-2.73,.19,.026,.362);
    box(g,m.rust,side*.155,3.079,-3.33,.062,.011,1.668);
  }
  belt(g,m.enamel,[[-1.46,1.282,3.043,3.197,.055],
    [-.87,1.287,3.125,3.367,.097],[.054,1.281,3.292,3.653,.113],
    [.689,1.277,3.39,3.679,.128]]);
  for(const side of [-1,1]) {
    const lip=[[-1.46,3.197],[-.87,3.367],[.054,3.653]];
    for(let i=1;i<lip.length;i++){
      const [a,h]=lip[i-1], [b,k]=lip[i];
      const stripe=box(g,m.rust,side*.155,(h+k)/2+.003,(a+b)/2,.056,.011,Math.hypot(k-h,b-a));
      stripe.rotation.x=-Math.atan2(k-h,b-a);
    }
  }
}

export function browCastings(m) {
  const g=group('Runabout paired brow panels');
  const map=(x,z,d)=>[x,d,z];
  for(const side of [-1,1]){
    const base=group(side<0?'Port brow':'Starboard brow');
    base.position.set(side*.860,0,-.149);
    g.add(base);
    const wells=[-.307,.307].map(x=>chamfered(x,-.110,.518,.724,.029));
    // The raised outer rails wrap around the two open wells and a transverse duct.
    const duct=chamfered(0,.434,1.139,.192,.016);
    const rim=chamfered(0,0,1.282,1.186,.043);
    molded(base,m.alloy,'Brow carrier',rim,[...wells,duct],map,-.046,.092);
    pad(base,m.charcoal,0,.018,0,1.250,.055,1.133,.035).name='Pocket bed';
    for(const x of [-.307,.307]){
      for(let i=0;i<6;i++){
        const slat=box(base,m.metal,x,.048,-.407+i*.119,.473,.020,.044);
        slat.rotation.x=-.31;
        slat.name='Recessed louver';
      }
      box(base,m.enamel,x,.093,-.505,.526,.022,.033).name='Lower reveal';
    }
    for(const end of [-1,1]){
      box(base,m.metal,end*.508,.067,.433,.056,.059,.205).name='Duct ferrule';
      box(base,m.enamel,end*.609,.093,-.081,.032,.034,.911).name='Outer rail';
    }
    box(base,m.brass,0,.058,.445,.974,.043,.079).name='Copper inlet';
    box(base,m.enamel,0,.094,-.137,.032,.044,.567).name='Central rib';
    box(base,m.metal,0,.097,.196,.066,.035,.116).name='Rib terminal';
  }
  g.position.set(0,2.592,-7.22);
  g.rotation.x=-.155;
  return g;
}

export function brow(m){
  const castings=browCastings(m),panels=batch(castings);
  panels.position.copy(castings.position);
  panels.rotation.copy(castings.rotation);
  return panels;
}

function stern(g,m,belt) {
  belt(g,m.enamel,[[6.166,1.161,3.339,3.598,.094],
    [6.739,1.155,3.234,3.935,.148],[7.721,1.097,3.12,3.913,.125],
    [8.733,.969,2.94,3.13,.057]]).name='Stern casting';
  box(g,m.metal,0,3.948,7.154,1.49,.081,.711);
  box(g,m.charcoal,0,3.997,7.154,1.278,.023,.564);
  for(let j=0;j<5;j++)box(g,m.cool,0,4.012,6.934+j*.11,1.246,.016,.048);
  for(const side of [-1,1]){
    pad(g,m.alloy,side*.782,3.754,7.998,.358,.096,.498,.066);
    box(g,m.charcoal,side*.782,3.806,8.006,.147,.021,.183);
  }
}

export function roof(g,m,belt) {
  // Keep the underside on the existing ceiling and upper window rails.
  belt(g,m.faceplate,[[-9.012,1.63,2.177,2.252,.027],[-8.844,1.631,2.193,2.285,.028],
    [-8.51,1.638,2.25,2.398,.031],[-8.20,1.646,2.318,2.45,.031],
    [-7.82,1.656,2.344,2.508,.032],[-6.953,1.676,2.356,2.642,.036],
    [-6.456,1.701,2.417,2.746,.031]]).name='Inclined brow seat';
  for(const side of [-1,1]){
    const map=(x,z,d)=>[side*x,2.642+.214*(z+6.953)+d,z];
    molded(g,m.pennant,'Brow index',chamfered(1.415,-6.582,.232,.045,.006),[],map,-.004,.006);
  }
  belt(g,m.enamel,[[-6.972,3.104,2.283,2.634,.153],[-6.354,3.124,2.368,2.742,.181],
    [-5.39,3.15,2.368,2.962,.239],
    [-3.56,3.21,2.36,2.991,.267],[1.28,2.927,2.344,3.139,.26],
    [4.22,2.39,2.31,3.077,.21],[9.31,1.928,2.305,2.61,.141],
    [10.67,1.703,2.249,2.468,.094]]).name='Main roof skin';
  belt(g,m.cool,[[-6.354,1.074,2.721,2.820,.043],[-5.39,1.43,2.908,3.075,.077],
    [-1.73,1.522,2.912,3.075,.067],[.48,1.553,2.984,3.456,.122],
    [6.209,1.55,2.815,3.456,.143],[8.735,1.267,2.596,3.021,.134]]).name='Instrument housing';
  core(g,m);
  for(const z of [1.46,5.17])banks(g,m,z);
  forward(g,m,belt);
  stern(g,m,belt);
}
