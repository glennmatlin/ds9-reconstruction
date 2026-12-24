import {batch,box,group,slab} from './parts.js';

const ceiling=3.14;

function rail(g,m,a,b,y,h,t){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const bar=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,t);
  bar.rotation.y=-Math.atan2(dz,dx);
}

function divider(g,m,walls,a,b){
  rail(g,m.wall,a,b,ceiling/2,ceiling,.136);
  rail(g,m.charcoal,a,b,.129,.258,.180);
  rail(g,m.bronze,a,b,2.35,.088,.155);
  rail(g,m.metal,a,b,2.96,.29,.192);
  walls.push([...a,...b,.091]);
}

function portal(g,m,a,b){
  rail(g,m.wall,a,b,2.84,.60,.136);
  rail(g,m.bronze,a,b,2.548,.083,.182);
  const frame=group('Beveled partition opening');
  const width=Math.hypot(b[0]-a[0],b[1]-a[1]);
  frame.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  frame.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  g.add(frame);
  for(const side of [-1,1]){
    box(frame,m.bronze,side*width/2,1.161,0,.102,2.322,.181);
    box(frame,m.bronze,side*(width/2-.069),2.429,0,.113,.286,.181).rotation.z=side*.49;
  }
}

function partition(g,m,walls,axis,fixed,begin,end,opening){
  const p=v=>axis==='x'?[v,fixed]:[fixed,v];
  if(opening){
    const [a,b]=opening;
    divider(g,m,walls,p(begin),p(a));
    portal(g,m,p(a),p(b));
    divider(g,m,walls,p(b),p(end));
  }else divider(g,m,walls,p(begin),p(end));
}

function chamfer(x,z,width,depth,c){
  const l=x-width/2,r=x+width/2,a=z-depth/2,b=z+depth/2;
  return [[l+c,a],[r-c,a],[r,a+c],[r,b-c],[r-c,b],[l+c,b],[l,b-c],[l,a+c]];
}

function footprint(walls,x,z,width,depth){
  const a=x-width/2,b=x+width/2,c=z-depth/2,d=z+depth/2;
  walls.push([a,c,b,c,.018],[b,c,b,d,.018],[b,d,a,d,.018],[a,d,a,c,.018]);
}

function living(g,m,walls,large){
  const x=large?-4.49:-2.13,z=2.24,l=large?2.06:1.64;
  footprint(walls,x,z,.97,l);
  slab(g,m.charcoal,chamfer(x,z,.86,l,.10),.184,.368);
  slab(g,m.rust,chamfer(x+.04,z,.74,l-.084,.10),.434,.145);
  box(g,m.rust,x-.312,.671,z,.19,.38,l-.07);
  box(g,m.bronze,x-.430,.522,z,.07,.57,l-.12);
  for(const side of [-1,1])box(g,m.bronze,x+.041,.542,z+side*(l/2-.092),.73,.24,.144);

  const tx=large?-2.78:-1.04,tw=large?.98:.57,td=large?.83:.65;
  footprint(walls,tx,z,tw,td);
  box(g,m.charcoal,tx,.20,z,tw*.66,.40,td*.66);
  slab(g,m.bronze,chamfer(tx,z,tw,td,.12),.442,.091);
  box(g,m.glassDark,tx,.501,z,.23,.027,.33);
  box(g,m.amber,tx,.516,z-.080,.12,.005,.025);

  const rx=large?4.96:2.18,rz=1.85;
  footprint(walls,rx,rz,.94,1.46);
  box(g,m.bronze,rx+.083,1.315,rz,.74,2.63,1.46);
  box(g,m.charcoal,rx-.305,1.49,rz,.113,.89,1.264);
  box(g,m.glassDark,rx-.367,1.53,rz,.029,.68,1.058);
  box(g,m.trim,rx-.336,1.091,rz,.256,.07,1.157);
  box(g,m.amber,rx-.363,1.834,rz,.041,.024,.888);
  box(g,m.rust,rx-.309,2.059,rz,.087,.154,.76);
  for(const dz of [-.239,0,.239])box(g,m.trim,rx-.358,2.058,rz+dz,.015,.035,.09);

  box(g,m.tile,0,.004,2.13,large?2.19:1.40,.008,2.62);
  for(const d of [-1.245,1.245])box(g,m.rust,0,.007,2.13+d,large?2.19:1.40,.006,.045);
}

function berth(g,m,walls,x,w){
  const z=5.93;
  footprint(walls,x,z,w,2.32);
  slab(g,m.charcoal,chamfer(x,z,w,2.24,.13),.183,.366);
  box(g,m.bronze,x,.366,z,w-.025,.084,2.13);
  box(g,m.trim,x,.491,z,w-.10,.173,2.105);
  slab(g,m.tile,chamfer(x,z-.305,w-.12,1.46,.088),.604,.065);
  box(g,m.trim,x,.628,z+.735,w*.70,.105,.368);
  box(g,m.rust,x,.45,z+1.085,w,.90,.14);
  box(g,m.amber,x,.853,z+.999,w*.53,.025,.025);
  footprint(walls,x,4.51,w*.78,.58);
  box(g,m.bronze,x,1.26,4.47,w*.78,2.52,.51);
  box(g,m.charcoal,x,1.37,4.737,w*.70,1.97,.035);
  for(const side of [-1,1]){
    box(g,m.wall,x+side*w*.175,1.36,4.766,w*.31,1.91,.024);
    box(g,m.metal,x+side*w*.063,1.31,4.785,.032,.30,.015);
  }
}

