import {batch,box,group} from './parts.js';
import {letters} from './fronts.js';
import {face} from './promenade-parts.js';
import {portalHalf} from './rescue-plan.js';

const roof=3.04;

// Local +X runs from the public corridor to the launch wells. The two
// shallow decks use a straight approach. The deeper rings turn across it.
function kit(m,bank){
  const g=group(bank.name+' access'),edges=[];
  const tint=bank.kind==='habitat'?m.amber:m.teal;
  const block=(mat,x1,x2,y1,y2,z1,z2)=>box(g,mat,
    (x1+x2)/2,(y1+y2)/2,(z1+z2)/2,x2-x1,y2-y1,z2-z1);
  function flat(x1,x2,z1,z2,y=0,lid=true){
    block(m.deck,x1,x2,y-.14,y,z1,z2);
    if(lid)block(m.charcoal,x1,x2,y+roof,y+roof+.12,z1,z2);
  }
  function wall(x,z,u,v,y=0,top=roof,r=.119){
    if(Math.abs(u-x)+Math.abs(v-z)<.001)return;
    edges.push([x,z,u,v,r]);
    block(m.wall,Math.min(x,u)-.061,Math.max(x,u)+.061,y-.14,top+.045,Math.min(z,v)-.061,Math.max(z,v)+.061);
  }
  function sign(x,y,z,label,w){
    const plate=group('Direction plate');
    plate.position.set(x,y,z);plate.rotation.y=-Math.PI/2;
    box(plate,m.charcoal,0,0,0,w+.26,.371,.087);
    letters(plate,label,tint,w,0,.158,.053);
    g.add(plate);
  }
  function portal(x,y,z,d,label){
    block(m.bronze,x-.09,x+.065,y+2.38,y+2.53,z-d,z+d);
    for(const s of [-1,1]){
      const t=z+s*d;
      block(m.bronze,x-.08,x+.069,y,y+2.53,t-.086,t+.086);
      block(tint,x-.087,x-.081,y+1.31,y+2.18,t-.04,t+.04);
    }
    sign(x-.081,y+2.734,z,label,1.79);
  }
  function hall(a,b,y){
    flat(a,b,-portalHalf,portalHalf,y);
    for(const s of [-1,1]){
      const z=s*portalHalf;
      wall(a,z,b,z,y,y+roof);
      for(const h of [.27,2.3])box(g,m.bronze,(a+b)/2,y+h,z*.93,b-a,.12,.076);
    }
    const n=Math.max(1,Math.round((b-a)/3.38));
    for(let i=0;i<n;i++){
      const x=a+(b-a)*(i+.5)/n;
      box(g,m.metal,x,y+2.93,0,.135,.208,2*portalHalf);
      box(g,m.luminous,x,y+2.81,0,.185,.058,1.12);
      for(const s of [-1,1])box(g,m.charcoal,x,y+1.43,s*(portalHalf-.09),.13,2.86,.13);
    }
  }
  return {g,edges,block,flat,wall,sign,portal,hall,tint};
}

function flight(k,m,{x,z,y,run,dy,n,width,angle}){
  // Each end tread is a half depth, so the landing is flush and the
  // walking pitch line remains within half a riser of every tread.
  const g=group('Stair flight');
  g.position.set(x,y,z);g.rotation.y=angle;k.g.add(g);
  const pitch=run/n,h=dy/n,length=Math.hypot(run,dy),slope=Math.atan2(dy,run);
  for(let i=0;i<=n;i++){
    const a=Math.max(0,(i-.5)*pitch),b=Math.min(run,(i+.5)*pitch);
    const thick=Math.abs(h)+.104;
    box(g,m.deck,(a+b)/2,i*h-thick/2,0,b-a,thick,width+.009);
    const nose=h>0?a+.026:b-.026;
    box(g,i%5===0?k.tint:m.bronze,nose,i*h+.003,0,.041,.006,width-.14);
  }
  for(const s of [-1,1]){
    const edge=s*(width/2-.151);
    const stringer=box(g,m.metal,run/2,dy/2-.202,edge,length,.225,.129);
    stringer.rotation.z=slope;
    for(const height of [.48,1.005]){
      box(g,height>.8?m.bronze:m.metal,run/2,dy/2+height,edge,length,.064,.07).rotation.z=slope;
    }
    const count=Math.ceil(run/1.36);
    for(let i=0;i<=count;i++){
      const f=i/count;
      box(g,m.charcoal,f*run,f*dy+.389,edge,.055,1.18,.067);
    }
  }
}

// Place a directional repeater opposite the door and at every stair
// return. The destination is visible before stepping into the dogleg.
function repeater(k,m,x,y,z,angle,s,title,w){
  const g=group('Evacuation repeater');
  g.position.set(x,y,z);g.rotation.y=angle;k.g.add(g);
  const lo=-w/2,hi=w/2;
  const panel=(a,b)=>[[lo+a,-b+.084],[lo+a+.107,-b],[hi-a-.107,-b],[hi-a,-b+.084],
    [hi-a,b-.084],[hi-a-.107,b],[lo+a+.107,b],[lo+a,b-.084]];
  face(g,m.metal,panel(0,.384),0,.042);
  face(g,m.charcoal,panel(.046,.34),.042,.025);
  const offset=s*(w/2-.366);
  const arrow=[[-.273,-.074],[-.024,-.074],[-.024,-.224],[.25,0],[-.024,.224],[-.024,.074],[-.273,.074]];
  face(g,k.tint,arrow.map(([u,v])=>[offset+s*u,v]),.072,.013);
  const label=group('Branch label');
  label.position.x=-s*.289;g.add(label);
  letters(label,title,m.luminous,w-.884,.066,.132,.074);
  box(label,k.tint,0,-.145,.08,w-.951,.029,.012);
  for(const u of [lo+.117,hi-.117])for(const v of [-.221,.221]){
    box(g,m.bronze,u,v,.073,.047,.047,.014);
  }
}

