import {batch,box,group} from './parts.js';
import {letters} from './fronts.js';
import {place} from './express.js';
import {barrel} from './annuli.js';
import {curve} from './courts.js';
import {frame} from './transport.js';
import {locate} from './ring-layout.js';
import {deliveryPassages} from './delivery-links.js';
import {goodsHoists} from './goods-hoists.js';
import {deliveryRadius,deliveryCuts,goodsBends,receivingSites} from './delivery-plan.js';
import {commercialReceiving} from './commercial-receiving.js';
import {deliveryGates} from './delivery-gates.js';

function fascia(root,m,pose,text){
  const g=group(text+' lintel');
  place(g,{...pose,y:0});
  const width=3.16;
  const plate=group(text+' sign');
  g.add(plate);
  // Local +Z leads off the loop. Face the arriving visitor.
  plate.rotation.y=Math.PI;
  box(plate,m.bronze,0,2.832,.10,width,.416,.30);
  box(plate,m.charcoal,0,2.834,.259,width-.15,.32,.064);
  letters(plate,text.toUpperCase(),m.trim,width-.36,2.84,.165,.304);
  for(const s of [-1,1])box(plate,m.teal,s*(width/2-.087),2.835,.315,.043,.188,.037);
  root.add(g);
}

export function buildDelivery(interior,network,m,lists){
  const wall=lists[0];
  const root=group('Level 7 freight corridor');
  const ring=group('Inboard delivery loop');
  ring.position.z=-frame.radius;
  // Fit below the 3.50 m floor pitch of the office slab.
  ring.scale.y=.931;
  root.add(ring);interior.add(root);
  barrel(ring,m,(x,z,a,b,r)=>wall(x,z-frame.radius,a,b-frame.radius,r),{
    ...curve(0,360,deliveryRadius),cuts:deliveryCuts
  });
  deliveryGates(root,m,wall);
  deliveryPassages(root,m,wall);
  const signage=group('Local distribution signs');
  const kits={};
  for(const {kind,id,pose} of receivingSites){
    const kit=kits[kind]??=commercialReceiving(m,kind);
    const mesh=place(kit.mesh.clone(),pose);
    mesh.name=id;
    root.add(mesh);
    for(const [x,z,u,d,r] of kit.walls)wall(...locate(pose,x,z),...locate(pose,u,d),r);
    fascia(signage,m,pose,id);
  }
  for(const {line,pose} of goodsBends)fascia(signage,m,pose,line.name);
  root.add(batch(signage));
  const {cars}=goodsHoists(interior,network,m,lists);
  return {cars,kits,root,ring};
}
