import * as T from 'three';
import {group,batch,box,slab,put} from './parts.js';
import {temple,midpoint,templeFace} from './stage.js';
import {letters} from './fronts.js';

const rimY=.99,radius=1.17,outside=1.655;
const head=3.18,standing=2.05;

// The surviving photo shows the ring clipped by the deck at the threshold.
function rim(r){
  const low=Math.asin(rimY/r);
  return Array.from({length:65},(_,i)=>{
    const t=i/64*(Math.PI+2*low)-low;
    return [r*Math.cos(t),rimY+r*Math.sin(t)];
  });
}

function relief(g,m,pts,z,d){
  const shape=new T.Shape(pts.map(([u,v])=>new T.Vector2(u,v)));
  return put(g,new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}),m,0,0,z);
}

function portal(g,m,half){
  relief(g,m.charcoal,[[half,0],...rim(radius+.016),[-half,0],[-half,head],[half,head]],-.065,.184);
  for(const [a,b,z,d,mat] of [[radius,1.246,-.175,.327,m.brass],
    [1.241,1.597,-.112,.172,m.bronze],[1.581,1.638,-.150,.215,m.brass],
    [1.635,outside,-.117,.167,m.metal]]){
    relief(g,mat,[...rim(a),...rim(b).reverse()],z,d);
  }
  for(let j=-23;j<=23;j++){
    const t=j*Math.PI/34;
    const panel=group('Fluted portal segment');
    g.add(panel);
    panel.position.set(Math.sin(t)*1.417,rimY+Math.cos(t)*1.417,-.110);
    panel.rotation.z=-t;
    box(panel,m.charcoal,0,0,0,.091,.287,.018);
    box(panel,m.bronze,0,0,-.011,.062,.270,.017);
    box(panel,m.brass,-.036,0,-.022,.017,.286,.018);
    if(j%5!==0)continue;
    box(panel,m.brass,0,0,-.020,.070,.260,.022);
    for(const y of [-.045,.044]){
      const medallion=put(panel,new T.TorusGeometry(.047,.0036,4,16),m.rust,0,y,-.035);
      medallion.scale.set(.56,1.14,1);
      medallion.rotation.z=.22;
    }
  }
  const sign=group('Temple nameplate');
  sign.rotation.y=Math.PI;
  g.add(sign);
  box(sign,m.bronze,0,2.967,.109,2.07,.262,.058);
  box(sign,m.charcoal,0,2.967,.145,2,.206,.020);
  letters(sign,'BAJORAN TEMPLE',m.trim,1.88,2.967,.139,.159);
}

function beam(g,m,[x,z],[u,v],y,h,d){
  const o=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z)+.014,h,d);
  o.rotation.y=Math.atan2(z-v,u-x);
}

function shell(g,m,outline,wall,point){
  slab(g,m.deck,outline,-.08,.16);
  slab(g,m.charcoal,outline,3.158,.124);
  // The first edge adjoins the existing public floor and stays open.
  for(let i=1;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    wall(...point(...a),...point(...b),.085);
    beam(g,m.rust,a,b,head/2,head,.142);
    beam(g,m.charcoal,a,b,1.62,2.60,.156);
    beam(g,m.bronze,a,b,.242,.092,.160);
    beam(g,m.bronze,a,b,2.961,.096,.160);
  }
  const [streetA,streetB,faceB]=outline;
  const faceA=outline.at(-1);
  for(const [a,b] of [[streetA,faceA],[streetB,faceB]]){
    const t=.51;
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    const arch=group('Canted entrance reveal');
    arch.position.set(x,0,z);
    arch.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
    g.add(arch);
    box(arch,m.bronze,0,1.59,0,.087,3.18,.163);
    box(arch,m.charcoal,0,2.631,0,.222,.120,.168);
    box(arch,m.trim,0,2.303,0,.047,.483,.165);
  }
}

function backdrop(g,m,wall,point){
  // The gray curved relief is visible through the original doorway. The
  // shallow recess and the position of the side shrine are fitted.
  const gray=group('Recessed sanctuary screen');
  gray.position.set(-.60,0,1.128);
  g.add(gray);
  const panel=[[-.77,.22],[.69,.22],[.769,.37],[.769,2.604],
    [.621,2.726],[-.588,2.726],[-.77,2.507]];
  relief(gray,m.charcoal,panel,0,.052);
  relief(gray,m.metal,panel.map(([x,y])=>[x*.94,1.47+(y-1.47)*.944]),-.031,.031);
  for(const [x,w] of [[-.56,.17],[.176,1.17]]){
    box(gray,m.charcoal,x,1.50,-.046,w,1.93,.037);
  }
  const curved=r=>Array.from({length:27},(_,i)=>{
    const t=-2.55+i*4.25/26;
    return [-.085+r*Math.cos(t),1.51+r*Math.sin(t)];
  });
  relief(gray,m.metal,[...curved(.579),...curved(.799).reverse()],-.069,.034);
  relief(gray,m.wall,[...curved(.745),...curved(.768).reverse()],-.079,.016);
  for(const [r,d,material] of [[.19,.023,m.metal],[.139,.026,m.charcoal],[.085,.016,m.metal]]){
    put(gray,new T.CylinderGeometry(r,r,d,28),material,.267,1.140,-.089).rotateX(Math.PI/2);
  }
  box(g,m.bronze,.248,1.54,1.113,.096,3.08,.189);
  box(g,m.charcoal,.248,1.56,1.013,.052,2.96,.019);
  wall(...point(-1.37,1.107),...point(.30,1.107),.087);

  const shrine=group('Side shrine recess');
  shrine.position.set(1.055,0,.995);
  g.add(shrine);
  for(const [top,low,y,d,mat] of [[.286,.307,.056,.112,m.bronze],[.221,.257,.291,.37,m.rust],
    [.296,.240,.494,.114,m.bronze],[.308,.310,.563,.030,m.brass]]){
    const base=put(shrine,new T.CylinderGeometry(top,low,d,12),mat,0,y,0);
    base.scale.z=.76;
  }
  for(const s of [-1,0,1]){
    put(shrine,new T.CylinderGeometry(.043,.052,.099,12),m.bronze,s*.138,.625,-.032);
    put(shrine,new T.CylinderGeometry(.023,.037,.054,12),m.trim,s*.138,.698,-.032);
  }
  wall(...point(1.055,.995),...point(1.055,.995),.314);
}

export function templeRoom(m,wall){
  const g=group('Bajoran temple');
  const [a,b]=templeFace,[x,z]=midpoint(a,b);
  const half=Math.hypot(b[0]-a[0],b[1]-a[1])/2;
  const angle=Math.atan2(a[1]-b[1],b[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle);
  const point=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
  const outline=temple.map(([u,v])=>[(u-x)*c-(v-z)*s,(u-x)*s+(v-z)*c]);
  shell(g,m,outline,wall,point);
  portal(g,m,half);
  // At standing height the arc is tighter than its opening at the floor.
  const clear=Math.sqrt(radius*radius-(standing-rimY)**2);
  for(const side of [-1,1]){
    wall(...point(side*clear,0),...point(side*half,0),.075);
    wall(...point(side*clear,-.128),...point(side*clear,.134),.053);
  }
  slab(g,m.bronze,[[-.576,-.229],[.576,-.229],[.576,-.180],[-.576,-.180]],.002,.004);
  backdrop(g,m,wall,point);
  const fitted=batch(g);
  fitted.position.set(x,0,z);
  fitted.rotation.y=angle;
  return fitted;
}