function washroom(g,m,walls,outer,inner){
  const x=outer+.82,vanityZ=8.10;
  footprint(walls,x,vanityZ,1.11,.70);
  box(g,m.bronze,x,.441,vanityZ,1.05,.882,.66);
  box(g,m.trim,x,.920,vanityZ,1.11,.076,.70);
  box(g,m.charcoal,x,.962,vanityZ,.52,.013,.32);
  box(g,m.metal,x,.998,vanityZ-.23,.054,.097,.055);
  box(g,m.bronze,x,1.66,vanityZ-.318,.879,.63,.07);
  box(g,m.glassDark,x,1.66,vanityZ-.275,.756,.52,.02);
  box(g,m.amber,x,1.976,vanityZ-.287,.71,.027,.051);

  const sx=outer+.77,sz=9.34;
  footprint(walls,sx,sz,1.30,1.22);
  slab(g,m.charcoal,chamfer(sx,sz,1.30,1.22,.17),.075,.15);
  box(g,m.wall,sx,1.54,sz+.539,1.29,2.79,.127);
  box(g,m.glassDark,sx-.58,1.527,sz,.065,2.75,1.11);
  box(g,m.bronze,sx+.53,1.54,sz+.500,.176,2.78,.19);
  box(g,m.metal,sx,2.605,sz+.36,.552,.162,.31);
  box(g,m.amber,sx,2.53,sz+.221,.40,.025,.04);
  box(g,m.tile,sx,.163,sz,1.02,.026,.95);

  const tx=inner-.71,tz=9.61;
  footprint(walls,tx,tz,.71,.68);
  box(g,m.charcoal,tx,.239,tz+.088,.41,.478,.42);
  slab(g,m.trim,chamfer(tx,tz,.67,.64,.16),.456,.135);
  box(g,m.rust,tx,.533,tz-.043,.39,.019,.30);
  box(g,m.bronze,tx,.638,tz+.251,.55,.420,.178);
}

function bureau(g,m,walls){
  footprint(walls,4.22,9.61,1.57,.83);
  box(g,m.charcoal,4.60,.41,9.61,.59,.82,.71);
  slab(g,m.bronze,chamfer(4.22,9.61,1.57,.80,.15),.848,.108);
  box(g,m.glassDark,4.25,1.13,9.89,.89,.46,.104);
  box(g,m.amber,4.25,1.324,9.825,.67,.018,.026);
}

function roomPlan(g,m,walls,large){
  const left=large?-5.56:-2.74,right=large?5.56:2.74;
  const inner=large?-1.23:.67,back=7.52;
  partition(g,m,walls,'x',4.04,left,inner);
  partition(g,m,walls,'z',inner,4.04,back,[4.67,6.15]);
  partition(g,m,walls,'x',back,left,inner,large?[-3.34,-2.06]:[-1.22,.06]);
  partition(g,m,walls,'z',inner,back,10.01,[8.04,9.49]);
  partition(g,m,walls,'x',10.01,left,inner);
  berth(g,m,walls,large?-4.28:-1.83,large?1.60:1.29);
  washroom(g,m,walls,left,inner);
  if(large){
    partition(g,m,walls,'x',4.04,1.23,right);
    partition(g,m,walls,'z',1.23,4.04,8.05,[4.67,6.15]);
    partition(g,m,walls,'x',8.05,1.23,right);
    berth(g,m,walls,4.28,1.60);
    bureau(g,m,walls);
  }
}

// Manual pp. 106-107 establish the sequence of living room, bedrooms and wash facilities.
export function flatPath(large){
  return large
    ? [[0,0],[0,2.78],[0,5.42],[2.70,5.42],[0,5.42],[-2.70,5.42],[-2.70,8.71],[0,8.71],[0,10.69]]
    : [[0,0],[0,2.78],[1.57,3.53],[1.57,5.42],[-.58,5.42],[-.58,8.71],[1.57,8.71],[1.57,10.67],[0,10.69]];
}

export function fitFlat(m,large){
  const g=group(large?'Four-bay quarters fit':'Two-bay quarters fit'),walls=[];
  const half=large?5.54:2.63;
  for(const z of [.79,3.65,10.36]){
    box(g,m.metal,0,3.005,z,2*half,.255,.241);
    box(g,m.bronze,0,2.863,z,2*half,.049,.247);
    for(const s of [-1,1]){
      box(g,m.bronze,s*(half-.287),2.742,z,.831,.178,.244).rotation.z=s*.74;
      box(g,m.trim,s*.710,2.834,z,.94,.032,.167);
    }
  }
  for(const side of [-1,1]){
    box(g,m.charcoal,side*(half-.029),2.93,2.264,.075,.37,2.88);
    for(const y of [2.33,2.52])box(g,m.metal,side*half,y,2.18,.077,.058,3.58);
    box(g,m.bronze,side*(half-.096),2.78,5.86,.202,.32,3.487);
    for(let j=0;j<6;j++)box(g,m.metal,side*(half-.07),1.711,5.25+j*.27,.094,1.62,.116);
  }
  living(g,m,walls,large);
  roomPlan(g,m,walls,large);
  const path=flatPath(large);
  return {mesh:batch(g),walls,path};
}