function returnRibs(k,m,b,h){
  const {entry,run,flights,landing,pitch}=b.stairs;
  const end=run/2+landing;
  repeater(k,m,entry-.069,1.56,0,-Math.PI/2,-1,'BOARDING',2.04);
  for(const sign of [-1,1]){
    const side=sign*(end-.071);
    const stations=sign===1?flights/2:flights/2-1;
    for(let i=0;i<stations;i++){
      const n=2*i+(sign===1?1:2);
      const center=entry+n*pitch;
      repeater(k,m,center,n*h+1.56,side,sign===1?Math.PI:0,-sign,'BOARDING',pitch*1.50);
    }
    for(let i=0;i<=flights;i++){
      const x=entry+i*pitch;
      box(k.g,m.metal,x,(roof+flights*h)/2,side,.118,roof-flights*h,.088);
      for(let j=1;j<flights;j++)box(k.g,m.bronze,x,j*h+.136,side,.185,.305,.13);
    }
  }
  for(const z of [1.13,-1.13]){
    box(k.g,m.bronze,entry-.112,1.51,z,.119,3.019,.113);
    box(k.g,k.tint,entry-.175,1.545,z,.011,.935,.056);
  }
}

// Each pair of flights shares a landing. The divider below the higher
// stringer closes off the undercroft without hiding the next flight.
function returns(k,m,b){
  const {entry,pitch,flights,treads,landing,run}=b.stairs;
  const {foyer,gallery,width}=b;
  const a=run/2,e=a+landing,h=(b.boardY-b.entryY)/flights;
  returnRibs(k,m,b,h);
  if(foyer>0)k.hall(-.12,foyer,0);
  k.flat(foyer||-.12,entry,-e,portalHalf);
  k.wall(foyer,-e,foyer,-portalHalf);
  k.wall(foyer,portalHalf,entry,portalHalf);
  k.wall(foyer,-e,entry,-e);
  k.wall(entry,-a,entry,e,h*flights);
  k.block(m.charcoal,entry,gallery,roof,roof+.12,-e,e);
  for(const s of [-1,1])k.wall(entry,s*e,gallery,s*e,h*flights);
  for(let i=0;i<flights;i++){
    const s=i%2?-1:1,x=entry+i*pitch,y=i*h;
    flight(k,m,{x:x+pitch/2,y,z:-s*a,run,dy:h,n:treads,width:pitch,angle:-s*Math.PI/2});
    if(i<flights-1){
      const divider=x+pitch;
      k.flat(x,x+pitch*2,s>0?a:-e,s>0?e:-a,y+h,false);
      k.edges.push([divider,-s*e,divider,s*a,.14]);
      const plate=group('Landing web');
      plate.position.x=divider+.052;plate.rotation.y=-Math.PI/2;k.g.add(plate);
      face(plate,m.wall,[[-s*e,y],[-s*a,y],[s*a,y+h],[s*a,h*flights],[-s*e,h*flights]],0,.104);
      box(k.g,m.bronze,divider,y+.45,-s*(a+landing/2),.09,1.09,landing);
    }
    if(i===0)k.flat(x,x+pitch,-e,-a,y,false);
    if(i===flights-1)k.flat(x,x+pitch,-e,-a,y+h,false);
    const mid=x+pitch/2;
    box(k.g,m.metal,mid,roof-.09,0,.14,.18,run+.13);
    for(const s of [-1,1])box(k.g,m.luminous,mid,roof-.19,s*.274*run,.255,.067,1.27);
    for(const z of [-e+.091,e-.091]){
      const base=y+(z*s>0?h:0);
      box(k.g,m.metal,mid,base+.325,z,pitch-.04,.205,.102);
      box(k.g,m.bronze,mid,base+2.255,z,pitch-.11,.094,.125);
    }
  }
  k.wall(gallery,-width,gallery,-e,h*flights,roof);
  k.wall(gallery,-a,gallery,width,h*flights,roof);
}

function straight(k,m,b){
  const {rise,gallery}=b;
  const high=b.boardY-b.entryY;
  if(rise){
    const {start,treads,run}=rise,end=start+run;
    k.hall(-.12,start,0);
    flight(k,m,{x:start,y:0,z:0,run,dy:high,n:treads,width:portalHalf*2,angle:0});
    for(const s of [-1,1]){
      k.wall(start,s*portalHalf,end,s*portalHalf,0,high+roof);
    }
    box(k.g,m.charcoal,start+run/2,roof+.072+high/2,0,Math.hypot(run,high)+.12,.18,portalHalf*2)
      .rotation.z=Math.atan2(high,run);
    k.hall(end,gallery,high);
  }else k.hall(-.12,gallery,0);
  for(const s of [-1,1])k.wall(gallery,s*portalHalf,gallery,s*b.width,high,high+roof);
}

export function buildEscapeApproach(m,bank){
  const k=kit(m,bank),{gallery,gate,entryY,boardY}=bank;
  const y=boardY-entryY;
  k.portal(-.04,0,0,portalHalf,'LIFEBOATS '+bank.id);
  if(bank.stairs)returns(k,m,bank);
  else straight(k,m,bank);
  const z=(gate[0]+gate[1])/2,d=bank.stairs?(gate[1]-gate[0])/2:portalHalf;
  k.block(m.wall,gallery-.068,gallery+.068,y+2.43,Math.max(roof,y+roof),z-d,z+d);
  k.portal(gallery-.06,y,z,d,'BOARDING');
  return {mesh:batch(k.g),edges:k.edges};
}
