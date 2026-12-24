import {batch,group,box,slab} from './parts.js';
import {furnishReplimat} from './replimat.js';
import {midpoint,suites,cafe} from './stage.js';
import {facade} from './fronts.js';
import {furnishInfirmary} from './infirmary.js';
import {clinicAnnex} from './clinic-annex.js';
import {clinicGate} from './clinic-visit.js';
import {furnishSecurity} from './security.js';
import {securityAccess} from './security-access.js';

function partition(room,m,a,b,clinic,wall){
  const panel=group('Lined partition');
  const [x,z]=midpoint(a,b);
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]);
  panel.position.set(x,0,z);
  panel.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
  room.add(panel);
  wall(...a,...b,0.145);
  box(panel,clinic?m.trim:m.wall,0,1.56,0,w+0.068,3.12,0.14);
  box(panel,m.charcoal,0,0.22,0,w,0.44,0.185);
  box(panel,m.bronze,0,2.85,0,w,0.54,0.215);
  for(const y of [0.39,2.64,2.95])box(panel,m.brass,0,y,0,w,0.032,0.236);
  const count=Math.max(1,Math.round(w/1.44)),step=w/count;
  for(let i=0;i<count;i++){
    const u=(i+0.5)*step-w/2;
    box(panel,clinic?m.wall:m.bronze,u,1.50,0,step-0.10,1.97,0.16);
    box(panel,clinic?m.trim:m.metal,u,1.55,0,step-0.18,1.72,0.18);
    box(panel,clinic?m.teal:m.amber,u,2.73,0,step*0.61,0.039,0.24);
    box(panel,m.metal,u-step/2,1.55,0,0.047,3.10,0.21);
  }
}

function doorway(room,root,m,{title,id,outline,span},wall,frame){
  const [a,b]=outline,[x,z]=midpoint(a,b);
  const w=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const yaw=Math.atan2(b[1]-a[1],a[0]-b[0]),c=Math.cos(yaw),s=Math.sin(yaw);
  const point=u=>[x+c*u,z-s*u],r=span/2;
  const face=frame||facade(m,id,w);
  face.position.set(x,0,z);face.rotation.y=yaw;room.add(face);
  const track=group(title+' entrance');
  track.position.copy(face.position);track.rotation.copy(face.rotation);root.add(track);
  const panels=[];
  for(const sign of [-1,1]){
    wall(...point(sign*r),...point(sign*w/2),0.157);
    const leaf=group(title+' sliding door');
    leaf.position.set(sign*r/2,0,-0.125);
    box(leaf,m.charcoal,0,1.34,0,r+0.001,2.68,0.06);
    for(const side of [-1,1]){
      const medical=id==='infirmary';
      box(leaf,medical?m.wall:m.rust,0,1.29,side*0.033,r-0.094,2.44,0.012);
      box(leaf,m.bronze,-sign*(r/2-0.07),1.29,side*0.045,0.051,2.37,0.013);
      const band=box(leaf,m.charcoal,0,1.63,side*0.042,r*0.87,0.22,0.009);
      band.rotation.z=sign*(medical?-0.32:0.36);
      for(const h of [0.34,0.43,2.28])box(leaf,medical?m.teal:m.brass,0,h,side*0.048,r-0.19,0.028,0.01);
    }
    const door=batch(leaf);door.position.copy(leaf.position);track.add(door);panels.push(door);
  }
  const [x1,z1]=point(-r),[x2,z2]=point(r);
  return {
    gap:{x1:x1-s*0.125,z1:z1-c*0.125,x2:x2-s*0.125,z2:z2-c*0.125,r:0.043},
    near:([u,v])=>Math.abs((u-x)*c-(v-z)*s)<r+0.54&&Math.abs((u-x)*s+(v-z)*c+0.125)<2.08,
    move(t){panels.forEach((p,i)=>{p.position.x=(i?1:-1)*(r/2+t*(r+0.04));});}
  };
}

export function diningRoom(m,wall){
  const g=group('Replimat');
  slab(g,m.deck,cafe,-0.091,0.182);
  slab(g,m.charcoal,cafe,3.19,0.12);
  for(let i=1;i<cafe.length;i++)partition(g,m,cafe[i-1],cafe[i],false,wall);
  const a=cafe[0],b=cafe.at(-1),[x,z]=midpoint(a,b);
  const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const entry=facade(m,'cafe',Math.hypot(a[0]-b[0],a[1]-b[1]));
  entry.position.set(x,0,z);entry.rotation.y=angle;g.add(entry);
  for(const s of [-1,1])wall(...(s<0?a:b),x+s*1.12*Math.cos(angle),z-s*1.12*Math.sin(angle),0.134);
  for(const x of [9.72,11.55,13.38,15.21]){
    const p=group('Dining light');p.position.set(x,3,-8.16);g.add(p);
    box(p,m.bronze,0,0,0,1.38,0.25,2.53);
    box(p,m.luminous,0,-0.14,0,1.16,0.05,2.31);
    for(let i=-6;i<=6;i++)box(p,m.charcoal,0,-0.19,i*0.18,1.28,0.05,0.032);
    box(p,m.brass,0,-0.198,0,0.067,0.05,2.44);
  }
  furnishReplimat(g,m,wall);
  return batch(g);
}

export function publicRooms(root,m,wall){
  const doors=suites.map(suite=>{
    const {title,id,outline}=suite;
    const room=group(title),clinic=id==='infirmary';
    const door=doorway(room,root,m,suite,wall);
    slab(room,clinic?m.metal:m.deck,outline,-0.08,0.16);
    slab(room,m.charcoal,outline,3.17,0.1);
    for(let i=1;i<outline.length;i++){
      if(clinic&&outline[i]===clinicGate[0] || !clinic&&(i===2||i===3))continue;
      partition(room,m,outline[i],outline[(i+1)%outline.length],clinic,wall);
    }
    if(clinic){
      furnishInfirmary(room,m,wall);
      const annex=group('Infirmary treatment wing');
      clinicAnnex(annex,m,wall,partition);
      root.add(batch(annex));
    }
    else furnishSecurity(room,m,wall);
    root.add(batch(room));
    return door;
  });
  doors.push(securityAccess(root,m,wall,partition,doorway));
  return doors;
}
