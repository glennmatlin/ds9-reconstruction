import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {nacelles} from './nacelles.js';
import {brow,roof} from './runabout-roof.js';
import {aft} from './aft.js';
import {helm} from './helm.js';
import {aftSideGlazing,aftSideX,serviceFitting,sternGlazing} from './runabout-glazing.js';
import {bow,cockpitGlass} from './runabout-bow.js';
import {flightMarks} from './runabout-markings.js';
import {surfaceFittings,hatchFittings} from './runabout-surface.js';

export const pilot=[-0.87,1.24,-8.52],approach=[-0.86,-7.73];
export const hatch=-6.16,sill=1.35;
export const danube={length:23.1,beam:13.7,height:5.4};

function coatings(palette){
  const metal=(name,color,metalness=.21,roughness=.49)=>new T.MeshStandardMaterial({
    name,color,metalness,roughness,side:T.DoubleSide
  });
  const lamp=(name,color)=>new T.MeshStandardMaterial({
    name,color,emissive:color,emissiveIntensity:2.6,side:T.DoubleSide
  });
  return {...palette,
    enamel:metal('Runabout ivory composite',0xbfbdb3,.16,.54),cool:metal('Runabout blue-grey panels',0x848b92,.22,.55),
    faceplate:metal('Runabout glazed surround',0x847b74,.24,.52),
    registry:metal('Runabout charcoal registration',0x22272b,.04,.56),
    pennant:metal('Runabout oxide-red pennant',0xa73b39,.04,.56),
    collar:metal('Runabout nacelle yellow alloy',0xbc9143,.28,.52),
    azul:lamp('Runabout nacelle blue',0x438cff),orange:lamp('Runabout collector glow',0xb6191a),
    carpet:metal('Flight deck weave',0x224465,0,.97),alloy:metal('Runabout champagne alloy',0xb8b099,.29),
    glass:cockpitGlass()
  };
}
function spar(g,m,a,b,w,h=w){
  const start=new T.Vector3(...a),end=new T.Vector3(...b);
  const mid=end.clone().lerp(start,.5),axis=end.sub(start);
  const beam=box(g,m,mid.x,mid.y,mid.z,w,h,axis.length()+.012);
  beam.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize());
  return beam;
}
function belt(g,m,sections){
  // Loft hull skins around the live cabin, in metres above the cockpit floor.
  const geo=new T.BufferGeometry(),pts=[],indices=[];
  for(const [j,[z,w,h1,h2,c]] of sections.entries()){
    const ring=[[-w+c,h1],[w-c,h1],[w,h1+c],[w,h2-c],[w-c,h2],[-w+c,h2],[-w,h2-c],[-w,h1+c]];
    const base=j*8;
    for(let i=0;i<8;i++){
      pts.push(...ring[i],z);
      if(j){
        const a=base+i,b=base+(i+1)%8;
        indices.push(a-8,b-8,b,a-8,b,a);
      }
      if(i>=2&&j===0)indices.push(0,i,i-1);
      if(i>=2&&j===sections.length-1)indices.push(base,base+i-1,base+i);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(indices);
  const hard=geo.toNonIndexed();hard.computeVertexNormals();
  return put(g,hard,m);
}
function profile(g,m,points,y,w){
  const sides=[...points,...points.slice().reverse().map(([x,z])=>[-x,z])];
  return slab(g,m,sides,y,w);
}

function shell(g,m){
  const forebody=group('Runabout forebody');
  g.add(forebody);
  bow(forebody,m,belt);
  belt(g,m.cool,[
    [-7.01,3.07,-1.187,-.09,.28],[-5.21,3.23,-1.26,-.09,.3],[-2,3.05,-1.24,-.09,.28],
    [.61,2.78,-1.18,-.09,.27],[4.28,2.41,-.99,-.09,.18],[10.24,1.8,-.75,-.09,.14],
    [11.55,1.41,-.31,-.10,.093]
  ]);
  const outline=[[2.665,-10.69],[2.977,-8.38],[3.122,-6.94],[3.165,-2.4],[2.37,4.17],[1.71,10.76],[1.37,11.22]];
  profile(g,m.enamel,outline,-.077,.149);
  const carpet=[[1.72,-10.72],[1.77,-9.44],[2.975,-8.38],[2.977,-3.58],[2.36,4.19],[1.69,10.63]];
  profile(g,m.carpet,carpet,-.012,.024);
  roof(g,m,belt);
}

function cockpit(g,m,wall){
  // The launch controls and walking boundaries stay registered to the deck.
  wall(-1.72,-10.49,1.72,-10.49);
  for(const s of [-1,1]){
    wall(1.65*s,-10.5,1.65*s,-9.45,.075);
    wall(1.65*s,-9.45,2.398*s,-8.42,.087);
    wall(2.398*s,-8.42,2.448*s,-7.55,.079);
    wall(2.448*s,-7.55,2.498*s,-6.98,.079);
    wall(2.498*s,-6.98,2.498*s,-6.93,.079);
    const solid=(a,b)=>{
      const length=b-a,z=(b+a)/2;
      box(g,m.enamel,3.023*s,1.185,z,.188,2.392,length).name=
        s<0?'Port hatch wall':'Starboard hatch wall';
      box(g,m.cool,2.91*s,.284,z,.067,.558,length);
      for(const y of [.188,.394])box(g,m.pennant,s*3.121,y,z,.02,.048,length);
      wall(s*2.498,a,s*2.498,b,.081);
    };
    if(s===1)solid(-6.93,-4.04);
    else{
      solid(-5.39,-4.04);
      for(const end of [-6.955,-5.363]){
        box(g,m.cool,-3.02,1.172,end,.32,2.355,.093);
        box(g,m.luminous,-2.833,1.272,end,.064,1.896,.048);
      }
      box(g,m.enamel,-3.02,2.317,hatch,.255,.222,1.7).name='Hatch lintel';
      box(g,m.cool,-3.158,2.241,-5.479,.094,.025,2.878).name='Hatch guide';
      box(g,m.amber,-2.893,2.235,hatch,.062,.031,1.42);
      box(g,m.cool,-3.072,-.032,hatch,.361,.082,1.596);
    }
    const projection=[[0,-8.20],[s*2.6,-8.20],[s*3.016,-7.22],[s*3.019,-4.025],[0,-4.025]];
    slab(g,m.alloy,projection,2.354,.069);
    for(const z of [-8.15,-7.407,-6.2,-5.13]){
      const span=z< -8?.53:1;
      box(g,m.cool,1.293*s,2.306,z,2.54,.096,.968*span);
      box(g,m.enamel,1.293*s,2.267,z,2.42,.044,.882*span);
      box(g,m.luminous,1.253*s,2.236,z,1.788,.039,.633*span);
    }
    box(g,m.enamel,1.95*s,1.18,-4.139,2.282,2.385,.189);
    box(g,m.cool,1.887*s,1.293,-4.265,1.731,1.881,.088);
    box(g,m.charcoal,1.887*s,1.34,-4.324,1.528,1.189,.073);
    for(let j=0;j<6;j++){
      box(g,[m.azul,m.brass,m.teal][j%3],s*(1.496+(j%3)*.085),1.722-j*.146,-4.37,.47+.132*(j%3),.033,.024);
      box(g,m.alloy,2.26*s,1.719-j*.143,-4.371,.389,.048,.023);
    }
    wall(.808*s,-4.139,2.498*s,-4.139,.242);
  }
  box(g,m.cool,0,2.258,-4.139,1.68,.261,.19);
}

function passage(g,m,wall){
  for(const s of [-1,1]){
    const start=3.076*s,end=2.339*s;
    for(const y of [1.181,.391]){
      const member=spar(g,y===1.181?m.enamel:m.rust,[start,y,-4.092],[end,y,4.214],y===1.181?.139:.192,y===1.181?2.39:.157);
      if(y===1.181)member.name=s<0?'Port passage pressure wall':'Starboard passage pressure wall';
    }
    serviceFitting(g,m,s);
    box(g,m.cool,1.132*s,1.163,.017,.173,2.423,8.43);
    wall(1.021*s,-4.042,1.021*s,4.21,.165);
    for(let i=0;i<4;i++){
      const z=-3.028+2.078*i;
      box(g,m.enamel,1.025*s,1.113,z,.089,2.199,1.877);
      box(g,m.alloy,.969*s,1.07,z,.053,1.488,1.57);
      box(g,m.cool,.918*s,1.121,z+.612,.084,.936,.123);
      box(g,m.charcoal,.973*s,1.19,z-.915,.253,2.389,.191);
      box(g,m.teal,.842*s,1.31,z-.915,.023,.47,.057);
      box(g,m.brass,.937*s,.171,z,.085,.125,1.84);
      if(s===1)box(g,m.luminous,0,2.25,z,1.262,.067,.342);
    }
    box(g,m.enamel,1.545*s,1.196,4.195,1.682,2.391,.139);
    wall(s*.705,4.195,s*2.378,4.195,.113);
    for(const z of [-4.16,4.19]){
      const side=z>0?.713:.817;
      box(g,m.cool,s*side,1.084,z,.103,2.252,.362);
      box(g,m.luminous,s*(side-.055),1.102,z,.028,1.599,.135);
    }
  }
  box(g,m.alloy,0,2.395,0,2.15,.14,8.37);
  box(g,m.cool,0,2.244,4.197,1.45,.247,.227);
  box(g,m.ink,0,.003,0,1.62,.007,8.42);
  box(g,m.carpet,0,.008,0,1.37,.005,8.42);
}
function stern(g,m,wall){
  for(const side of [-1,1]){
    const p=[side*2.273,1.153,4.193],q=[side*1.693,1.153,10.619];
    const jointZ=8.52,jointT=(jointZ-p[2])/(q[2]-p[2]);
    spar(g,m.enamel,p,[T.MathUtils.lerp(p[0],q[0],jointT),1.153,jointZ],.172,2.377).name=
      side<0?'Port preserved aft spar':'Starboard preserved aft spar';
    wall(p[0],p[2],q[0],q[2],.119);
    for(let i=0;i<3;i++){
      const z=5.039+1.548*i,x=side*(2.284-i*.139);
      const trimmed=(material,offset,height,depth,thickness,length)=>{
        const begin=z-length/2,end=Math.min(z+length/2,jointZ),center=(begin+end)/2;
        const panel=box(g,material,x+side*(offset-.09*(center-z)),height,center,depth,thickness,end-begin);
        panel.rotation.y=-.09*side;
      };
      trimmed(m.cool,0,1.113,.092,1.63,1.443);
      trimmed(m.enamel,.036,1.076,.096,1.45,1.332);
      trimmed(m.rust,.102,.48,.054,.098,1.519);
    }
    if(side>0)for(let i=0;i<4;i++)box(g,m.luminous,0,2.198,5.039+1.548*i,1.786,.038,.202);
    aftSideGlazing(g,m,side);
    const stripe=box(g,m.rust,side*aftSideX(9.58),.48,9.58,.049,.098,2.12);
    stripe.rotation.y=-.09*side;
    box(g,m.enamel,side*1.608,1.117,10.576,.365,2.305,.295).name=
      side<0?'Port stern support':'Starboard stern support';
  }
  wall(-1.584,10.54,1.584,10.54,.126);
  sternGlazing(g,m);
  box(g,m.enamel,0,.379,10.771,3.39,.782,.721).name='Stern sill';
  box(g,m.enamel,0,2.131,10.61,3.39,.327,.342).name='Stern lintel';
  for(const y of [.785,1.981])box(g,m.cool,0,y,10.469,3.38,.066,.108);
  profile(g,m.enamel,[[2.31,4.213],[1.706,10.671]],2.326,.103);
  belt(g,m.cool,[[10.67,1.632,.088,.769,.082],[11.472,1.4,-.178,.113,.058]]);
}

export function pressureHull(m,wall){
  const hull=group('Runabout pressure hull');
  shell(hull,m);cockpit(hull,m,wall);passage(hull,m,wall);stern(hull,m,wall);flightMarks(hull,m);
  surfaceFittings(hull,m);
  return hull;
}

export function cabinHatch(m){
  const shutter=group('Port cabin hatch');
  box(shutter,m.enamel,0,1.125,0,.173,2.25,1.578).name='Door core';
  for(const s of [-1,1]){
    box(shutter,m.cool,s*.098,1.121,0,.061,1.936,1.438).name='Door backing';
    box(shutter,m.enamel,s*.141,1.121,0,.052,1.786,1.304).name='Door face';
    box(shutter,m.rust,s*.175,.428,0,.04,.107,1.529);
    box(shutter,m.charcoal,s*.174,1.414,.504,.04,.417,.19);
    box(shutter,m.teal,s*.189,1.46,.499,.058,.189,.042);
  }
  hatchFittings(shutter,m);
  return shutter;
}

export function runabout(palette,wall){
  const m=coatings(palette),body=group('Danube passenger runabout'),hull=pressureHull(m,wall);
  body.userData.crownLayout='aft-cap-v1';
  const engines=nacelles(m);engines.position.y=-sill;
  body.add(batch(hull),batch(helm(m,wall)),batch(aft(m,wall)),engines,brow(m));
  const leaf=batch(cabinHatch(m));
  // The reconstructed slider runs between the 3.180 m jamb and the
  // extended boarding tunnel at 3.252 m. Preserve the existing Z travel.
  leaf.scale.x=.129;
  body.add(leaf);
  const close=f=>leaf.position.set(-2.59,.012,hatch+(1-f)*1.671);
  close(0);
  return {body,close};
}
