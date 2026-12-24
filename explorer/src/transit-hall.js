import {box,group} from './parts.js';
import {letters} from './fronts.js';
import {transit as h} from './transit-plan.js';

function beam(g,m,[x,y,z],[a,b,c],size){
  const part=box(g,m,(x+a)/2,(y+b)/2,(z+c)/2,size,Math.hypot(a-x,b-y,c-z),size);
  const up=part.up.clone(),axis=up.clone().set(a-x,b-y,c-z).normalize();
  part.quaternion.setFromUnitVectors(up,axis);
}

function guard(g,m,wall,x,z,u,v){
  const span=Math.hypot(u-x,v-z),bays=Math.ceil(span/1.92);
  wall(x,z,u,v,.084);
  for(let i=0;i<=bays;i++){
    const a=x+(u-x)*i/bays,b=z+(v-z)*i/bays;
    box(g,m.bronze,a,.524,b,.11,1.048,.11);
    box(g,m.charcoal,a,.112,b,.14,.226,.14);
  }
  for(const [y,r,material] of [[.095,.139,m.charcoal],[.49,.042,m.metal],[.74,.042,m.metal],[1.07,.094,m.brass]]){
    beam(g,material,[x,y,z],[u,y,v],r);
  }
}

function nameplate(g,m,caption,x,y,z,w,bothSides=false){
  const sign=group(caption);
  sign.position.set(x,y,z);g.add(sign);
  box(sign,m.bronze,0,0,0,w+.16,.614,.108);
  for(const angle of bothSides?[0,Math.PI]:[0]){
    const face=group('Sign face');
    face.rotation.y=angle;
    sign.add(face);
    box(face,m.glassDark,0,0,.06,w,.52,.027);
    letters(face,caption,m.luminous,w-.34,.008,.265,.077);
    for(const s of [-1,1])box(face,m.teal,s*(w/2-.079),0,.084,.032,.341,.017);
  }
}

function shell(g,m,wall){
  const {left,right,near,far,entrance,pit,bridge,wheelPocket}=h.hall;
  const [pocketLeft,pocketRight,pocketBack]=wheelPocket;
  const [pitLeft,pitRight,pitNear,pitFar]=pit;
  const [bridgeNear,bridgeFar]=bridge;
  function floor(name,x,u,z,v){
    box(g,m.deck,(x+u)/2,-.131,(z+v)/2,u-x,.262,v-z).name=name;
  }
  floor('Inspection foredeck',left,right,pocketBack,pitNear);
  floor('Hall entrance floor',left,pocketLeft,near,pocketBack);
  floor('Foredeck shoulder',pocketRight,right,near,pocketBack);
  floor('Receiving deck',left,right,pitFar,far);
  floor('Inboard loading ledge',left,pitLeft,pitNear,pitFar);
  floor('Outboard loading ledge',pitRight,right,pitNear,pitFar);
  floor('Passenger bridge deck',pitLeft,pitRight,bridgeNear,bridgeFar);
  box(g,m.tile,(pitLeft+pitRight)/2,.004,(bridgeNear+bridgeFar)/2,pitRight-pitLeft,.008,2.28);
  box(g,m.charcoal,(left+right)/2,h.low-.10,(near+far)/2,right-left,.20,far-near);
  box(g,m.wall,(left+right)/2,h.high+.10,(near+far)/2,right-left,.20,far-near);
  const vertical=(x,z,u,v,thickness=.21)=>{
    const p=box(g,m.wall,(x+u)/2,(h.high+h.low)/2,(z+v)/2,Math.hypot(u-x,v-z),h.high-h.low,thickness);
    p.rotation.y=Math.atan2(z-v,u-x);
    wall(x,z,u,v,thickness/2);
  };
  vertical(left,near,left,far);
  vertical(right,near,right,far);
  vertical(left,far,right,far);
  vertical(left,near,entrance[0],near);
  vertical(entrance[1],near,pocketLeft,near);
  vertical(pocketLeft,near,pocketLeft,pocketBack);
  vertical(pocketLeft,pocketBack,pocketRight,pocketBack);
  vertical(pocketRight,pocketBack,pocketRight,near);
  vertical(pocketRight,near,right,near);
  box(g,m.wall,(entrance[0]+entrance[1])/2,(h.high+3.27)/2,near,entrance[1]-entrance[0],h.high-3.27,.21);
  box(g,m.metal,(entrance[0]+entrance[1])/2,-.065,near,entrance[1]-entrance[0],.13,.35);
  nameplate(g,m,'TRANSIT INSPECTION',656,3.67,near+.13,0,3.18);
  for(const x of [pitLeft,pitRight]){
    guard(g,m,wall,x,pitNear,x,bridgeNear);
    guard(g,m,wall,x,bridgeFar,x,pitFar);
  }
  for(const z of [pitNear,bridgeNear,bridgeFar,pitFar])guard(g,m,wall,pitLeft,z,pitRight,z);
  for(const x of [pitLeft,pitRight]){
    for(const z of [10.67,17.08]){
      box(g,m.bronze,x,-2.1,z,.36,4.2,.44);
      const other=x===pitLeft?x+1.25:x-1.25;
      beam(g,m.metal,[x,-.37,z],[other,-3.65,z],.17);
    }
    box(g,m.bronze,x,-.38,14.5,.22,.73,9.94);
  }
  for(let i=0;i<6;i++){
    const z=3.90+i*3.8;
    box(g,m.bronze,(left+right)/2,h.high-.23,z,right-left,.46,.46);
    for(const sign of [-1,1]){
      const x=sign<0?left:right;
      box(g,m.charcoal,x-sign*.19,h.high/2,z,.38,h.high,.42);
      beam(g,m.rust,[x-sign*.32,h.high-3.23,z],[x-sign*2.17,h.high-.29,z],.28);
      box(g,m.luminous,x-sign*1.57,h.high-.74,z,.43,.05,2.21);
    }
  }
  for(const z of [10.35,12.31,16.21,18.12]){
    box(g,m.metal,(pitLeft+pitRight)/2,h.low+.11,z,pitRight-pitLeft,.22,.22);
    box(g,m.amber,(pitLeft+pitRight)/2,h.low+.238,z,1.25,.035,.145);
  }
}

