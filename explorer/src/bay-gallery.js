import {ExtrudeGeometry,Shape,Vector2,Vector3} from 'three';
import {box,group,put} from './parts.js';

const deck=6.27;
const xWall=18.75,zWall=16;
const xGuard=16.35,zGuard=13.60;
const extensionEnd=32.50,extensionBack=-7.50,extensionFront=-.15;
const stairStart=20.20,stairEnd=30.28,stairBack=-2.16,stairFront=-.32;
const count=36,run=(stairEnd-stairStart)/count,rise=deck/count;

function beam(g,m,a,b,w,d=w){
  const start=new Vector3(...a),end=new Vector3(...b).sub(start);
  const part=box(g,m,...start.addScaledVector(end,.5),w,end.length(),d);
  part.quaternion.setFromUnitVectors(new Vector3(0,1,0),end.normalize());
}

function span(g,m,a,b,y,h,d){
  const [x,z]=a,[u,v]=b;
  const part=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),h,d);
  part.rotation.y=-Math.atan2(v-z,u-x);
}

function floor(g,m,x,u,z,v){
  box(g,m.deck,(x+u)/2,deck-.134,(z+v)/2,u-x,.268,v-z);
}

function guard(g,m,wall,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  span(g,m.bronze,a,b,deck-.069,.210,.124);
  span(g,m.charcoal,a,b,deck+.111,.199,.070);
  span(g,m.metal,a,b,deck+.518,.051,.049);
  span(g,m.brass,a,b,deck+1.049,.067,.063);
  const n=Math.ceil(length/2.04);
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,x=a[0]+dx*t,z=a[1]+dz*t;
    const angle=-Math.atan2(dz,dx);
    box(g,m.charcoal,x,deck+.038,z,.160,.076,.139).rotation.y=angle;
    box(g,m.metal,x,deck+.520,z,.079,1.04,.080).rotation.y=angle;
    box(g,m.bronze,x,deck+.817,z,.104,.223,.096).rotation.y=angle;
  }
  wall(...a,...b,.071);
}

function skirt(g,m,a,b){
  span(g,m.charcoal,a,b,deck-.206,.245,.236);
  span(g,m.bronze,a,b,deck-.229,.100,.284);
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const n=Math.floor(length/2.33);
  for(let i=0;i<n;i++){
    const t=(i+.5)/n;
    const a1=[a[0]+dx*t-.22*dx/length,a[1]+dz*t-.22*dz/length];
    const b1=[a[0]+dx*t+.22*dx/length,a[1]+dz*t+.22*dz/length];
    span(g,m.amber,a1,b1,deck-.228,.036,.30);
  }
}

function brackets(g,m){
  for(const s of [-1,1]){
    for(const x of [-14.0,-9.4,-4.7,0,4.7,9.4,14.0]){
      beam(g,m.charcoal,[x,deck-1.29,s*(zWall-.12)],[x,deck-.287,s*(zGuard+.38)],.160,.158);
      beam(g,m.bronze,[x,deck-1.084,s*(zWall-.136)],[x,deck-.26,s*(zGuard+.77)],.087,.148);
    }
    for(const z of s<0?[-11.52,-6.89,-2.25,2.25,6.89,11.52]:[9.93,12.64]){
      beam(g,m.charcoal,[s*(xWall-.12),deck-1.29,z],[s*(xGuard+.38),deck-.287,z],.160,.158);
      beam(g,m.bronze,[s*(xWall-.133),deck-1.084,z],[s*(xGuard+.77),deck-.26,z],.087,.148);
    }
  }
}

function perimeter(g,m,wall){
  floor(g,m,-xWall,-xGuard,-zWall,zWall);
  floor(g,m,xGuard,xWall,-zWall,zWall);
  floor(g,m,-xGuard,xGuard,-zWall,-zGuard);
  floor(g,m,-xGuard,xGuard,zGuard,zWall);
  const inner=[[-xGuard,-zGuard],[xGuard,-zGuard],[xGuard,zGuard],[-xGuard,zGuard]];
  inner.forEach((a,i)=>{
    const b=inner[(i+1)%inner.length];
    guard(g,m,wall,a,b);
    skirt(g,m,a,b);
  });

  for(const s of [-1,1]){
    span(g,m.cream,[-xGuard,s*(zGuard+.235)],[xGuard,s*(zGuard+.235)],deck+.003,.006,.056);
    span(g,m.cream,[s*(xGuard+.235),-zGuard],[s*(xGuard+.235),zGuard],deck+.003,.006,.056);
    wall(-xWall,s*zWall,xWall,s*zWall,.154);
  }
  wall(-xWall,-zWall,-xWall,zWall,.154);
  wall(xWall,8,xWall,zWall,.154);
  guard(g,m,wall,[xWall,-zWall],[xWall,extensionBack]);
  guard(g,m,wall,[xWall,extensionFront],[xWall,8]);
  brackets(g,m);
}

