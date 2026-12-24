import * as T from 'three';
import {rad} from './parts.js';
import {casting,intersections,recessField,sheet} from './rim-cutouts.js';

// Blend into the original mounting seats underneath each primary collar.
// All measured pocket edges stay out of the transition.
export function flare(theta){
  const third=120*rad;
  const fromAxis=Math.abs(theta-Math.round(theta/third)*third);
  return T.MathUtils.smoothstep(fromAxis,6.95*rad,9.35*rad);
}

export function outerBed(theta,u,depth=0){
  const s=flare(theta);
  return [
    680+8*s+(20+3*s)*u,
    -25.8+3.9*s+(5.8+9.95*s)*u+depth,
    0,
  ];
}

// Each pair is [fraction of the shell arc, fraction across the inset].
// In miniature view 5 the two openings meet near a housing joint.
// The longer points turn towards opposite ends of the unbroken bevel.
const outlines=[
  [[.545,0],[.679,0],[.690,.152],[.681,.92],[.674,1],
    [.505,1],[.482,.869],[.477,.624]],
  [[.715,0],[.842,0],[.922,.597],[.925,.803],[.911,.944],
    [.895,1],[.738,1],[.73,.943],[.711,.282],[.711,.105]],
];

function plan(index){
  const flip=index%4>1;
  return outlines.map(outline=>outline.map(([t,v])=>[flip?1-t:t,v]));
}

function fittings(parent,m,poly,point){
  const gold=sheet(parent,m.gold,'Gold cross-braces');
  const steel=sheet(parent,m.light,'Recessed tie plates');
  const dark=sheet(parent,m.dark,'Manifold and struts');
  const left=Math.min(...poly.map(p=>p[0])),right=Math.max(...poly.map(p=>p[0]));
  const local=(x,y,d)=>{
    const t=T.MathUtils.lerp(left,right,x);
    const [a,b]=intersections(poly,t);
    return point(t,T.MathUtils.lerp(a(t),b(t),y),d);
  };
  // Each casting returns into the underlying bronze tray. The curved
  // corners outside the frame remain open for the tapered end plates.
  function rib(layer,x0,x1,y0,y1,w,depth){
    const p=[local(x0,y0-w,depth),local(x0,y0+w,depth),
      local(x1,y1+w,depth),local(x1,y1-w,depth)];
    casting(layer,p,4.18-depth);
  }
  for(let i=0;i<5;i++){
    const a=.058+.178*i,b=a+.172;
    const y=i%2?.202:.798;
    rib(gold,a,b,y,1-y,.062,.72);
    rib(dark,a+.014,b-.021,1-y,y,.029,2.47);
    rib(steel,a+.053,a+.123,.50,.50,.102,1.76);
    for(const v of [.127,.873])rib(gold,a,b,v,v,.033,1.25);
    for(let j=0;j<3;j++){
      const x=a+.017+j*.021,q=i%2?.70:.30;
      rib(dark,x,x+.009,q,q,.101,1.97);
    }
  }
  for(const layer of [gold,dark,steel])layer.finish();
}

export function outerPockets(root,m,index,steps,point,drop){
  recessField(root,m,steps,point,drop,plan(index),fittings);
}
