import {rad} from './parts.js';
import {airlock,secondAirlock,midpoint,inRoom} from './stage.js';
import {frame,galleryHeight} from './transport.js';
import {locate,relative} from './ring-layout.js';

// Angles increase toward the school. Project into the existing Stage 17
// frame so a trip around the core remains on one continuous deck.
export const mainRadius=104,insideEdge=100.8,outsideEdge=107.2;
export const west=12.5,east=340;
export const mallPoint=(bearing,radius=mainRadius)=>{
  const a=bearing*rad;
  return [-radius*Math.sin(a),radius*Math.cos(a)-frame.radius];
};
export function mallLocal([x,z]){
  return [(Math.atan2(-x,z+frame.radius)/rad+360)%360,Math.hypot(x,z+frame.radius)];
}
function tenant(bearing,width,depth,cut,id,name,sign,side=1){
  const radius=side>0?outsideEdge:insideEdge;
  const half=width/2,delta=Math.asin(half/radius);
  const [x,z]=mallPoint(bearing,Math.cos(delta)*radius);
  const portal={x,z,angle:-bearing*rad+(side<0?Math.PI:0)},neck=1.10;
  const room=locate(portal,0,neck);
  const outline=[[-half+cut,0],[half-cut,0],[half,cut],[half,depth-cut],[half-cut,depth],[-half+cut,depth],[-half,depth-cut],[-half,cut]];
  const pose={x:room[0],z:room[1],angle:portal.angle};
  const boundary=outline.map(([a,b])=>locate(pose,a,b));
  return {...pose,bearing,lo:bearing-delta/rad,hi:bearing+delta/rad,portal,neck,outline,boundary,depth,width,id,name,sign,side};
}
export const school=tenant(17.5,8,8.46,1.20,'school','Schoolroom','SCHOOL');
export const tailor=tenant(311,7.8,7.7,1.20,'tailor','Garak’s Clothiers',"GARAK'S CLOTHIERS");
// The directory gives numbers, neighbors and the side of the concourse.
// Bearings fit the set, three lift doors and window halls in this model.
export const shops=[
  [3,"gift","Station Gift Shop","GIFT SHOP",23.6,1],
  [12,"gravity","Cavor’s Gravity Systems","GRAVITY SYSTEMS",29.59,1],
  [10,"gems","Spican Jewelers","SPICAN GEMS",36,-1],
  [13,"gym","Vince’s Gym","GYM",47.29,-1],
  [15,"mining","Jupiter Mining","JUPITER MINING",56,1],
  [null,"planet","Planet Eat","PLANET EAT",81.23,1],
  [16,"eva","Del Floria’s EVA Suits","EVA SUITS",113.79,1],
  [17,"propulsion","Yoyodyne Propulsion","PROPULSION",157.15,1],
  [18,"grocer","Bajoran Greengrocer","GREENGROCER",190.4,1],
  [20,"dockmaster","Dockmaster’s Office","DOCKMASTER",214.6,1],
  [21,"deli","Klingon Deli","KLINGON DELI",229.24,1],
  [23,"barber","Barber and Beauty Salon","BARBER",242.09,1],
  [24,"shipping","Shipping Brokerage","SHIPPING",272.09,-1],
  [25,"florist","Florist","FLORIST",297.24,-1],
  [27,"assayer","Assayer’s Office","ASSAYER",318,1],
  [28,"travel","Interstellar Travel","TRAVEL",324.3,1],
  [30,"store","Ship’s Store","SHIP'S STORE",335.2,1]
].map(([number,id,name,sign,bearing,side])=>({
  ...tenant(bearing,7,8.4,.64,id,name,sign,side),number
}));
export const rooms=[school,tailor,...shops];
// Fit the transporter center and heading to the outer rails.
export const traceCorners=[[19.71700470262794,-8.106857803468209],[23.40903347164592,-6.110094797687862],[21.248803872752422,-2.156504046242775],[17.596052005532503,-4.1932023121387285]];
function tracedPad(){
  const [a,b,c,d]=traceCorners;
  const [x,z]=midpoint(midpoint(a,c),midpoint(b,d));
  const angle=Math.atan2(b[0]-a[0]+c[0]-d[0],b[1]-a[1]+c[1]-d[1]);
  const [u,v]=locate({x,z,angle},0,-2.12);
  return {angle,x:u,z:v,bearing:mallLocal([x,z])[0]};
}
function publicPad(number,pose){
  const at=(x,z)=>locate(pose,x,z);
  return {...pose,number,name:'Promenade transporter '+number,side:-1,width:4.46,depth:4.24,
    center:at(0,2.12),boundary:[at(2.23,0),at(2.23,4.24),at(-2.23,4.24),at(-2.23,0)]};
}
const first=tracedPad();
const otherPads=[1,2].map(i=>{
  const bearing=(first.bearing+120*i)%360,delta=Math.asin(2.23/insideEdge);
  const [x,z]=mallPoint(bearing,Math.cos(delta)*insideEdge);
  return publicPad(i+1,{bearing,angle:Math.PI-bearing*rad,x,z,lo:bearing-delta/rad,hi:bearing+delta/rad});
});
export const publicPads=[publicPad(1,first),...otherPads];
const [padLeft,,,padRight]=publicPads[0].boundary;
export function publicPadAt(p){
  for(const pad of publicPads){
    const [x,z]=relative(pad,p);
    if(Math.abs(x)<pad.width/2&&z>=0&&z<=pad.depth)return pad;
  }
}
const approach=([a,b],dir)=>[a,...dir,b];
export const westDoor=[airlock[0],airlock[3]];
export const eastDoor=[[15.75,-4.45],secondAirlock[0]];
export const westRun=approach(westDoor,[
  [-17.34,-5.34],[-18.31,-10.66],mallPoint(west,insideEdge),mallPoint(west,outsideEdge),[-20.15,-4.22]
]);
export const eastRun=approach(eastDoor,[
  [17.33,-6.48],[18.18,-10.01],[20.69,-12.6],[27.15,-15.88],
  mallPoint(east,insideEdge),mallPoint(east,outsideEdge),[30.45,-10.16],
  [25.56,-10.12],[22.55,-9.42],padLeft,padRight,[17.54,-3.65]
]);
export const westPath=[midpoint(...westDoor),[-18.25,-3.65],[-19.8,-7.02],mallPoint(west)];
export const eastPath=[[15.11,-2.97],midpoint(...eastDoor),[17.41,-5.32],locate(first,0,-.68),[18.97,-8.62],[20.45,-10.78],[23.37,-11.74],[28.89,-13.06],mallPoint(east)];
export const pupilAisle=[[0,-3.18],[0,-.28],[0,.77],[-2.51,1.10],[-2.68,4.13],[-2.55,7.42],[.48,7.42],[2.89,7.23],[2.91,3.88],[2.86,1.16],[0,.77],[0,-.28],[0,-3.18]];
export const fittingRoom=[[0,-3.18],[0,-.28],[0,1.34],[-.52,3.20],[.32,5.26],[.41,2.26],[0,.64],[0,-.28],[0,-3.18]];
export const streetPath=(a,b,step=2.5)=>{
  const n=Math.ceil(Math.abs(b-a)/step);
  return Array.from({length:n},(_,i)=>mallPoint(a+(b-a)*(i+1)/n));
};
export const portals=[14,134,254];
export const areaName=t=>t<14||t>=254?'Arc 1':t<134?'Arc 2':'Arc 3';
// New stairs are modeled in a tangential plane through each selected bay.
// The actual windows stay in the exterior's existing 36 degree pattern.
export const stepStart=-4.53,topStep=1.47,stepCount=20;
export const jambs=[-10.49,0,10.49];
function hall(bearing,half,stairs,name,panes){
  const [x,z]=mallPoint(bearing,frame.radius),delta=Math.asin(half/outsideEdge);
  const entry=Math.cos(delta)*outsideEdge-frame.radius;
  return {name,x,z,angle:-bearing*rad,bearing,lo:bearing-delta/rad,hi:bearing+delta/rad,
    entry,half,stairs,panes};
}
export const halls=[hall(72,6.9,1.53,'Garden court',[0]),
  hall(180,12.31,2.11,'Observation hall',jambs),
  hall(288,7.7,1.61,'Exchange gallery',[0])];
