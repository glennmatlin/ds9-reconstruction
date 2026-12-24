import * as T from 'three';
import {crossesEscapeBank} from './docking-escape.js';
import {group,rad} from './parts.js';
import {casting,intersections,recessField,sheet} from './rim-cutouts.js';

// The 28.8 m crest follows the between-port silhouette in the close side view.
// Ease back to each fixed docking seat without moving the pressure spine.
function crownWeight(theta){
  const stop=30*rad,primary=120*rad;
  const fromStop=Math.abs(theta-Math.round(theta/stop)*stop);
  const fromPrimary=Math.abs(theta-Math.round(theta/primary)*primary);
  return Math.min(
    T.MathUtils.smoothstep(fromStop,2.6*rad,5.6*rad),
    T.MathUtils.smoothstep(fromPrimary,8.75*rad,11.75*rad),
  );
}

export function dorsalCrown(theta,height){
  const low=23.4,initial=34.1176,cap=28.8;
  return height-crownWeight(theta)*Math.max(0,height-low)*(initial-cap)/(initial-low);
}

// Return the opening slope to the fixed seat near each primary collar before reaching the shoulder.
export function dorsalBed(theta,u,d=0){
  const angle=Math.abs(theta-Math.round(theta/(120*rad))*120*rad);
  const seat=T.MathUtils.smoothstep(angle,4.6*rad,6*rad);
  // Back the pressure return until it clears the last shoulder plate.
  const seatLip=.45*seat*(1-T.MathUtils.smoothstep(angle,6*rad,6.65*rad));
  const r0=676-5.5*seat,r1=704+4.5*seat+seatLip;
  const y0=30.1-2.35*seat,y1=16.2-6.7*seat;
  return [T.MathUtils.lerp(r0,r1,u),T.MathUtils.lerp(y0,y1,u)-d,0];
}

// Fractions along the housing span and across the inclined face. The
// second and third apertures occupy the same azimuth at different radii.
const long=[
  [[.965,.88],[.955,.236],[.952,.192],[.946,.169],[.847,.407],
    [.828,.47],[.781,.815],[.777,.861],[.778,.907],[.78,.933],[.787,.95],[.956,.981],[.961,.963],[.964,.934]],
  [[.765,.674],[.76,.639],[.753,.647],[.641,.931],[.643,.951],
    [.734,.935],[.741,.914],[.764,.757],[.767,.722]],
  [[.73,.026],[.394,.043],[.383,.071],[.38,.155],[.373,.521],
    [.378,.58],[.386,.595],[.62,.262],[.727,.034]],
  [[.356,.054],[.217,.079],[.21,.12],[.212,.22],[.254,.775],
    [.258,.799],[.266,.804],[.342,.661],[.353,.631],[.357,.561],[.359,.11]],
  [[.173,.086],[.069,.118],[.064,.163],[.066,.248],[.099,.981],
    [.106,1],[.227,.858],[.234,.811],[.232,.731],[.181,.156]],
];
// The shorter runs follow the four shapes on the plan beside a pylon.
// Keep the wide end and its paired triangle on the shoulder.
const short=[
  [[.204,.082],[.212,.028],[.338,.028],[.345,.085],[.337,.716],
    [.252,.952],[.243,.915]],
  [[.355,.062],[.362,.022],[.594,.022],[.594,.042],[.365,.652],[.353,.636]],
  [[.517,.951],[.653,.424],[.666,.438],[.678,.940],[.671,.968],[.521,.966]],
  [[.679,.392],[.829,.096],[.841,.119],[.889,.903],[.885,.964],
    [.700,.964],[.690,.908]],
];

function details(bay,m,poly,point,i){
  const gold=sheet(bay,m.gold,'Diagonal spars',true);
  const rib=sheet(bay,m.light,'Tie plates',true);
  const dark=sheet(bay,m.dark,'Service lines',true);
  const a=Math.min(...poly.map(p=>p[0])),b=Math.max(...poly.map(p=>p[0]));
  const local=(u,v,depth)=>{
    const t=T.MathUtils.lerp(a,b,u);
    const [lo,hi]=intersections(poly,t);
    return point(t,T.MathUtils.lerp(lo(t),hi(t),v),depth);
  };
  function beam(layer,x1,y1,x2,y2,w,d){
    casting(layer,[local(x1,y1-w,d),local(x1,y1+w,d),
      local(x2,y2+w,d),local(x2,y2-w,d)],d-2.17);
  }
  const n=Math.max(2,Math.round((b-a)*21));
  for(let j=0;j<n;j++){
    const x=(j+.053)/n,z=(j+.948)/n;
    const y=(i+j)%2?.104:.896;
    beam(gold,x,y,z,1-y,.061,.76);
    beam(dark,x+.08/n,1-y,z-.12/n,y,.028,1.64);
    const center=(x+z)*.5;
    beam(rib,center-.18/n,.51,center+.16/n,.51,.129,1.20);
    for(const k of [.18,.28,.38]){
      const h=x+k/n;
      beam(gold,h,.62*y+.20,h+.05/n,.62*y+.20,.093,1.51);
    }
  }
  for(const layer of [gold,rib,dark])layer.finish();
}

