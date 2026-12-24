import { ExtrudeGeometry, PlaneGeometry, Shape, Vector2, Vector3 } from 'three';
import { batch, box, group, put, slab } from './parts.js';
import { letters } from './fronts.js';

export const padWidth = 4.46, padDepth = 4.24;
const half = padWidth/2, roof = 3.18, door = 1.60;
const piers = [[.30,.59],[1.97,2.40],[3.78,4.08]];

export const padView = {point:[0,.50],target:[0,2.98],pitch:-.12};
export const padPath = [[0,-.65],padView.point,[-.80,1.93],[.85,2.59],[0,3.41],
  [-.85,2.71],[0,1.27],[0,-.65]];

function edges(wall,points,r=.062) {
  for (let i=1;i<points.length;i++) wall(...points[i-1],...points[i],r);
}

function strut(g,m,a,b,w,d) {
  const start = new Vector3(...a), end = new Vector3(...b);
  const mid = start.clone().lerp(end,.5), direction = end.sub(start);
  const node = box(g,m,...mid,w,direction.length(),d);
  node.quaternion.setFromUnitVectors(new Vector3(0,1,0),direction.normalize());
}

function plate(g,m,points,z,d) {
  const shape = new Shape(points.map(([x,y]) => new Vector2(x,y)));
  return put(g,new ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}),m,0,0,z);
}

function inset(g,m,points,x,z,y,d,scale) {
  slab(g,m,points.map(([u,v]) => [x+u*scale,z+v*scale]),y,d);
}

function clippedTriangle(direction) {
  const triangle = [[0,.462],[-.468,-.304],[.468,-.304]];
  return triangle.flatMap(([x,z],i) => [triangle[(i+2)%3],triangle[(i+1)%3]]
    .map(([u,v]) => [x+.126*(u-x),direction*(z+.126*(v-z))]));
}

function platforms(g,m) {
  // Each bank interleaves three forward triangles and three offset reversals.
  for (const d of [.96,2.76]) {
    for (const direction of [1,-1]) {
      const shift = direction===1 ? 0 : .32;
      const z = d+(direction===1 ? 0 : .61);
      const points = clippedTriangle(direction);
      for (const center of [-1.14,0,1.14]) {
        const x = center+shift;
        inset(g,m.charcoal,points,x,z,.004,.008,1.043);
        inset(g,m.bronze,points,x,z,.010,.007,1);
        inset(g,m.charcoal,points,x,z,.015,.006,.912);
        inset(g,m.teal,points,x,z,.019,.004,.845);
        inset(g,m.metal,points,x,z,.022,.004,.783);
        for (const u of [-.183,0,.183]) {
          box(g,m.charcoal,x+u,.025,z-.137*direction,.028,.003,.084);
        }
        inset(g,m.rust,points,x,z,2.982,.282,1.072);
        inset(g,m.charcoal,points,x,z,2.823,.039,.943);
        inset(g,m.bronze,points,x,z,2.795,.023,.873);
        inset(g,m.luminous,points,x,z,2.778,.018,.754);
        inset(g,m.glassDark,points,x,z,2.762,.016,.518);
        inset(g,m.teal,points,x,z,2.751,.012,.288);
      }
    }
  }
  for (const s of [-1,1]) {
    const stripe = [[s*.37,.81],[s*.53,.81],[s*1.19,1.97],[s*1.03,1.97]];
    slab(g,m.bronze,stripe,.003,.006);
    slab(g,m.bronze,stripe.map(([x,z]) => [-x,z+1.62]),.003,.006);
  }
}

function doorFace(g,m,number,wall) {
  const outline = [[door,0],[door,.175],[1.82,.398],[1.78,.440]];
  for (const s of [-1,1]) {
    const side = outline.map(([x,z]) => [s*x,z]);
    slab(g,m.wall,[...side,[s*half,.405],[s*half,0]],1.55,3.10);
    edges(wall,side,.042);
    box(g,m.bronze,s*(door+.083),1.236,.085,.166,2.472,.17);
    box(g,m.metal,s*(door+.118),1.282,.179,.062,2.302,.046);
    box(g,m.amber,s*(door+.132),1.45,.205,.021,1.274,.015);
  }
  box(g,m.wall,0,2.808,.157,2*door+.004,.674,.314);
  box(g,m.bronze,0,2.497,.187,2*door+.136,.116,.341);
  box(g,m.charcoal,0,2.435,.210,2*door,.037,.325);
  box(g,m.amber,0,2.414,.307,2.82,.014,.094);
  const sign = group('Transporter identity');
  sign.position.z = .166;
  sign.rotation.y = Math.PI;
  g.add(sign);
  const shape = [[-.86,2.594],[.86,2.594],[.946,2.664],[.946,2.858],
    [.86,2.931],[-.86,2.931],[-.946,2.858],[-.946,2.664]];
  plate(sign,m.rust,shape,.104,.034);
  plate(sign,m.charcoal,shape.map(([x,y]) => [x*.931,2.76+(y-2.76)*.80]),.138,.008);
  const label = number === undefined ? 'TRANSPORTER' : 'TRANSPORTER '+String(number).padStart(2,'0');
  letters(sign,label,m.luminous,1.51,2.76,.113,.147);
}

