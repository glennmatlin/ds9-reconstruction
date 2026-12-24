import * as T from 'three';
import {box,put,group,batch,rad} from './parts.js';
import {place} from './express.js';
import {atRing,locate} from './ring-layout.js';
import {adjoinsPlant,portal} from './column-plan.js';
import {hub,entry,chamberSump,sumpHeight} from './service-plan.js';

export const polygon=(r,n=48,pose=atRing(0,0),phase=0)=>Array.from({length:n},(_,i)=>{
  const a=i*2*Math.PI/n+phase;
  return locate(pose,r*Math.sin(a),r*Math.cos(a));
});
export const rectangle=(p,w,d)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>locate(p,x,z));
export const segments=(points,visit)=>points.forEach((p,i)=>visit(p,points[(i+1)%points.length],i));

export function beam(g,m,p,q,y,w,h){
  const [x,z]=p,[u,v]=q;
  const piece=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(x-u,z-v)+.003,h,w);
  piece.rotation.y=Math.atan2(z-v,u-x);
  return piece;
}
export function barrier(g,m,wall,outline,guard=true){
  segments(outline,(p,q)=>{
    wall(...p,...q,.107);
    for(const [y,h,w,mat] of [[.088,.176,.156,m.charcoal],[.172,.035,.16,m.bronze]]){
      beam(g,mat,p,q,y,w,h);
    }
    if(!guard)return;
    beam(g,m.metal,p,q,.543,.046,.077);
    beam(g,m.brass,p,q,1.115,.071,.069);
    const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/1.41);
    for(let i=0;i<n;i++){
      const x=T.MathUtils.lerp(p[0],q[0],i/n),z=T.MathUtils.lerp(p[1],q[1],i/n);
      box(g,m.metal,x,.563,z,.087,1.126,.087);
    }
  });
}

const vectors=points=>points.map(([x,z])=>new T.Vector2(x,-z));
export function plate(g,m,edge,holes,height,thickness){
  const shape=new T.Shape(vectors(edge));
  for(const points of holes)shape.holes.push(new T.Path(vectors(points)));
  const solid=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});
  solid.rotateX(-Math.PI/2);
  return put(g,solid,m,0,height-thickness,0);
}

const count=12;
export const jambDepth=.36;
function lining(g,m,wall,r,n,area,isHub){
  const half=r*Math.tan(Math.PI/n),lo=(area.bottom??area.y)-area.y,hi=area.top-area.y;
  const sill=area.key==='bulk'?null:entry(area),sign=isHub?1:-1;
  for(let i=0;i<n;i++){
    const theta=i*360/n,pose=atRing(theta,r);
    const side=place(group(isHub?'Service column':'Pressure shell'),pose);
    const room=area.rooms?.find(item=>item.theta===theta);
    const transfer=isHub&&adjoinsPlant(area.key)&&(theta===0||theta===180);
    const opening=isHub?theta===sill?.theta?1.80:transfer?portal:0:room?2.10:0;
    const run=(a,b,y0,y1,d,t,mat)=>box(side,mat,(a+b)/2,(y0+y1)/2,d,b-a,y1-y0,t);
    function panel(a,b){
      const w=b-a,c=(a+b)/2;
      run(a,b,lo-.17,hi,-sign*.11,.225,isHub?m.charcoal:m.wall);
      wall(...locate(pose,a,0),...locate(pose,b,0),.224);
      if(lo>0)return;
      for(const [y,h,mat] of [[.11,.22,m.charcoal],[.32,.135,m.bronze],[2.73,.083,m.metal],[3.12,.21,m.charcoal]]){
        run(a,b,y-h/2,y+h/2,sign*.062,.123,mat);
      }
      if(w<1.4)return;
      const repeat=Math.ceil(w/4.6);
      for(let k=0;k<repeat;k++){
        const x=a+w*(k+.5)/repeat,half=w/(2*repeat)-.21;
        run(x-half,x+half,.49,2.61,sign*.041,.07,isHub?m.wall:m.metal);
        run(x-half+.09,x+half-.09,.59,2.49,sign*.089,.034,isHub?m.bronze:m.wall);
        if((k+i)%3===0)for(let t=0;t<6;t++){
          run(x-.35*half,x+.35*half,1.62+t*.10,1.674+t*.10,sign*.119,.048,m.charcoal);
        }
      }
      if(w>2)run(c-.102,c+.102,lo,hi,sign*.138,.172,m.charcoal);
    }
    if(opening){
      panel(-half,-opening);panel(opening,half);
      run(-opening,opening,3.30,hi,-sign*.109,.222,m.charcoal);
      if(lo<0)run(-opening,opening,lo,-.02,-sign*.109,.222,m.charcoal);
      run(-opening,opening,3.35,3.52,sign*.069,.127,m.brass);
    }else panel(-half,half);
    // Deep horizontal seams give the shafts a readable vertical scale.
    for(let y=-4.2;y>lo+.24;y-=4.2)run(-half,half,y-.14,y+.14,sign*.12,.23,m.metal);
    for(let y=4.2+Math.max(0,lo);y<hi-.19;y+=4.2){
      run(-half,half,y-.18,y+.18,sign*.106,.213,m.bronze);
      if(i%2)run(-.75,.75,y+.043,y+.119,sign*.217,.044,m.trim);
    }
    g.add(side);
  }
}