export function hallFor(point){
  for(const h of halls){
    if(Math.abs(point[0]-h.x)>16||Math.abs(point[1]-h.z)>16)continue;
    const [x,z]=relative(h,point);
    if(Math.abs(x)<=h.half+1e-6&&z>=h.entry-.005&&z<=5.62)return h;
  }
}
export function streetHeight(point){
  const hall=hallFor(point);
  if(!hall)return 0;
  const [x,z]=relative(hall,point);
  if(z>=topStep)return galleryHeight;
  return Math.abs(x)<hall.stairs&&z>stepStart?(z-stepStart)*galleryHeight/(topStep-stepStart):0;
}
export const windowsAt=[{angle:0,panes:jambs},...halls];
export function closestView(point){
  const local=dir=>relative(dir,point);
  let shortest=Infinity,view={x:point[0],angle:0};
  for(const bay of windowsAt){
    const [u,v]=bay.angle?local(bay):point;
    for(const x of bay.panes){
      const distance=Math.hypot(u-x,v-5.52);
      if(distance<shortest){shortest=distance;view={x,angle:bay.angle};}
    }
  }
  return view;
}
export function onConcourse(p){
  const pad=publicPadAt(p);
  if(pad)return pad.name;
  const room=hallFor(p);
  if(room)return room.name;
  if(inRoom(p,westRun))return 'School passage';
  if(inRoom(p,eastRun))return 'Market passage';
  const [t,r]=mallLocal(p);
  if(t<west-.03||t>east+.03||r<90||r>119)return '';
  for(const shop of rooms)if(Math.abs(t-shop.bearing)<3){
    const [u,d]=relative(shop,p);
    if(d>=-shop.neck+.03&&Math.abs(u)<=shop.width*.5)return shop.name;
  }
  if(r<insideEdge-.20||r>outsideEdge+.12)return '';
  return 'Promenade · '+areaName(t);
}
