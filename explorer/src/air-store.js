import { batch, box, group } from './parts.js';
import { locate } from './ring-layout.js';
import { supplyShell } from './supply-rooms.js';
import { vessel } from './consumable-vessels.js';

const banks = [
  { kind:'largeAir', x:4.70, rows:[4.58,12.58] },
  { kind:'air', x:2.32, rows:[3.99,11.72] },
];

function footprint(walls, x, z, width, depth, r) {
  const a=x-width/2,b=x+width/2,c=z-depth/2,d=z+depth/2;
  walls.push([a,c,b,c,r],[b,c,b,d,r],[b,d,a,d,r],[a,d,a,c,r]);
}

function laneMarks(g,m) {
  for (const s of [-1,1]) {
    for (const z of [2.16,6.07,9.94,13.84]) {
      box(g,m.tile,s*2.32,.003,z,.178,.006,1.15);
      for (let i=0;i<4;i++) box(g,m.brass,s*3.14,.006,z+(i-1.5)*.154,.241,.010,.033).rotation.y=s*.56;
    }
    for (const z of [1.44,8.57,16.49]) {
      box(g,m.charcoal,s*6.66,.004,z,.75,.008,.439);
      for (let i=0;i<5;i++) box(g,m.metal,s*6.66,.010,z+(i-2)*.070,.642,.006,.025);
    }
  }
}

function headers(g,m,walls) {
  for (const s of [-1,1]) {
    const x=s*6.777;
    box(g,m.charcoal,x,3.534,8.68,.467,.329,15.24);
    box(g,m.metal,x,3.495,8.68,.359,.233,15.20);
    box(g,m.bronze,x-s*.176,3.47,8.68,.043,.092,15.15);
    for (const z of [1.14,5.47,8.56,11.72,16.19]) {
      box(g,m.bronze,x,3.532,z,.511,.398,.218);
      box(g,m.teal,x-s*.269,3.485,z,.027,.072,.080);
    }
    for (const z of [1.22,8.57,16.17]) {
      const px=s*7.275;
      box(g,m.charcoal,px,1.717,z,.305,3.434,.536);
      box(g,m.metal,px-s*.160,1.713,z,.073,3.280,.394);
      box(g,m.bronze,px-s*.060,3.341,z,.362,.224,.521);
      for (const y of [.59,1.506,2.469]) box(g,m.bronze,px-s*.211,y,z,.057,.106,.273);
      box(g,m.teal,px-s*.211,1.566,z,.025,.039,.141);
      footprint(walls,px-s*.023,z,.365,.548,.029);
    }
  }

  for (const z of [1.25,8.56,16.20]) {
    box(g,m.charcoal,0,3.588,z,13.78,.278,.469);
    box(g,m.metal,0,3.563,z,13.35,.182,.339);
    box(g,m.bronze,0,3.447,z,12.96,.051,.229);
    for (const x of [-3.48,0,3.48]) {
      box(g,m.charcoal,x,3.448,z,.502,.079,.302);
      box(g,m.teal,x,3.404,z,.284,.023,.081);
    }
  }

  for (const x of [-2.44,0,2.44]) {
    box(g,m.charcoal,x,1.544,17.247,1.82,3.088,.417);
    box(g,m.bronze,x,1.582,17.013,1.691,2.879,.081);
    box(g,m.glassDark,x,1.501,16.957,1.474,1.573,.032);
    for (let i=0;i<11;i++) box(g,m.metal,x,.822+i*.133,16.915,1.369,.044,.052);
    box(g,m.teal,x,2.679,16.952,1.319,.034,.026);
    box(g,m.charcoal,x,2.896,17.012,1.72,.164,.177);
    footprint(walls,x,17.188,1.85,.624,.031);
  }
}

function fitVessels(g,m,walls) {
  const kits={air:vessel(m,'air'),largeAir:vessel(m,'largeAir')};
  const installed=[];
  for (const {kind,x,rows} of banks) {
    const kit=kits[kind];
    let number=0;
    for (const s of [-1,1]) for (const z of rows) {
      const pose={x:s*x,y:0,z,angle:s<0?0:Math.PI};
      const unit=kit.mesh.clone();
      unit.name=(kind==='air'?'Air reserve bottle ':'Air reserve vessel ')+(++number);
      unit.position.set(pose.x,pose.y,pose.z);
      unit.rotation.y=pose.angle;
      g.add(unit);
      for (const [x0,z0,x1,z1,r] of kit.walls) {
        walls.push([...locate(pose,x0,z0),...locate(pose,x1,z1),r]);
      }
      installed.push({kind,pose,unit,kit});
    }
  }
  return installed;
}

export function airRoute() {
  const views=[
    {name:'Air reserve banks',point:[0,6.49],target:[-4.70,7.37],pitch:.071},
    {name:'Reserve header inspection',point:[3.95,8.56],target:[-2.41,11.78],pitch:.122},
  ];
  const path=[[0,0],[0,2.42],[0,4.45],views[0].point,[0,9.12],[0,13.04],[0,16.39],
    [3.83,16.45],[6.72,16.45],[6.72,12.51],[6.72,8.56],views[1].point,
    [1.03,8.56],[0,7.53],[0,4.17],[0,0]];
  return {path,views};
}

export function airStore(m) {
  const room=group('Reserve air tank room'),shell=group('Reserve air service enclosure'),walls=[];
  // Raise the haunch clear of the large vessel's rectangular service envelope.
  supplyShell(shell,m,walls,'RESERVE AIR',m.teal,3.404);
  laneMarks(shell,m);
  headers(shell,m,walls);
  room.add(batch(shell));
  // Individual vessel groups share the two material-batched kits, including across room clones.
  const vessels=fitVessels(room,m,walls);
  return {mesh:room,walls,...airRoute(),vessels};
}