function sideWall(g,m,wall,s) {
  const line = [[s*2.09,.175]];
  for (const [a,b] of piers) {
    line.push([s*2.09,a],[s*1.73,a],[s*1.73,b],[s*2.09,b]);
  }
  line.push([s*2.09,4.09],[s*1.89,4.19]);
  slab(g,m.wall,[...line,[s*half,4.19],[s*half,.175]],1.55,3.10);
  edges(wall,line,.065);
  for (const [a,b] of piers) {
    const z = (a+b)/2, w = b-a;
    const casing = [[s*1.706,a+.059],[s*1.757,a+.022],[s*1.974,a+.022],
      [s*1.974,b-.022],[s*1.757,b-.022],[s*1.706,b-.059]];
    slab(g,m.bronze,casing,1.399,2.798);
    box(g,m.charcoal,s*1.713,1.354,z,.032,1.862,w-.131);
    box(g,m.metal,s*1.692,1.563,z,.019,1.243,w-.163);
    for (const d of [-.062,0,.062]) box(g,m.amber,s*1.675,1.555,z+d,.019,.83,.018);
    strut(g,m.rust,[s*1.710,2.687,z],[s*1.361,3.096,z],.235,w*.80);
    strut(g,m.trim,[s*1.671,2.691,z],[s*1.365,3.077,z],.020,w*.63);
  }
  for (let i=1;i<piers.length;i++) {
    const a = piers[i-1][1], b = piers[i][0], mid = (a+b)/2, span = b-a;
    box(g,m.charcoal,s*2.069,1.558,mid,.064,2.50,span-.098);
    box(g,m.bronze,s*2.033,1.731,mid,.033,1.924,span-.205);
    box(g,m.glassDark,s*2.009,1.754,mid,.028,1.658,span-.278);
    strut(g,m.metal,[s*1.973,.937,a+.177],[s*1.973,2.540,b-.177],.077,.103);
    for (let j=0;j<6;j++) {
      box(g,j===2?m.teal:m.metal,s*1.985,1.681+j*.117,a+.330,.016,.033,.273);
    }
    box(g,m.charcoal,s*2.041,.314,mid,.082,.186,span-.067);
    box(g,m.luminous,s*1.991,.382,mid,.021,.021,span-.206);
  }
}

function rear(g,m,wall) {
  const bulkhead = [[-half,padDepth],[half,padDepth],[half,4.10],[1.99,4.10],
    [1.60,3.99],[-1.60,3.99],[-1.99,4.10],[-half,4.10]];
  slab(g,m.wall,bulkhead,1.56,3.12);
  edges(wall,bulkhead.slice(2),.063);
  const console = group('Recessed rear instrument wall');
  console.position.z = 3.983;
  console.rotation.y = Math.PI;
  g.add(console);
  const rim = [[-1.462,.437],[-1.315,.267],[1.315,.267],[1.462,.437],
    [1.462,2.343],[1.265,2.611],[-1.265,2.611],[-1.462,2.343]];
  plate(console,m.rust,rim,.008,.053);
  plate(console,m.charcoal,rim.map(([x,y]) => [x*.952,1.44+(y-1.44)*.932]),.060,.031);
  box(console,m.metal,0,1.216,.113,2.642,.158,.080);
  box(console,m.bronze,0,2.300,.109,2.643,.127,.073);
  box(console,m.luminous,0,2.244,.153,2.331,.023,.026);
  for (const [i,x] of [-.900,0,.900].entries()) {
    const screen = [[x-.391,1.415],[x+.391,1.415],[x+.391,1.982],
      [x+.235,2.140],[x-.235,2.140],[x-.391,1.982]];
    plate(console,m.bronze,screen,.094,.031);
    plate(console,m.glassDark,screen.map(([u,y]) => [x+(u-x)*.943,1.77+(y-1.77)*.931]),.126,.011);
    for (let j=0;j<6;j++) {
      const bar = .073+((j*5+i*3)%7)*.037;
      box(console,j===i+1?m.amber:m.teal,x+(j-2.5)*.093,1.541+bar/2,.146,.044,bar,.012);
    }
    box(console,m.metal,x,.731,.102,.704,.563,.054);
    for (let slot=0;slot<4;slot++) {
      box(console,m.charcoal,x,.564+slot*.103,.137,.589,.027,.016);
    }
  }
  wall(-1.466,3.788,1.466,3.788,.067);
}

export function cafeTransporter(m,wall,number) {
  const g = group('Stage 17 transporter'+(number===undefined?'':' '+number));
  put(g,new PlaneGeometry(2*half,padDepth).rotateX(-Math.PI/2),m.deck,0,0,padDepth/2);
  box(g,m.charcoal,0,roof-.052,padDepth/2,2*half,.104,padDepth);
  doorFace(g,m,number,wall);
  for (const s of [-1,1]) sideWall(g,m,wall,s);
  for (const z of [.445,2.21,3.93]) {
    box(g,m.rust,0,3.067,z,2.563,.201,.291);
    box(g,m.charcoal,0,2.947,z,2.394,.055,.209);
    box(g,m.luminous,0,2.911,z,2.012,.029,.103);
  }
  platforms(g,m);
  rear(g,m,wall);
  return batch(g);
}
