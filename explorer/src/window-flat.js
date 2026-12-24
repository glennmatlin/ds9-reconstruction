import { batch, box, group, slab } from './parts.js';

const rear = 11.52, ceiling = 3.14;

function chamfer(x,z,w,d,c=.10) {
  const a=x-w/2,b=x+w/2,n=z-d/2,f=z+d/2;
  return [[a+c,n],[b-c,n],[b,n+c],[b,f-c],[b-c,f],[a+c,f],[a,f-c],[a,n+c]];
}

function rail(g,m,a,b,y,h,d) {
  const [x,z]=a,[u,v]=b;
  const part=box(g,m,(x+u)/2,y,(z+v)/2,Math.hypot(x-u,z-v),h,d);
  part.rotation.y=-Math.atan2(v-z,u-x);
}

function divide(g,m,walls,a,b) {
  rail(g,m.wall,a,b,ceiling/2,ceiling,.116);
  rail(g,m.charcoal,a,b,.112,.224,.168);
  rail(g,m.bronze,a,b,2.551,.049,.149);
  rail(g,m.metal,a,b,3.061,.158,.163);
  walls.push([...a,...b,.106]);
}

function portal(g,m,a,b) {
  rail(g,m.wall,a,b,2.889,.502,.116);
  rail(g,m.bronze,a,b,2.607,.104,.163);
  rail(g,m.amber,a,b,2.545,.022,.169);
  const frame=group('Faceted private room threshold');
  frame.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  frame.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  g.add(frame);
  const w=Math.hypot(a[0]-b[0],a[1]-b[1]);
  for (const s of [-1,1]) {
    box(frame,m.bronze,s*w/2,1.205,0,.111,2.410,.171);
    box(frame,m.bronze,s*(w/2-.065),2.442,0,.099,.289,.171).rotation.z=-s*.52;
    box(frame,m.metal,s*(w/2+.101),1.39,0,.042,.327,.189);
    box(frame,m.teal,s*(w/2+.101),1.45,-.101,.028,.086,.017);
  }
}

function gap(g,m,walls,x,lo,a,b,hi) {
  divide(g,m,walls,[x,lo],[x,a]);
  portal(g,m,[x,a],[x,b]);
  divide(g,m,walls,[x,b],[x,hi]);
}

function obstacle(walls,x,z,w,d,r=.022) {
  const a=x-w/2,b=x+w/2,n=z-d/2,f=z+d/2;
  walls.push([a,n,b,n,r],[b,n,b,f,r],[b,f,a,f,r],[a,f,a,n,r]);
}

function berth(g,m,walls,s,large) {
  const x=s*(large?4.81:1.966),z=7.39,w=large?1.40:1.23,d=2.24;
  obstacle(walls,x,z,w,d);
  slab(g,m.charcoal,chamfer(x,z,w,d,.139),.162,.324);
  slab(g,m.bronze,chamfer(x,z,w-.031,d-.055,.105),.340,.072);
  slab(g,m.trim,chamfer(x,z-.071,w-.109,d-.233,.102),.457,.174);
  slab(g,m.tile,chamfer(x,z-.317,w-.130,1.38,.074),.565,.058);
  box(g,m.rust,x,.481,z+.990,w-.071,.962,.158);
  box(g,m.amber,x,.875,z+.899,w*.62,.026,.024);
  const pillows=large?[-.268,.268]:[0];
  for (const u of pillows) slab(g,m.trim,chamfer(x+u,z+.648,large?.462:.646,.342,.103),.586,.097);
  for (const a of [-.607,.014,.661]) {
    box(g,m.metal,x-s*(w/2-.007),.217,z+a,.023,.080,.365);
    box(g,m.charcoal,x-s*(w/2+.008),.229,z+a,.010,.026,.151);
  }

  const deskX=s*(large?5.117:2.231), deskZ=9.777, deskW=large?.799:.72;
  obstacle(walls,deskX,deskZ,deskW,1.334);
  box(g,m.charcoal,deskX+s*.215,.391,deskZ,.305,.782,1.186);
  box(g,m.bronze,deskX+s*.141,.519,deskZ-.388,.396,.542,.357);
  slab(g,m.metal,chamfer(deskX,deskZ,deskW,1.334,.101),.843,.096);
  box(g,m.rust,deskX+s*.146,1.109,deskZ,.219,.447,.862);
  box(g,m.glassDark,deskX+s*.025,1.124,deskZ,.038,.383,.783);
  for (const p of [-.26,-.12,.03,.18]) {
    box(g,p===.03?m.amber:m.teal,deskX+s*.001,1.104,deskZ+p,.010,.025,.076);
  }
  box(g,m.luminous,deskX+s*.288,1.438,deskZ,.055,.025,.746);
}

