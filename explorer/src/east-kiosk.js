import {batch,box,group,rad,slab} from './parts.js';

// Kiosk counter placement and elliptical radii in metres.
export const eastKioskCenter=[12.63537930843707,-0.8186728323699423];
const [rx,rz]=[0.7658995850622414,0.7787375722543353];
const point=(r,a)=>[r*rx*Math.cos(a),r*rz*Math.sin(a)];
const arc=(r,first,last,count)=>Array.from({length:count+1},(_,i)=>point(r,(first+i*(last-first)/count)*rad));
const footprint=r=>arc(r,0,360,40).slice(0,-1);
const counter=(outer,inner,first=-185,last=-83)=>[
  ...arc(outer,first,last,12),...arc(inner,last,first,12)
];

export const eastKioskBase=footprint(1);
export const eastCounter=counter(.968,.533);
export const kioskBypass=[[11.03,-1.02],[11.91,-2.03],[14.1,-2.65],[15.985,-1.98]];

function terminal(g,m){
  const display=group('Counter terminal');
  const angle=-123*rad,[x,z]=point(.718,angle);
  display.position.set(x,1.01,z);
  display.rotation.y=Math.atan2(-Math.cos(angle),-Math.sin(angle));
  box(display,m.charcoal,0,.07,0,.28,.14,.145);
  // Inset display toward the attendant. The narrow slotted return
  // faces the public aisle and stays inside the counter's footprint.
  box(display,m.bronze,0,.074,-.072,.251,.102,.010);
  box(display,m.glassDark,0,.074,-.078,.222,.076,.008);
  box(display,m.amber,-.061,.074,-.083,.084,.013,.004);
  for(let i=0;i<4;i++)box(display,m.metal,.018+.022*i,.074,-.083,.009,.046,.004);
  const panel=group('Recessed controls');
  panel.position.set(0,.103,.072);panel.rotation.x=-.54;
  display.add(panel);
  box(panel,m.metal,0,0,0,.23,.10,.025);
  box(panel,m.glassDark,-.035,0,.016,.132,.061,.012);
  for(let i=0;i<3;i++)box(panel,i===2?m.amber:m.teal,.061,.023-i*.023,.025,.041,.010,.008);
  g.add(display);
}

export function eastKiosk(root,m,wall){
  const kiosk=group('East airlock kiosk');
  slab(kiosk,m.charcoal,footprint(.97),.041,.082);
  slab(kiosk,m.bronze,eastKioskBase,.087,.036);
  slab(kiosk,m.tile,footprint(.973),.121,.032);

  slab(kiosk,m.charcoal,counter(.95,.54),.219,.166);
  slab(kiosk,m.wall,counter(.93,.555),.593,.650);
  slab(kiosk,m.bronze,counter(.983,.536),.940,.080);
  slab(kiosk,m.metal,eastCounter,.995,.052);
  slab(kiosk,m.charcoal,counter(.938,.891,-173,-95),.541,.308);
  slab(kiosk,m.brass,counter(.956,.913,-175,-93),.696,.028);
  slab(kiosk,m.amber,counter(.959,.928,-164,-104),.714,.015);
  for(const entry of [-162,-134,-106]){
    const a=entry*rad,[x,z]=point(.938,a);
    const seam=box(kiosk,m.bronze,x,.529,z,.021,.275,.030);
    seam.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));
  }
  terminal(kiosk,m);

  const assembly=batch(kiosk);
  assembly.position.set(eastKioskCenter[0],0,eastKioskCenter[1]);
  root.add(assembly);
  wall(...eastKioskCenter,...eastKioskCenter,Math.max(rx,rz));
  return assembly;
}