function mezzanine(g,m,wall){
  floor(g,m,xWall,stairStart,extensionBack,extensionFront);
  floor(g,m,stairStart,stairEnd,extensionBack,stairBack);
  floor(g,m,stairStart,stairEnd,stairFront,extensionFront);
  floor(g,m,stairEnd,extensionEnd,extensionBack,extensionFront);

  for(const [a,b] of [
    [[xWall,extensionBack],[extensionEnd,extensionBack]],
    [[extensionEnd,extensionBack],[extensionEnd,extensionFront]],
    [[extensionEnd,extensionFront],[stairEnd,extensionFront]],
    [[stairStart,extensionFront],[xWall,extensionFront]],
  ]){
    guard(g,m,wall,a,b);
    skirt(g,m,a,b);
  }
  guard(g,m,wall,[stairStart,stairBack],[stairStart,stairFront]);
  for(const z of [stairBack,stairFront])guard(g,m,wall,[stairStart,z],[stairEnd,z]);

  span(g,m.brass,[xWall,-3.01],[30.72,-3.01],deck+.003,.006,.056);
  span(g,m.brass,[xWall,-3.91],[31.61,-3.91],deck+.003,.006,.056);
  for(const x of [19.36,22.11,24.86,27.61,30.36]){
    box(g,m.metal,x,deck-.210,-4.907,.158,.105,4.705);
    box(g,m.luminous,x,deck-.278,-4.978,.066,.032,3.079);
  }
}

function stair(g,m,groundWall){
  // Center all risers on the walking slope. The end half-treads continue
  // flush into the ground and gallery floors at the axis endpoints.
  const points=[[stairStart,0]];
  for(let i=1;i<=count;i++){
    const x=stairStart+(i-.5)*run,y=i*rise;
    points.push([x,y-rise],[x,y]);
    box(g,m.metal,x+.033,y+.002,(stairBack+stairFront)/2,.066,.004,stairFront-stairBack-.137);
  }
  points.push([stairEnd,deck],[stairEnd,-.081],[stairStart,-.081]);
  const shape=new Shape(points.map(([x,y])=>new Vector2(x,y)));
  put(g,new ExtrudeGeometry(shape,{depth:stairFront-stairBack-.038,bevelEnabled:false}),m.deck,0,0,stairBack+.019);

  for(const s of [-1,1]){
    const z=s<0?stairBack+.075:stairFront-.075;
    const a=stairStart+.077,b=stairEnd-.066;
    const at=x=>(x-stairStart)/run*rise;
    beam(g,m.brass,[a,at(a)+1.006,z],[b,at(b)+1.006,z],.052,.062);
    beam(g,m.metal,[a,at(a)+.489,z],[b,at(b)+.489,z],.044,.045);
    for(let i=0;i<7;i++){
      const x=stairStart+.078+i*1.642;
      box(g,m.bronze,x,at(x)+.502,z,.064,1.006,.079);
    }
    const skin=s<0?stairBack+.012:stairFront-.012;
    beam(g,m.bronze,[stairStart+.16,.049,skin],[stairEnd-.04,deck-.215,skin],.048,.020);
    const height=4.71;
    box(g,m.charcoal,stairEnd-1.81,height*.5,skin,.086,height,.020);
    box(g,m.bronze,stairEnd-.105,2.95,skin,.078,5.90,.020);
  }
  for(const z of [stairBack,stairFront])groundWall(stairStart,z,stairEnd,z,.073);
  groundWall(stairEnd,stairBack,stairEnd,stairFront,.072);
}

export function bayGallery(g,m,groundWall,upperWall){
  const loop=group('Launch bay perimeter gallery');
  const extension=group('Maintenance mezzanine');
  const flight=group('Maintenance stair and enclosed stringers');
  g.add(loop,extension,flight);
  perimeter(loop,m,upperWall);
  mezzanine(extension,m,upperWall);
  stair(flight,m,groundWall);
}
