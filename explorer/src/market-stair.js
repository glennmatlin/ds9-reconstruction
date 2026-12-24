import {commercialSteps} from './upper-paths.js';
import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';

const half=1.98,under=-.17,top=7.94,turn=4.80,back=6.86;
const height=4.50,rise=.1875,count=12,tread=.40;
const high=29,low=30,base=49.60,clear=3.30,overlap=-.07;
const outline=[[-half,overlap],[half,overlap],[half,5.91],[1.56,back],[-1.56,back],[-half,5.91]];
const skin=[[-1.89,0],[-1.89,5.90],[-1.51,6.76],[1.51,6.76],[1.89,5.90],[1.89,0]];

export function marketHeight(level,[x,z]){
  if((level!==high&&level!==low)||Math.abs(x)>half||z<0||z>back)return undefined;
  if(z>=turn)return base+height/2;
  if(level===high&&x<=0)return base+height-z*rise/tread;
  if(level===low&&x>=0)return base+z*rise/tread;
  return undefined;
}

function rail(g,m,a,b,y,h,d){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const p=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,d);
  p.rotation.y=-Math.atan2(dz,dx);
}

function tube(g,m,a,b,width,depth=width){
  const axis=new T.Vector3(...b).sub(new T.Vector3(...a));
  const p=box(g,m,...a.map((v,i)=>(v+b[i])/2),width,axis.length(),depth);
  p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
}

function flight(g,m,side,frontY,endY){
  const a=side<0?-1.85:.050,b=side<0?-.050:1.85;
  const direction=Math.sign(endY-frontY);
  const points=[[0,frontY]];
  for(let i=1;i<=count;i++){
    const z=(i-.5)*tread,y=frontY+direction*i*rise;
    points.push([z,y-direction*rise],[z,y]);
    const crown=Math.max(y,y-direction*rise);
    box(g,m.trim,(a+b)/2,crown+.0015,z+direction*.024,b-a-.19,.003,.044);
  }
  points.push([turn,endY],[turn,endY-.154],[0,frontY-.154]);
  // Extrude the true step profile across the flight from its inner face.
  const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)));
  const part=put(g,new T.ExtrudeGeometry(shape,{depth:b-a,bevelEnabled:false}),m.deck,b,0,0);
  part.rotation.y=-Math.PI/2;
  for(const x of [side*.168,side*1.706]){
    tube(g,m.bronze,[x,frontY+.957,.043],[x,endY+.957,turn-.043],.051);
    tube(g,m.charcoal,[x,frontY-.11,.043],[x,endY-.11,turn-.043],.063);
    for(const t of [.046,.25,.50,.75,.955]){
      const y=frontY+(endY-frontY)*t;
      box(g,m.bronze,x,y+.417,turn*t,.053,1.097,.052);
    }
  }
}

function vestibules(g,m){
  // The closed half of each portal is a real bulkhead at that deck.
  box(g,m.wall,-.99,(under+height)/2,.075,1.98,height-under,.15);
  box(g,m.wall,.99,(clear+7.80)/2,.075,1.98,7.80-clear,.15);
  box(g,m.deck,-.99,height-.077,overlap/2,1.98,.154,-overlap);
  box(g,m.charcoal,.99,clear+.061,.339,1.98,.122,.818);
  for(const s of [-1,1]){
    const y=s<0?height:0;
    box(g,m.bronze,s*1.892,y+clear/2,.092,.176,clear,.184);
    box(g,m.metal,s*.064,y+clear/2,.082,.128,clear,.164);
    box(g,m.amber,s*1.795,y+2.377,.10,.021,.261,.048);
    box(g,m.charcoal,-s*.91,y+1.465,.154,.84,.642,.088);
    box(g,m.bronze,-s*.91,y+1.42,.205,.66,.426,.035);
    box(g,m.amber,-s*.91,y+1.58,.231,.53,.031,.023);
  }
}

function enclosure(g,m){
  slab(g,m.charcoal,outline,under/2,-under);
  slab(g,m.charcoal,outline,top-.070,.14);
  const landing=[[-1.924,turn],[1.924,turn],[1.924,5.90],[1.51,6.768],[-1.51,6.768],[-1.924,5.90]];
  slab(g,m.deck,landing,height/2-.090,.18);
  slab(g,m.tile,[[-1.18,5.18],[1.18,5.18],[1.18,5.91],[-1.18,5.91]],height/2+.004,.008);
  box(g,m.charcoal,0,(under+7.80)/2,turn/2,.124,7.80-under,turn);
  for(let i=1;i<skin.length;i++){
    const a=skin[i-1],b=skin[i];
    rail(g,m.wall,a,b,(under+7.80)/2,7.80-under,.142);
    for(const y of [2.436,4.687,7.514])rail(g,m.bronze,a,b,y,.145,.167);
    if(i>=2&&i<=4)rail(g,m.bronze,a,b,height/2+.957,.053,.195);
  }
  for(const [x,z] of skin.slice(1,-1)){
    box(g,m.charcoal,x,height/2+1.478,z,.165,2.956,.185);
    box(g,m.trim,x*.961,height/2+1.511,z-.114,.071,.858,.051);
  }
  // Short sloping fascias run above the useful walking volume.
  for(const s of [-1,1]){
    tube(g,m.charcoal,[s*1.871,7.07,1.10],[s*1.06,7.81,1.10],.187,.243);
    tube(g,m.charcoal,[s*1.871,7.07,5.55],[s*1.06,7.81,5.55],.187,.243);
    box(g,m.luminous,s*.985,7.689,5.50,.403,.035,.225);
  }
  box(g,m.charcoal,0,4.728,6.656,1.53,.397,.085);
  box(g,m.amber,0,4.691,6.608,1.18,.042,.031);
}

function boundaries(){
  const outline=skin.slice(1).map((p,i)=>[...skin[i],...p,.165]);
  const divider=[0,0,0,turn,.154];
  const walls=[];
  walls[high]=[...outline,divider,[0,.062,half,.062,.094]];
  walls[low]=[...outline,divider,[-half,.062,0,.062,.094]];
  return walls;
}

export function marketStair(m){
  const g=group('Commercial stairs from Level 5 to Level 6');
  enclosure(g,m);
  vestibules(g,m);
  flight(g,m,-1,height,height/2);
  flight(g,m,1,0,height/2);
  return {mesh:batch(g),walls:boundaries(),path:commercialSteps};
}