function fixtures(g,m,wall){
  const island=(x,z,a,b)=>{
    wall(x,z,a,z,.06);wall(x,b,a,b,.06);
    wall(x,z,x,b,.06);wall(a,z,a,b,.06);
  };
  const x=659.67,z=5.48;
  island(x-2.12,z-.65,x+2.12,z+.65);
  box(g,m.charcoal,x,.135,z,4.02,.27,1.13);
  box(g,m.bronze,x,.565,z,3.82,.77,1.02);
  box(g,m.rust,x,.563,z+.50,3.52,.51,.061);
  box(g,m.metal,x,1.013,z,4.24,.122,1.29).name='Inspection desk top';
  box(g,m.amber,x,.905,z+.545,3.74,.046,.048);
  for(const d of [-1,1]){
    const u=x+d*1.86;
    box(g,m.charcoal,u,1.539,z-.5,.165,3.076,.17);
    box(g,m.brass,u,1.55,z-.39,.072,2.96,.029);
    const panel=box(g,m.glassDark,x+d*1.02,1.31,z-.061,1.19,.596,.086);
    panel.rotation.x=-.52;
    for(let i=0;i<4;i++)box(g,i===0?m.teal:m.cream,x+d*1.02,1.55-i*.113,z+.023+i*.06,.8-.11*i,.035,.019);
  }
  nameplate(g,m,'INSPECTION DESK',x,2.93,z-.52,3.96);
  for(const [u,v,n] of [[656.45,24.75,1],[660.57,24.75,2]]){
    island(u-1.115,v-1.32,u+1.115,v+1.32);
    box(g,m.charcoal,u,.16,v,2.23,.32,2.64).name='Transit cradle base';
    for(const s of [-1,1]){
      box(g,m.brass,u+s*.77,.093,v,.24,.185,2.66);
      box(g,m.amber,u,.18,v+s*1.326,1.08,.062,.027);
    }
    for(let j=0;j<n;j++){
      const y=.32+j*1.27;
      box(g,m.rust,u,y+.62,v,1.89,1.21,2.19);
      box(g,m.wall,u,y+.64,v,1.71,.98,2.26);
      for(const s of [-1,1]){
        box(g,m.charcoal,u,y+.61,v+s*1.154,1.17,.61,.046);
        box(g,m.metal,u+s*.88,y+.63,v,.148,1.24,2.36);
        for(const t of [-1,1])box(g,m.bronze,u,y+.63+t*.55,v+s*1.149,1.92,.146,.127);
      }
    }
  }
}

function cassette(g,m){
  for(const x of h.bearings){
    box(g,m.bronze,x,3.66,0,.53,.43,5.74);
    box(g,m.metal,x,-.42,0,.51,.44,5.74);
    for(const s of [-1,1]){
      const z=v=>s*v;
      box(g,m.rust,x,1.62,z(2.684),.64,3.67,.322);
      function seat(step,material,y,r,w){
        const angle=s*step*Math.PI/48;
        const at=d=>[x,h.axis+d*Math.cos(angle),d*Math.sin(angle)];
        const foot=box(g,m.metal,...at(h.inner-.18),.52,.36,.39);
        foot.rotation.x=angle;foot.name='Lock cassette bearing';
        beam(g,material,[x,y,z(r)],at(h.inner-.21),w);
      }
      seat(10,m.metal,3.62,1.91,.39);
      seat(19,m.bronze,3.53,2.48,.32);
      beam(g,m.brass,[x,3.62,z(3.89)],[x,5.35,z(3.02)],.22);
      seat(31,m.bronze,-.46,2.49,.30);
      seat(40,m.metal,-.53,1.79,.44);
    }
  }
  const center=(h.bearings[0]+h.bearings.at(-1))/2,run=h.bearings.at(-1)-h.bearings[0]+.4;
  for(const s of [-1,1]){
    box(g,m.charcoal,center,3.91,s*1.21,run,.19,.46);
    box(g,m.bronze,center,-.69,s*1.78,run,.22,.37);
  }
}

export function transitHall(m,wall){
  const g=group('Transited cargo inspection');
  shell(g,m,wall);
  fixtures(g,m,wall);
  cassette(g,m);
  const {pit,bridge}=h.hall,x=(pit[0]+pit[1])/2,y=3.72,z=bridge[0]+.02;
  nameplate(g,m,'PASSENGER BRIDGE',x,y,z,3.86,true);
  const seat=y+.28;
  for(const side of [-1,1]){
    const strap=box(g,m.bronze,x+side*1.68,(h.high+seat)/2,z,.074,h.high-seat,.083);
    strap.name='Bridge sign hanger';
  }
  return g;
}
