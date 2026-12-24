import {CylinderGeometry} from 'three';
import {box,group,put,slab} from './parts.js';
import {galleryHeight} from './transport.js';

// The production tour shows a pointed buttress at the ends of the thin
// rails. The section sweeps over the street, leaving the walking side clear.
const fin=[
  [-.322,-.071],[-.289,-.193],[-.186,-.252],[-.092,-.245],
  [.036,-.201],[.189,-.125],[.319,-.097],[.473,-.127],
  [.636,-.203],[.825,-.312],[1.035,-.358],[1.092,-.341],
  [1.054,-.276],[.871,-.192],[.652,-.058],[.444,.023],
  [.164,.045],[-.115,.056],[-.252,-.006]
];
const insert=[
  [.047,-.118],[.246,-.054],[.379,-.050],[.518,-.094],
  [.815,-.258],[.961,-.295],[.768,-.176],[.558,-.043],
  [.363,.003],[.125,.012]
];
const rodZ=(y)=>y>.87?-.318:y>.5?-.136:-.052;

function post(g,m,point,side){
  const p=group('Swept railing support');g.add(p);p.position.set(point[0],galleryHeight,point[1]);
  p.rotation.y=Math.atan2(side[0],side[1]);p.scale.z=Math.hypot(...side);
  function plate(material,profile,offset,depth){
    const part=slab(p,material,profile,0,depth);
    part.rotation.z=Math.PI/2;part.position.set(offset+depth/2,0,0);
  }
  plate(m.bronze,fin,0,.111);
  for(const sign of [-1,1]){
    plate(m.metal,insert,sign*.058,.009);
    for(let i=0;i<4;i++){
      const y=.318+i*.089,z=-.017-i*.021;
      box(p,m.brass,sign*.064,y,z,.008,.018,.059).rotation.x=-.45;
    }
  }
  for(const y of [.29,.65,1.013]){
    const pin=put(p,new CylinderGeometry(.047,.047,.156,10),m.brass,0,y,rodZ(y));
    pin.rotation.z=Math.PI/2;
  }
  box(p,m.metal,0,-.146,-.235,.17,.093,.053);
  box(p,m.trim,0,-.148,-.266,.121,.026,.008);
}

const at=([x,z],[u,v],d=1)=>[x+d*u,z+d*v];
const len=([x,z])=>Math.hypot(x,z);
const direction=(a,b)=>Math.atan2(a[1]-b[1],b[0]-a[0]);

// Use the same miter for both adjoining tubes. Offsetting every span
// independently leaves visible breaks at the two crossbridge corners.
export function galleryRail(root,m,points,wall){
  const g=group('Gallery railing');
  root.add(g);
  const normals=points.slice(1).map((b,i)=>{
    const a=direction(points[i],b);
    return [Math.sin(a),Math.cos(a)];
  });
  const supports=points.map((p,i)=>{
    if(i===0)return normals[0];
    if(i===points.length-1)return normals.at(-1);
    const bisector=at(normals[i-1],normals[i]);
    const scale=2/len(bisector)**2;
    return bisector.map(t=>t*scale);
  });
  for(const [i,a] of points.entries()){
    post(g,m,a,supports[i]);
    if(i===points.length-1)break;
    const b=points[i+1],delta=at(b,a,-1),length=len(delta);
    const panel=group('Gallery apron');
    panel.position.set(a[0],galleryHeight,a[1]);
    panel.rotation.y=direction(a,b);g.add(panel);
    wall(...a,...b,.066);
    box(panel,m.bronze,length/2,-.105,-.044,length+.008,.298,.182);
    box(panel,m.metal,length/2,-.063,-.144,length,.132,.031);
    box(panel,m.amber,length/2,-.165,-.148,length,.045,.024);
    box(panel,m.brass,length/2,.027,-.056,length,.049,.21);
    for(const y of [.29,.65,1.013]){
      const radius=y>.87?.032:.021;
      const [x0,z0]=at(a,supports[i],rodZ(y)),[x1,z1]=at(b,supports[i+1],rodZ(y));
      const reach=Math.hypot(x1-x0,z1-z0);
      const hand=put(g,new CylinderGeometry(radius,radius,reach+.006,10),
        y>.87?m.brass:m.metal,(x0+x1)/2,galleryHeight+y,(z0+z1)/2);
      hand.rotation.set(0,direction(a,b),Math.PI/2,'YXZ');
      hand.name='Continuous rail';
    }
    const n=Math.max(1,Math.round(length/2.32));
    for(let j=1;j<n;j++)post(g,m,at(a,delta,j/n),normals[i]);
    const count=Math.max(2,Math.floor(length/.154));
    for(let j=1;j<count;j++){
      box(panel,m.charcoal,j*length/count,-.064,-.163,.028,.125,.011).rotation.z=-.382;
    }
  }
  return g;
}
