import {batch,group,box,slab} from './parts.js';
import {letters} from './fronts.js';
import {landingA,galleryHeight} from './transport.js';
import {balconyZ,barSide} from './spiral-plan.js';
import {holosuite} from './holosuite.js';
import {barHeight,opening,halfGap,join,foot,rampX,center,suiteFace} from './arcade-plan.js';

const a=[-10.65,-6.19],x1=a[0],x2=landingA[0];
const right=5.12;
const fore=opening-halfGap,aft=opening+halfGap;
function stretch(root,name,p,q){
  const g=group(name);
  g.position.set((p[0]+q[0])*.5,0,(p[1]+q[1])*.5);
  g.rotation.y=Math.atan2(p[1]-q[1],q[0]-p[0]);
  root.add(g);
  return [g,Math.hypot(q[0]-p[0],q[1]-p[1])];
}
function panel(root,m,wall,p,q){
  const [g,w]=stretch(root,'Arcade lining',p,q);
  wall(...p,...q,.145);
  box(g,m.wall,0,5.25,0,w+.05,3.72,.17);
  box(g,m.bronze,0,3.64,0,w,.48,.218);
  box(g,m.charcoal,0,6.73,0,w,.66,.212);
  for(const y of [3.91,6.33,6.75])box(g,m.brass,0,y,0,w,.037,.252);
  const n=Math.max(1,Math.round(w/1.47)),step=w/n;
  for(let j=0;j<n;j++){
    const x=(j+.5)*step-w/2;
    box(g,m.bronze,x,5.135,0,step-.06,2.28,.191);
    box(g,m.metal,x,5.135,0,step-.18,2.08,.206);
    box(g,m.wall,x,5.135,0,step-.27,1.94,.215);
    for(const s of [-1,1]){
      box(g,m.charcoal,x+s*(step/2-.095),5.125,0,.057,2.29,.234);
      box(g,m.bronze,x+s*.196,5.125,0,.045,1.817,.231).rotation.z=s*.187;
    }
    box(g,j%3?m.amber:m.teal,x,6.55,0,step*.73,.066,.248);
  }
}
function portal(root,m,wall,p,q,h,half,label,reverse){
  const [g,w]=stretch(root,label+' portal',p,q);
  g.position.y=h;
  const width=w/2-half,top=7.15-h;
  const local=u=>[g.position.x+u*Math.cos(g.rotation.y),g.position.z-u*Math.sin(g.rotation.y)];
  for(const s of [-1,1]){
    wall(...local(s*half),...local(s*w*.5),.125);
    if(width>.02)box(g,m.wall,s*(half+width/2),top/2,0,width+.04,top,.184);
    box(g,m.bronze,s*(half+.04),1.302,0,.197,2.635,.315);
    box(g,m.brass,s*half,1.302,0,.033,2.61,.338);
    for(const sign of [-1,1])box(g,m.amber,s*half,1.24,sign*.179,.031,2.29,.025);
  }
  box(g,m.rust,0,(top+2.55)/2,0,w+.04,top-2.55,.196);
  for(const sign of [-1,1]){
    const plate=group('Threshold lettering');
    g.add(plate);
    plate.rotation.y=sign<0?Math.PI:0;
    box(plate,m.charcoal,0,2.865,.122,w-.12,.459,.087);
    box(plate,m.brass,0,2.655,.173,w-.18,.021,.016);
    letters(plate,sign>0?label:reverse,m.trim,w-.3,2.899,.176,.171);
  }
}
function runner(g,m){
  const length=Math.hypot(join-foot,barHeight-galleryHeight);
  const piece=group('Ramp to Quark’s');
  piece.position.set(rampX,(galleryHeight+barHeight)*.5,(join+foot)*.5);
  piece.rotation.x=Math.atan2(barHeight-galleryHeight,foot-join);
  g.add(piece);
  box(piece,m.deck,0,-.104,0,x2-x1,.208,length);
  box(piece,m.tile,0,.003,0,1.68,.006,length);
  for(const s of [-1,1]){
    for(const y of [.22,.91]){
      box(piece,m.bronze,s*1.167,y,0,.13,.143,length);
      box(piece,y>.5?m.brass:m.amber,s*1.094,y,0,.028,.037,length);
    }
    box(piece,m.cream,s*.875,.004,0,.054,.009,length);
  }
  for(let i=1;i<=8;i++)box(piece,m.ink,0,.008,(i/9-.5)*length,1.66,.009,.019);
}
function door(root,m){
  const side=group('Holosuite inner leaves');
  side.position.set(center[0],barHeight,suiteFace+.108);
  root.add(side);
  const pair=[-1,1].map(s=>{
    const g=group('Holosuite shutter');
    box(g,m.charcoal,0,1.34,0,.807,2.68,.076);
    for(const j of [-1,1]){
      box(g,m.bronze,0,1.30,j*.04,.76,2.59,.027);
      box(g,m.metal,0,1.29,j*.06,.696,2.51,.027);
      box(g,m.brass,-s*.314,1.30,j*.08,.041,2.58,.023);
      for(let k=0;k<5;k++)box(g,m.charcoal,0,1.30+k*.112,j*.08,.698,.048,.016).rotation.z=-s*.376;
    }
    const leaf=batch(g);
    side.add(leaf);leaf.position.x=s*.4;
    return leaf;
  });
  const {x,z}=side.position;
  return {level:2,gap:{x1:x-.82,z1:z,x2:x+.82,z2:z,r:.094},
    near:([u,v])=>Math.abs(u-x)<1.44&&Math.abs(v-z)<2.22,
    move(t){pair.forEach((p,i)=>{p.position.x=(i?1:-1)*(.4+t*.84);});}};
}