function bath(g,m,walls,s,large) {
  const v=s*(large?5.112:2.245), z=2.331, w=large?.812:.745, d=large?.878:.667;
  obstacle(walls,v,z,w,d);
  slab(g,m.bronze,chamfer(v,z,w-.074,d-.048,.093),.442,.884);
  slab(g,m.trim,chamfer(v,z,w,d,.104),.913,.062);
  slab(g,m.charcoal,chamfer(v,z,w*.631,d*.639,.089),.950,.027);
  slab(g,m.metal,chamfer(v,z,w*.445,d*.419,.067),.966,.012);
  box(g,m.metal,v+s*.253,1.002,z,.070,.086,.057);
  box(g,m.bronze,v+s*.284,1.629,z,.080,.711,d-.128);
  box(g,m.glassDark,v+s*.238,1.648,z,.022,.570,d-.227);
  box(g,m.luminous,v+s*.235,1.946,z,.019,.035,d-.193);

  const x=s*(large?3.552:1.273), a=large?1.571:1.717;
  obstacle(walls,x,a,.562,.629);
  box(g,m.bronze,x,.315,a-.185,.524,.63,.252);
  slab(g,m.charcoal,chamfer(x,a+.037,.446,.511,.118),.203,.386);
  slab(g,m.trim,chamfer(x,a+.024,.562,.585,.132),.429,.091);
  slab(g,m.tile,chamfer(x,a+.079,.391,.384,.109),.476,.023);
  box(g,m.amber,x,.663,a-.244,.114,.031,.042);

  const screen=s*(large?4.496:1.568), outer=s*(large?5.557:2.647);
  const back=large?4.413:4.063, front=large?3.246:3.155;
  const mid=(screen+outer)/2;
  const shallow=chamfer(mid,(front+back)/2,Math.abs(outer-screen),back-front,.088);
  slab(g,m.metal,shallow,.011,.022);
  slab(g,m.tile,chamfer(mid,(front+back)/2,Math.abs(outer-screen)-.167,back-front-.165,.082),.020,.013);
  rail(g,m.bronze,[screen,front+.154],[screen,back],1.127,2.254,.103);
  rail(g,m.glassDark,[screen-s*.047,front+.196],[screen-s*.047,back-.098],1.297,1.796,.016);
  rail(g,m.amber,[screen-s*.058,front+.211],[screen-s*.058,back-.113],2.149,.033,.020);
  walls.push([screen,front+.154,screen,back,.077]);
  box(g,m.rust,mid,2.53,back-.213,.511,.67,.397);
  box(g,m.luminous,mid,2.177,back-.254,.347,.025,.23);
  box(g,m.amber,mid,.028,(front+back)/2,.104,.008,.204);
}

function galley(g,m,walls,large) {
  const x=large?2.315:2.194,z=large?1.363:1.59,w=large?.775:.812,d=1.498;
  obstacle(walls,x,z,w,d);
  slab(g,m.charcoal,chamfer(x,z,w,d,.095),.171,.342);
  slab(g,m.bronze,chamfer(x+.021,z,w-.041,d-.05,.092),.651,.649);
  slab(g,m.metal,chamfer(x,z,w,d,.089),1.010,.070);
  box(g,m.rust,x+.205,1.746,z,.324,1.408,d-.039);
  box(g,m.charcoal,x+.011,1.587,z,.082,.748,d-.196);
  box(g,m.glassDark,x-.038,1.582,z,.024,.594,d-.321);
  box(g,m.amber,x-.052,1.851,z,.013,.030,d-.433);
  box(g,m.trim,x+.026,1.281,z,.458,.049,d-.342);
  for (let i=-2;i<=2;i++) box(g,m.teal,x-.005,2.167,z+i*.133,.022,.034,.072);
}

function settee(g,m,walls,x,z,s,len,w) {
  obstacle(walls,x,z,w,len);
  slab(g,m.charcoal,chamfer(x,z,w,len,.143),.176,.352);
  slab(g,m.bronze,chamfer(x,z,w-.024,len-.041,.124),.367,.068);
  slab(g,m.rust,chamfer(x-s*.035,z,w-.119,len-.108,.112),.498,.164);
  box(g,m.rust,x+s*(w/2-.117),.676,z,.228,.391,len-.187);
  box(g,m.bronze,x+s*(w/2-.044),.694,z,.086,.312,len-.195);
  for (const d of [-1,1]) {
    box(g,m.bronze,x-s*.043,.553,z+d*(len/2-.080),w-.105,.217,.143);
  }
}

