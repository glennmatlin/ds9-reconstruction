import {CylinderGeometry,DoubleSide,ExtrudeGeometry,MathUtils,MeshStandardMaterial,Path,RingGeometry,Shape} from 'three';
import {batch,box,group,put} from './parts.js';
import {face,placard,stripe} from './promenade-parts.js';
import {secondaryLockSetback,secondaryPorts} from './port-layout.js';
import {locate,relative,ringLevel,spokes} from './ring-layout.js';
import {transit} from './transit-plan.js';

export const ringLockLayout={
  mounts:[{x:4.92,side:1},{x:10.79,side:-1}],
  linerHalfCut:.365,treadHalfDepth:.158,treadRange:[-.614,1.024],
};
const {mounts,linerHalfCut,treadHalfDepth,treadRange}=ringLockLayout;
const boreHalf=2.4,height=3.30,center=1.025,radius=1.16,seal=1.128,halfFoot=.461;
const roll=2.30,rise=.36,travel=Math.hypot(roll,rise);
const olive=new MeshStandardMaterial({name:'Cast olive lock armour',color:0x66634c,roughness:.65,side:DoubleSide});
const glazing=new MeshStandardMaterial({name:'Amber pressure glass',color:0xa9652b,
  emissive:0x962f14,emissiveIntensity:.37,transparent:true,opacity:.62,
  side:DoubleSide,roughness:.38,depthWrite:false});

export const ringGateSites=[
  ...spokes.filter(s=>s.primary).map((pose,i)=>({pose,start:transit.bridge,label:'Primary berth '+(1+i)})),
  ...secondaryPorts.map(pose=>({pose,start:pose.end-secondaryLockSetback,label:pose.label})),
];

function poly(points){
  const result=new Path();
  points.forEach(([x,y],i)=>i?result.lineTo(x,y):result.moveTo(x,y));
  result.closePath();
  return result;
}

function slab(g,m,points,holes,z,depth){
  const shape=new Shape(points.map(([x,y])=>({x,y})));
  shape.holes.push(...holes);
  return put(g,new ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:18}),m,0,0,z);
}

function section(material,name,m,hand){
  const g=group(name);
  const bound=[[-boreHalf,-.174],[3.267,-.174],[3.552,.43],[3.552,2.288],[3.325,2.629],
    [boreHalf,2.714],[boreHalf,height],[-boreHalf,height]];
  const aperture=new Path();
  aperture.absarc(0,center,seal,0,2*Math.PI,true);
  for(const z of [-linerHalfCut,.239])slab(g,material,bound,[aperture],z,linerHalfCut-.239);
  for(let i=0;i<bound.length;i++){
    const [a,b]=bound[i],[c,d]=bound[(i+1)%bound.length];
    const cap=box(g,m.charcoal,(a+c)/2,(b+d)/2,0,Math.hypot(a-c,b-d),.023,2*linerHalfCut);
    cap.rotation.z=Math.atan2(d-b,c-a);
  }
  for(const side of [-1,1]){
    const trim=group('Pressure frame face',side===1?0:180);
    g.add(trim);
    put(trim,new RingGeometry(seal,1.216,56),m.charcoal,0,center,linerHalfCut+.008);
    put(trim,new RingGeometry(1.151,1.191,56),m.bronze,0,center,linerHalfCut+.016);
    for(const s of [-1,1]){
      stripe(trim,m.charcoal,s*1.07,2.023,s*1.47,2.934,.384,.120);
      stripe(trim,m.metal,s*1.14,2.014,s*1.56,2.895,.398,.065);
      stripe(trim,m.charcoal,s*1.47,.72,s*1.91,.205,.384,.115);
      stripe(trim,m.bronze,s*1.52,.728,s*1.98,.205,.399,.062);
      box(trim,m.charcoal,s*1.69,1.46,.401,.46,.599,.059);
      for(let i=0;i<3;i++)box(trim,i===1?m.teal:m.amber,s*1.69,1.553-.094*i,.438,.286-.047*i,.026,.018);
    }
    // The pocket mirrors on the second gate. Keep its text readable on both sides.
    const sign=group('Chamber number board');
    sign.scale.x=hand;
    trim.add(sign);
    placard(sign,m,name,2.39,2.85,.385,m.amber);
  }
  const normal=[rise/travel,-roll/travel];
  const a=normal.map((v,i)=>v*(radius+.037)+(i?center:0));
  const b=[a[0]+roll,a[1]+rise];
  for(const s of [-1,1]){
    stripe(g,m.charcoal,...a,...b,s*.192,.087);
    for(let i=0;i<26;i++){
      const t=(i+.45)/26;
      const tooth=box(g,m.metal,MathUtils.lerp(a[0],b[0],t),MathUtils.lerp(a[1],b[1],t),s*.192,.042,.06,.046);
      tooth.rotation.z=Math.atan2(rise,roll);
    }
  }
  return g;
}