export function dorsalPockets(root,m,index,steps,point,drop){
  const plan=index%4===1||index%4===2?long:short;
  const shapes=index%4<2?plan:plan.map(poly=>poly.map(([t,u])=>[1-t,u]));
  recessField(root,m,steps,point,drop,shapes,details,true);
}

// The detached section shows seven ribbed panels on the inner lip.
// The pitch on the shoulders is inferred. Stop short of the collar seats.
export function dorsalLouvres(shell,m,index,a,b,sweep,fitCrown=true){
  const first=index%4===0,last=index%4===3;
  const count=first||last?6:7;
  const start=first?(30*index+6.35)*rad:a-.85*rad;
  const end=last?(30*(index+1)-6.35)*rad:b;
  const crown=group('Dorsal ventilation');
  shell.add(crown);
  const seating=r=>33.38-.222*(r-655);
  // Keep all folded blades on the same carrier and preserve the 0.56 m rim.
  // Preserve the photographed gold-bed endpoint under the outer sill at
  // R670.5. Flatten just this crest from the new 28.8 m inner control to
  // 28.36 m outside, retaining louver folds and all cavity floor depths.
  const y=(angle,r)=>{
    const crest=seating(r)+.56,next=28.8-.0274*(r-654.2);
    return fitCrown?crest-crownWeight(angle)*Math.max(0,crest-next)-.56:seating(r);
  };
  const inner=655.25,outer=669.24;
  const run=(r,h=0)=>angle=>[r,y(angle,r)+h];
  const steps=count*3;
  // Keep the returns above every open berth gap and lifeboat row.
  const bearing=i=>T.MathUtils.lerp(start,end,i/steps);
  const buried=(side,i)=>side===0&&(first||i>0)&&!crossesEscapeBank(bearing(i),bearing(i+1));
  // Carry the lower lip one metre farther into the hull at the full cut.
  // Both ends of a tapered floor panel must remain buried across its diagonal.
  const overlap=angle=>fitCrown?crownWeight(angle):0;
  sweep(crown,start,end,[
    angle=>[654.2,(fitCrown?dorsalCrown(angle,30.04):30.04)-overlap(angle)],
    angle=>[670.28,26.93-overlap(angle)],run(670.28,.56),run(outer,.56),
    run(outer),run(inner),run(inner,.56),run(654.2,.56),
  ],m.hull,steps,false,buried).name='Ventilation sill';

  // Interpolate on each chord, including between stations. Each folded
  // blade enters the sill on both edges and ends behind the two rails.
  const at=(t,r,h)=>{
    const k=Math.min(steps-1,Math.floor(t*steps));
    const edge=i=>{
      const angle=T.MathUtils.lerp(start,end,i/steps);
      return new T.Vector3(r*Math.cos(angle),y(angle,r)+h,r*Math.sin(angle));
    };
    return edge(k).lerp(edge(k+1),t*steps-k);
  };
  const strip=(t,h)=>[at(t,inner-.12,h),at(t,outer+.12,h)];
  const ribs=sheet(crown,m.light,'Panel dividers',true);
  for(let j=0;j<=count;j++){
    const l=Math.max(0,(j-.031)/count),r=Math.min(1,(j+.031)/count);
    casting(ribs,[...strip(l,.545),...strip(r,.545).reverse()],-.72);
  }
  ribs.finish();
  for(let j=0;j<count;j++){
    const blades=sheet(crown,m.hull,'Louvres '+(j+1),true);
    const edge=(k,h)=>strip((j+.031+.938*k/19)/count,h);
    for(let k=0;k<19;k++){
      const ridge=edge(k+.33,.438);
      blades.panel(...edge(k+.083,-.05),ridge[1],ridge[0]);
      blades.panel(...ridge,...edge(k+.816,-.05).reverse());
    }
    blades.finish();
  }
}
