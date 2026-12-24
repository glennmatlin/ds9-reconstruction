import * as T from 'three';
import {box,group,put} from './parts.js';
import {face,stripe} from './promenade-parts.js';

// A broad base narrows to the pointed railing support in the filmed
// arcade. Keep the projecting end above the walking envelope.
export function galleryFin(g,m,x){
  const pier=group('Gallery pier');g.add(pier);pier.position.x=x;
  pier.rotation.y=-Math.PI/2;
  const blade=[[-.035,3.01],[.48,3.12],[.71,3.41],[.64,3.62],[.38,3.96],[.08,4.19],[.21,3.85],[.20,3.61],[-.035,3.35]];
  face(pier,m.metal,blade,-.133,.266);
  for(const q of [-1,1]){
    const z=q*.145;
    face(pier,m.bronze,[[.11,3.18],[.51,3.25],[.626,3.43],[.53,3.59],[.24,3.956],[.31,3.535]],z,.012);
    stripe(pier,m.brass,.59,3.408,.277,3.81,z+q*.024,.028);
    for(let i=0;i<3;i++)stripe(pier,m.ink,.24+i*.087,3.25,.285+i*.087,3.36,z+q*.017,.049);
  }
  box(g,m.brass,x,3.428,.702,.193,.081,.033);
}

function wing(g,m,s,b){
  face(g,m.wall,[[s*1.009,.16],[s*b,.16],[s*b,2.702],[s*1.009,2.51]],.15,.028);
  for(const [a,h,c,y,w] of [[b-.071,.19,1.10,1.57,.107],[1.098,1.57,b-.046,2.596,.099],
    [b-.078,.963,1.098,1.568,.121],[b-.056,.15,b-.053,2.611,.074]]){
    stripe(g,m.charcoal,s*a,h,s*c,y,.207,w);
  }
  stripe(g,m.metal,s*(b-.074),2.401,s*1.16,1.56,.231,.034);
}
export function lintel(g,m,w,sign){
  const half=w/2-.108;
  if(half<1.316)return;
  wing(g,m,1,half);wing(g,m,-1,half);
  if(sign)return;
  const top=[[0,2.866],[.44,2.831],[.86,2.69],[1.088,2.49]];
  for(const s of [-1,1])for(let i=1;i<top.length;i++){
    const [x,y]=top[i-1],[u,v]=top[i];
    stripe(g,m.charcoal,x*s,y,u*s,v,.227,.236);
    stripe(g,m.cream,x*s,y-.025,u*s,v-.025,.251,.048);
  }
  for(let i=0;i<7;i++)box(g,m.brass,(i-3)*.185,2.612,.225,.119,.046,.014);
}
export function shopWindow(g,m,span,n){
  if(span<3.04)return;
  const tone=[m.rust,m.bronze,m.charcoal][n%3];
  const edge=span/2-.169;
  const glass=group('Merchandise recess');g.add(glass);
  for(const q of [-1,1]){
    const x=q*edge;
    stripe(glass,m.cream,x,.718,x,1.92,.221,.037);
    stripe(glass,m.cream,x,1.92,q*(edge-.55),2.58,.221,.037);
  }
  if(n%5===0){
    for(const q of [-1,1]){
      const ring=put(glass,new T.RingGeometry(.383,.408,32),q>0?m.amber:m.brass,0,1.722,.207+q*.004);
      ring.scale.x=1.24;ring.rotation.z=q*.649;
    }
    face(glass,m.brass,[[-.174,1.472],[.016,2.093],[.142,1.472],[0,1.536]],.229,.02);
    return;
  }
  const shelf=.884;
  box(glass,m.bronze,0,shelf-.022,.23,span*.5,.07,.191);
  box(glass,m.luminous,0,2.486,.207,span*.374,.023,.062);
  if(n%3===0){
    for(let i=-2;i<=2;i++){
      const h=.56+.197*((n+i+3)%4);
      const bar=box(glass,[m.rust,m.brass,m.metal,m.cream][(i+4+n)%4],i*.301,shelf+h/2+.024,.216,.224,h,.112);
      bar.rotation.z=i*.038;
      for(const a of [.131,.22])box(glass,tone,i*.301,shelf+a,.274,.222,.026,.015);
    }
  }else{
    for(let i=-1;i<=1;i++){
      const urn=group('Ceramic');glass.add(urn);urn.position.set(i*.502,.921,.216);
      const size=1-.233*Math.abs(i);
      urn.scale.set(size,.87+.17*((i+3+n)%3),.36);
      const profile=[[.0,0],[.161,0],[.119,.075],[.224,.407],[.212,.465],[.087,.597],[.068,.725],[.121,.76]].map(([x,y])=>new T.Vector2(x,y));
      put(urn,new T.LatheGeometry(profile,9),i?tone:m.cream);
      for(const [y,r] of [[.404,.233],[.465,.222],[.766,.131]])
        put(urn,new T.CylinderGeometry(r,r,.031,9,1,true),m.brass,0,y,0);
    }
  }
}
