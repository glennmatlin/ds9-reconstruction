import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';

const ductEnamel = new T.MeshStandardMaterial({
  name:'Petrol-blue duct enamel',
  color:0x315867,
  roughness:0.69,
  metalness:0.24,
});

function canister(g,m,x) {
  const profile = [
    [0,2.74],[0.92,2.74],[1.09,2.89],[1.25,3.20],[1.25,4.83],
    [1.11,5.18],[0.91,5.38],[0,5.38],
  ].map(([radius,y])=>new T.Vector2(radius,y));
  put(g,new T.LatheGeometry(profile,28),m.metal,x);

  for (const y of [3.22,4.76]) {
    put(g,new T.CylinderGeometry(1.264,1.264,0.14,28),m.brass,x,y);
  }
  for (let rib=0; rib<14; rib++) {
    const theta = rib*Math.PI*2/14;
    const stiffener = box(g,m.trim,x+1.25*Math.sin(theta),4,1.25*Math.cos(theta),0.075,1.22,0.11);
    stiffener.rotation.y = theta;
  }

  put(g,new T.CylinderGeometry(0.90,0.94,0.16,28),m.charcoal,x,5.41);
  put(g,new T.CylinderGeometry(0.48,0.51,0.12,20),ductEnamel,x,5.51);
  for (let bolt=0; bolt<8; bolt++) {
    const theta = bolt*Math.PI/4;
    put(g,new T.CylinderGeometry(0.048,0.048,0.035,6),m.metal,
      x+0.73*Math.sin(theta),5.49,0.73*Math.cos(theta));
  }

  const returnElbow = new T.CatmullRomCurve3([
    new T.Vector3(x,4.58,0.98),
    new T.Vector3(x,4.50,1.48),
    new T.Vector3(x,4.19,1.66),
    new T.Vector3(x,2.76,1.66),
  ]);
  put(g,new T.TubeGeometry(returnElbow,14,0.23,12,false),m.charcoal);
  put(g,new T.CylinderGeometry(0.31,0.31,0.13,20),m.bronze,x,2.81,1.66);
}

function grille(g,m,x,pitch) {
  box(g,m.charcoal,x,1.66,-1.870,2.80,1.39,0.12);
  for (const y of [0.94,2.38]) {
    box(g,ductEnamel,x,y,-1.98,2.91,0.14,0.23);
  }
  for (const edge of [-1,1]) {
    box(g,ductEnamel,x+edge*1.39,1.66,-1.98,0.14,1.36,0.23);
    for (const y of [1.17,2.17]) {
      const bolt = put(g,new T.CylinderGeometry(0.043,0.043,0.042,6),m.metal,x+edge*1.39,y,-2.107);
      bolt.rotation.x = Math.PI/2;
    }
  }
  for (let slat=0; slat<8; slat++) {
    const louvre = box(g,m.trim,x,1.08+0.165*slat,-1.972,2.56,0.064,0.16);
    louvre.rotation.x = pitch;
  }
  box(g,m.charcoal,x,1.66,-2.075,0.080,1.29,0.055);
}

// The technical manual describes paired ducting and tank groups. Its pp. 96–97
// emergency-module plate informs the enclosure forms. This installed unit is inferred.
export function airHandler(m) {
  const g = group('Environmental air handler');
  const footprint = [
    [-3.23,-2.16],[3.23,-2.16],[3.55,-1.84],[3.55,1.84],
    [3.23,2.16],[-3.23,2.16],[-3.55,1.84],[-3.55,-1.84],
  ];
  slab(g,m.charcoal,footprint,0.12,0.24);
  box(g,m.deck,0,0.41,0,6.86,0.32,3.92);
  box(g,m.wall,0,1.55,0,6.67,2.08,3.61);
  box(g,m.metal,0,2.63,0,6.88,0.20,3.83);
  box(g,m.charcoal,0,2.82,0,5.99,0.20,3.24);

  for (const side of [-1,1]) {
    canister(g,m,side*1.49);
    grille(g,m,side*1.56,side*0.32);

    box(g,m.deck,side*3.35,1.54,0,0.13,1.76,2.85);
    for (const y of [0.79,2.29]) {
      box(g,m.trim,side*3.437,y,0,0.065,0.075,2.29);
    }
    box(g,m.charcoal,side*1.56,1.55,1.84,2.41,1.61,0.12);
    box(g,m.metal,side*1.56,1.55,1.93,2.25,1.45,0.11);
    box(g,m.charcoal,side*1.56,1.55,2.015,0.54,0.095,0.10);
  }

  box(g,m.charcoal,0,1.66,-1.867,0.14,1.59,0.16);
  box(g,m.bronze,0,0.60,-1.855,0.45,0.16,0.16);
  return batch(g);
}
