import { BufferGeometry,ExtrudeGeometry,Float32BufferAttribute,Path,Shape,Vector2 } from 'three';
import { batch,box,group,put,slab } from './parts.js';

// The Stage 17 production-tour photo shows paired rectangular inserts
// recessed between the radial girders, with a dark rail across each pair.
// The cap follows the existing set cover. The coffer pitch and depth are fitted.
const cover=[[-18,-11],[17.3,-11],[17.3,4.3],[13.4,5.38],[11.52,5.565],
  [-11.52,5.565],[-13.4,5.38],[-18,4.3]];
const stations=[-13.12,-9.26,-5.40,-1.73,1.73,5.35,9.13,13.04];
const rear=.12,center=2.42,nose=4.82;
const westTail=-3.44,eastTail=-3.35;
const active=[[stations[0],westTail],[stations[2],westTail],[stations[2],rear],
  [stations[5],rear],[stations[5],eastTail],[stations[7],eastTail],
  [stations[7],nose],[stations[0],nose]];
const terrace=[rear,center,nose];
const bottom=6.972,top=7.296,seat=7.231;

function corners(x,u,z,v) {
  return [[x,z],[u,z],[u,v],[x,v]];
}

const marks=stations.slice(1).flatMap((right,i)=>{
  const left=stations[i];
  const limits=i<2?[westTail,...terrace]:i>4?[eastTail,...terrace]:terrace;
  return limits.slice(1).map((far,j)=>({
    x:left+.292,u:right-.292,z:limits[j]+.239,v:far-.239,
  }));
});
export const promenadeCoffers=marks.map(({x,u,z,v})=>({point:[(x+u)/2,(z+v)/2],width:u-x,depth:v-z}));

function horizontal(g,m,boundary,openings,floor,roof) {
  const shape=new Shape(boundary.map(([x,z])=>new Vector2(x,-z)));
  shape.holes=openings.map(ring=>new Path(ring.map(([x,z])=>new Vector2(x,-z))));
  const mesh=new ExtrudeGeometry(shape,{depth:roof-floor,bevelEnabled:false});
  mesh.rotateX(-Math.PI/2);
  put(g,mesh,m,0,floor,0);
}

function liner(g,m,lower,upper,low,high) {
  const vertices=[],indices=[];
  for(const [i,a] of lower.entries()){
    const j=(i+1)%lower.length,b=lower[j],c=upper[j],d=upper[i],at=vertices.length/3;
    vertices.push(a[0],low,a[1],b[0],low,b[1],c[0],high,c[1],d[0],high,d[1]);
    indices.push(at,at+1,at+2,at,at+2,at+3);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  put(g,geo,m);
}

function coffer(g,m,{x,u,z,v}) {
  const bay=group('Recessed paired roof panel');
  g.add(bay);
  const frame=.112,turn=.176,split=.154;
  liner(bay,m.bronze,corners(x,u,z,v),corners(x+frame,u-frame,z+frame,v-frame),bottom,7.099);
  liner(bay,m.charcoal,corners(x+frame,u-frame,z+frame,v-frame),
    corners(x+turn,u-turn,z+turn,v-turn),7.099,seat);
  const mid=(z+v)/2,w=u-x-2*turn;
  box(bay,m.charcoal,(x+u)/2,7.110,mid,w+.123,.238,split);
  for(const [near,far] of [[z+turn,mid-split/2],[mid+split/2,v-turn]]){
    const d=far-near, cz=(near+far)/2;
    box(bay,m.metal,(x+u)/2,seat+.016,cz,w,.032,d);
    box(bay,m.trim,(x+u)/2,seat-.010,cz,w-.064,.025,d-.060);
    const n=Math.floor(w/.204);
    for(let i=0;i<n;i++){
      const cx=x+turn+w*(i+.5)/n;
      box(bay,i%4===0?m.wall:m.cream,cx,seat-.028,cz,.023,.012,d-.113);
    }
  }
}

function crossShape(g,m,x,w,profile) {
  const shape=new Shape(profile.map(([z,y])=>new Vector2(z,y)));
  const geometry=new ExtrudeGeometry(shape,{depth:w,bevelEnabled:false});
  geometry.rotateY(-Math.PI/2);
  put(g,geometry,m,x+w/2,0,0);
}

function girder(g,m,x,start,end) {
  const node=group('Radial girder and window haunch');
  g.add(node);
  const profile=[[start+.09,6.96],[start+.35,6.696],[end-.83,6.696],
    [end-.19,7.002],[end,7.009],[end,7.255],[start,7.255]];
  crossShape(node,m.charcoal,x,.329,profile);
  crossShape(node,m.bronze,x,.455,[[start+.37,6.655],[end-.84,6.655],
    [end-.19,6.964],[end-.19,7.041],[end-.83,6.775],[start+.37,6.775]]);
  crossShape(node,m.metal,x,.304,[[start+.47,6.642],[end-.90,6.642],
    [end-.55,6.801],[end-.55,6.824],[end-.91,6.717],[start+.47,6.717]]);
  const last=end-.23;
  box(node,m.metal,x,7.093,last,.615,.146,.286);
  for(const s of [-1,1]){
    box(node,m.bronze,x+s*.267,7.031,last,.104,.082,.224);
    box(node,m.charcoal,x+s*.266,6.981,last-.048,.068,.031,.077);
  }
}

function longitudinal(g,m,z) {
  // Set the carrier above the radial bottom flanges. The deep bracket
  // remains legible from below while the sightline to the glazed arch stays clear.
  const x0=stations[0],x1=stations.at(-1),x=(x0+x1)/2,w=x1-x0;
  box(g,m.charcoal,x,7.004,z,w,.386,.289);
  box(g,m.bronze,x,6.821,z,w-.039,.094,.409);
  box(g,m.charcoal,x,6.764,z,w-.084,.047,.344);
  for(const p of stations.slice(1,-1)){
    box(g,m.metal,p,6.778,z,.66,.108,.490);
    box(g,m.rust,p,6.722,z,.534,.049,.344);
    for(const a of [-1,1])for(const b of [-1,1]){
      box(g,m.metal,p+a*.176,6.692,z+b*.123,.054,.022,.054);
    }
  }
}

export function promenadeRoof(m) {
  const g=group('Stage 17 coffered Promenade roof');
  slab(g,m.charcoal,cover,(top+7.389)/2,7.389-top);
  horizontal(g,m.charcoal,cover,[active],7.151,top);
  horizontal(g,m.charcoal,active,marks.map(({x,u,z,v})=>corners(x,u,z,v)),bottom,7.136);
  for(const bay of marks)coffer(g,m,bay);
  for(const [i,x] of stations.entries()){
    const start=i<3?westTail+.152:i>4?eastTail+.152:rear+.052;
    girder(g,m,x,start,nose+.132);
  }
  longitudinal(g,m,center);
  longitudinal(g,m,nose-.151);
  for(const [a,b,near] of [[stations[0],stations[2],westTail],[stations[5],stations[7],eastTail]]){
    box(g,m.charcoal,(a+b)/2,7.01,near+.101,b-a,.304,.239);
    box(g,m.bronze,(a+b)/2,6.858,near+.117,b-a-.118,.077,.223);
  }
  return batch(g);
}