function table(g,m,walls,x,z,w,d,top) {
  obstacle(walls,x,z,w,d);
  slab(g,m.charcoal,chamfer(x,z,w*.619,d*.639,.098),top/2,top);
  slab(g,m.bronze,chamfer(x,z,w,d,.126),top,.093);
  slab(g,m.tile,chamfer(x,z,w*.836,d*.838,.102),top+.054,.026);
  box(g,m.trim,x+w*.184,top+.076,z-d*.109,.137,.038,.103);
  box(g,m.glassDark,x-w*.105,top+.113,z+.136,w*.22,.082,d*.292);
}

function commonRoom(g,m,walls,large) {
  if (large) {
    settee(g,m,walls,-2.24,8.57,-1,2.13,.942);
    table(g,m,walls,-1.032,8.58,1.057,.934,.436);
    settee(g,m,walls,2.051,7.79,1,.94,.91);
    table(g,m,walls,1.639,4.408,1.37,.884,.796);
  } else {
    settee(g,m,walls,2.038,7.147,1,2.09,.902);
    table(g,m,walls,2.107,8.703,.896,.821,.571);
  }
  const clearWidth=large?2.55:1.13;
  const center=large?0:.797;
  slab(g,m.tile,chamfer(center,7.66,clearWidth,3.24,.236),.004,.008);
  for (const d of [6.30,8.99]) box(g,m.rust,center,.010,d,clearWidth-.39,.004,.026);
  const w=large?5.556:2.336;
  for (const z of [1.055,4.074,9.954]) {
    box(g,m.rust,z<2?0:center,3.028,z,w,.211,.261);
    box(g,m.charcoal,z<2?0:center,2.907,z,w-.20,.061,.185);
    box(g,m.luminous,z<2?0:center,2.864,z,w*.679,.033,.080);
  }
}

export function windowViews(large) {
  const overview={name:'Living room',point:large?[.20,6.16]:[.77,4.62],
    target:large?[-1.03,8.58]:[2.04,7.16],pitch:large?-.395:-.375};
  const views=[overview];
  for (const s of large?[-1,1]:[-1]) {
    const bedroom=large?[s*3.42,6.82]:[-.68,6.76];
    const desk=large?[s*3.57,9.49]:[-.69,9.33];
    const wash=large?[s*4.08,2.89]:[-1.37,2.79];
    const bedName=large?(s<0?'Left bedroom':'Right bedroom'):'Bedroom';
    views.push(
      {name:bedName,point:bedroom,target:[s*(large?4.81:1.96),7.43],pitch:-.48},
      {name:large?bedName+' desk':'Work alcove',point:desk,target:[s*(large?5.09:2.24),9.76],pitch:-.31},
      {name:large?bedName+' washroom':'Washroom',point:wash,target:[s*(large?5.08:2.24),2.33],pitch:-.15},
    );
  }
  return views;
}

export function windowPath(large) {
  const views=windowViews(large),path=[[0,0],[0,2.89]];
  if (!large) {
    const [,bed,desk,wash]=views;
    return [...path,[0,2.79],wash.point,[0,2.79],[.77,4.62],[.77,5.24],[-.68,5.24],
      bed.point,desk.point,[-1.40,10.69],desk.point,[-.68,5.24],[.77,5.24],
      [.77,5.82],[.77,9.57],[1.40,10.69]];
  }
  const [overview,leftBed,leftWork,leftWash,rightBed,rightWork,rightWash]=views;
  path.push(leftWash.point,[0,2.89],rightWash.point,[0,2.89],[0,5.66]);
  for (const [s,bed,work] of [[-1,leftBed,leftWork],[1,rightBed,rightWork]]) {
    const gate=[s*3.42,5.66];
    path.push(gate,bed.point,work.point,[s*4.20,10.69],work.point,gate,[0,5.66]);
  }
  return [...path,overview.point,[0,9.57],[-1.40,10.69],[1.40,10.69],[0,10.69]];
}

export function windowFlat(m,large) {
  const g=group(large?'Four-bay quarters with window bedrooms':'Two-bay quarters with window bedroom');
  const walls=[],outer=large?5.559:2.649,bedFront=large?4.42:4.07;
  for (const s of large?[-1,1]:[-1]) {
    const bedX=large?s*2.8:0,bathX=large?s*2.8:-.697;
    divide(g,m,walls,[s*outer,bedFront],[bedX,bedFront]);
    divide(g,m,walls,[s*outer,1.276],[bathX,1.276]);
    gap(g,m,walls,bathX,1.276,large?2.11:2.055,large?3.66:3.45,bedFront);
    gap(g,m,walls,bedX,bedFront,large?4.981:4.478,large?6.396:5.963,rear);
    bath(g,m,walls,s,large);
    berth(g,m,walls,s,large);
  }
  galley(g,m,walls,large);
  commonRoom(g,m,walls,large);
  return {mesh:batch(g),walls,path:windowPath(large)};
}