export function enclosure(area,m,wall,openings,topVoids=[],bottomVoids=[]){
  const g=group(area.title+' / pressure envelope');
  const outerCount=area.rooms?12:72;
  const footprint=(r,n)=>polygon(r/Math.cos(Math.PI/n),n,atRing(0,0),Math.PI/n);
  const inner=footprint(hub+jambDepth,count),rim=footprint(area.outer,outerCount);
  if(area.key==='bulk'){
    // Level 32's perforated ceiling is the Level 30 walking surface.
    // Only the outboard shelf rises. The tank cradles sit on this ledge.
    const back=footprint(area.back,outerCount);
    plate(g,m.deck,back,[rim],area.ledge-area.y,.176);
    plate(g,m.charcoal,back,[inner],area.top-area.y+.176,.176);
    lining(g,m,wall,hub+jambDepth,count,area,true);
    lining(g,m,wall,area.outer,outerCount,{...area,top:area.ledge},false);
    lining(g,m,()=>{},area.back,outerCount,{...area,bottom:area.ledge},false);
    return batch(g);
  }
  plate(g,m.deck,rim,[inner,...openings],0,.218);
  plate(g,area.key==='fuel'?m.deck:m.charcoal,rim,[inner,...topVoids],area.top-area.y+.176,.176);
  let outside=area;
  if(area.key==='generator'){
    const r=chamberSump.radius,low=area.bottom-area.y;
    const bottom=sumpHeight(area,area.outer),high=bottom-area.y;
    outside={...area,bottom};
    plate(g,m.charcoal,footprint(r,outerCount),[inner,...bottomVoids],low,.166);
    const angle=Math.PI/outerCount,facet=Math.cos(angle);
    const points=[
      [r,low],[area.outer,high],[area.outer,high-.166],[r,low-.166],[r,low],
    ].map(([radius,y])=>new T.Vector2(radius/facet,y));
    put(g,new T.LatheGeometry(points,outerCount,angle),m.charcoal);
  }else if(area.bottom){
    plate(g,m.charcoal,rim,[inner,...bottomVoids],area.bottom-area.y,.166);
  }
  lining(g,m,wall,hub+jambDepth,count,area,true);
  lining(g,m,wall,area.outer,outerCount,outside,false);
  return batch(g);
}

export function threshold(g,m,pose,w){
  const border=place(group('Threshold collar'),pose);g.add(border);
  for(const s of [-1,1]){
    box(border,m.charcoal,s*(w+.135),1.61,-.094,.278,3.24,.185);
    box(border,m.bronze,s*(w+.148),1.63,-.196,.166,3.18,.047);
    box(border,m.trim,s*(w+.085),1.71,-.229,.028,1.36,.029);
  }
  box(border,m.brass,0,.004,0,2*w,.012,.26);
  box(border,m.bronze,0,3.37,-.14,2*w+.54,.18,.275);
}

// Draw uninterrupted concentric guide strips only in the clear inner aisle.
export function lanes(g,m,r,n=96){
  for(const [offset,width,mat] of [[-.148,.133,m.bronze],[.017,.032,m.brass],[.112,.041,m.metal]]){
    const band=put(g,new T.RingGeometry(r+offset-width/2,r+offset+width/2,n),mat,0,.009,0);
    band.rotation.x=-Math.PI/2;
  }
  for(let i=0;i<12;i++){
    const arm=place(group('Aisle marker'),atRing(i*30,r));
    for(const s of [-1,1])box(arm,m.cream,s*.49,.01,.53,.764,.008,.213).rotation.y=-s*26*rad;
    g.add(arm);
  }
}