export function arcade(root,m,wall){
  const g=group('Quark’s upper entrance and holosuite arcade');
  slab(g,m.deck,[a,landingA,[x2,foot],[x1,foot]],galleryHeight-.101,.202);
  runner(g,m);
  const edge=[[x1,foot],[x1,-12.8],[-9.61,suiteFace],[center[0]-1.21,suiteFace],
    [center[0]+1.21,suiteFace],[right-.92,suiteFace],[right,-12.94],[right,join],
    [aft,join],[fore,join],[x2,join],[x2,foot]];
  slab(g,m.deck,edge.slice(1,-1).concat([[x1,join]]),barHeight-.10,.20);
  slab(g,m.charcoal,[[x1,-10.99],[x1,-12.8],[-9.61,suiteFace],[right,suiteFace],[right,-10.99]],7.275,.25);
  for(let i=1;i<edge.length;i++){
    if(i===4||i===9)continue;
    if(i===3){
      const u=[-7.42,suiteFace],v=[-4.58,suiteFace];
      panel(g,m,wall,edge[i-1],u);
      portal(g,m,wall,u,v,barHeight,1.10,'LEVEL 6','ARCADE');
      panel(g,m,wall,v,edge[i]);
      continue;
    }
    panel(g,m,wall,edge[i-1],edge[i]);
  }
  for(const [p,q] of [[a,[x1,foot]],[landingA,[x2,foot]]]){
    wall(...p,...q,.146);
    const [side,w]=stretch(g,'Gallery return',p,q);
    box(side,m.bronze,0,5.238,0,w+.065,3.84,.237);
  }
  portal(g,m,wall,a,landingA,galleryHeight,.924,'HOLOSUITES','PROMENADE');
  portal(g,m,wall,[fore,join],[aft,join],barHeight,.889,'ARCADE',"QUARK'S");
  portal(g,m,wall,edge[3],edge[4],barHeight,.805,'HOLOSUITE 1','EXIT');
  for(const s of [-1,1]){
    box(g,m.glassDark,center[0]+s*1.093,barHeight+1.46,suiteFace+.154,.224,.593,.152);
    for(let i=0;i<4;i++)box(g,i<3?m.brass:m.teal,center[0]+s*1.093,barHeight+1.28+i*.111,suiteFace+.237,.143,.065,.022);
  }
  for(let i=0;i<11;i++)box(g,m.ink,-9.11+1.338*i,barHeight+.003,-12.26,.016,.006,2.96);
  for(const s of [-1,1])box(g,m.cream,-2.485,barHeight+.004,-12.26+s*.887,13.38,.007,.057);
  for(const [x,z,turn] of [[rampX,-7.32,0],[rampX,-9.43,0],[rampX,-11.67,0],...Array.from({length:6},(_,i)=>[-7.13+2.09*i,-12.26,1])]){
    const lamp=group('Gallery lantern');
    lamp.position.set(x,7.02,z);lamp.rotation.y=turn*Math.PI/2;g.add(lamp);
    box(lamp,m.bronze,0,0,0,1.41,.33,.81);
    box(lamp,m.ink,0,-.18,0,1.32,.056,.74);
    box(lamp,m.luminous,0,-.22,0,1.23,.032,.636);
    for(let j=-4;j<=4;j++)box(lamp,m.metal,j*.126,-.253,0,.036,.075,.71);
  }
  // Continuity at the cut in the old back wall, including the narrow strip
  // between the top of the bar stairs and the arcade floor.
  box(g,m.metal,opening,barHeight-.089,join+.044,2.07,.18,.111);
  const west=barSide(-1)+.22,east=barSide(1)-.22;
  wall(west,-10.35,fore,-10.35,.065);
  wall(aft,-10.35,east,-10.35,.065);
  for(const x of [fore,aft])wall(x,-10.35,x,join,.09);
  wall(west,balconyZ,east,balconyZ,.065);
  for(const x of [west,east])wall(x,-10.35,x,balconyZ,.08);
  const [cx,cz]=center;
  const room=holosuite(m,(x,z,u,v,r)=>wall(x+cx,z+cz,u+cx,v+cz,r));
  room.position.set(cx,barHeight,cz);
  root.add(batch(g),room);
  return door(root,m);
}