function arc(r,a,b,n=10){
  return Array.from({length:n},(_,i)=>{
    const t=(a+(b-a)*i/(n-1))*Math.PI/180;
    return [r*Math.cos(t),r*Math.sin(t)];
  });
}
function wheel(m){
  const g=group('Rolling lock wheel');
  const outline=Array.from({length:36},(_,i)=>[[-.50,1.137],[-.29,radius],[.19,radius],[.40,1.137]]
    .map(([phase,r])=>{
      const a=(i+phase)*Math.PI/18;
      return [r*Math.cos(a),r*Math.sin(a)];
    })).flat();
  const sectors=[[-71,20],[49,140],[169,260]];
  const pane=([a,b],outer,inner)=>[...arc(outer,a,b),...arc(inner,b,a)];
  slab(g,m.rust,outline,sectors.slice(0,2).map(pair=>poly(pane(pair,.994,.315))),-.106,.212);
  for(const pair of sectors.slice(0,2))face(g,glazing,pane(pair,.994,.315),0);
  for(const sign of [-1,1]){
    const front=group('Wheel surface',sign===1?0:180);
    g.add(front);
    put(front,new RingGeometry(1.041,1.120,48),m.bronze,0,0,.113);
    put(front,new RingGeometry(1.112,1.132,48),m.charcoal,0,0,.118);
    face(front,m.bronze,pane(sectors[2],.966,.37),.111);
    for(const a of [34,154,274]){
      const arm=group('Radial brace');
      arm.rotation.z=a*Math.PI/180;
      front.add(arm);
      face(arm,m.charcoal,[[.14,-.12],[.90,-.125],[1.041,-.078],[1.041,.078],[.9,.124],[.14,.12]],.113,.038);
      stripe(arm,m.bronze,.271,0,.97,0,.159,.067);
    }
    put(front,new CylinderGeometry(.286,.286,.096,24).rotateX(Math.PI/2),m.metal,0,0,.147);
    put(front,new CylinderGeometry(.214,.214,.048,20).rotateX(Math.PI/2),m.bronze,0,0,.200);
    box(front,m.charcoal,0,.033,.227,.114,.214,.033);
  }
  const shape=batch(g);
  shape.scale.z=.90;
  return shape;
}

function mount(g,part,{x,side}){
  part.position.x=x;
  part.rotation.y=-Math.PI/2;
  part.scale.x*=side;
  g.add(part);
}

export function ringGates(root,m,wall,roomDoors){
  const gates=group('Docking Ring chamber gates');
  root.add(gates);
  const frames=group('Twin lock bulkheads');
  mounts.forEach((site,i)=>mount(frames,section(olive,i===0?'INNER LOCK':'TRANSFER LOCK',m,site.side),site));
  const fixed=batch(frames),moving=wheel(m);
  for(const {pose,start,label} of ringGateSites){
    const assembly=group(label+' pressure chambers');
    const [x,z]=locate(pose,start,0);
    assembly.position.set(x,0,z);assembly.rotation.y=pose.angle;
    gates.add(assembly);
    assembly.add(fixed.clone());
    const at=(u,v)=>locate(pose,start+u,v);
    const names=[label+' · Inner gate',label+' · Transfer gate'];
    for(const [index,site] of mounts.entries()){
      const {x:position}=site;
      const door=group(names[index]);
      mount(assembly,door,site);
      const leaf=moving.clone();
      door.add(leaf);
      const [lo,hi]=treadRange;
      const tread=box(door,m.metal,(lo+hi)/2,0,0,hi-lo,.026,treadHalfDepth*2);
      tread.name='Flush lock tread';
      for(const s of [-1,1]){
        for(const d of [-linerHalfCut,linerHalfCut])wall(...at(position+d,s*halfFoot),...at(position+d,s*boreHalf),.010);
        wall(...at(position-linerHalfCut,s*halfFoot),...at(position+linerHalfCut,s*halfFoot),.010);
      }
      const [x1,z1]=at(position,-halfFoot),[x2,z2]=at(position,halfFoot);
      const move=t=>{
        const f=MathUtils.clamp(t,0,1);
        leaf.position.set(roll*f,center+rise*f,0);
        leaf.rotation.z=-travel*f/radius;
        tread.position.y=MathUtils.lerp(-.185,-.011,MathUtils.smoothstep(f,.47,.91));
      };
      move(0);
      roomDoors.push({
        name:door.name,pairedWith:names[1-index],level:ringLevel,gap:{x1,z1,x2,z2,r:.074},move,
        near(point){
          const [u,v]=relative(pose,point);
          return Math.abs(u-start-position)<2.3&&Math.abs(v)<2.13;
        },
      });
    }
  }
  return gates;
}
