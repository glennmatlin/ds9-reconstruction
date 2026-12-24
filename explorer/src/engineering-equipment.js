import * as T from 'three';
import {batch, group, put} from './parts.js';

const tau = 2 * Math.PI;
const green = new T.MeshStandardMaterial({
  name:'Gray-green tank casing',color:0x414d42,metalness:0.21,roughness:0.64,side:T.DoubleSide,
});

function lathe(g, m, name, profile, segments = 48) {
  const pts = profile.map(([y, r]) => new T.Vector2(r, y));
  const result = put(g, new T.LatheGeometry(pts, segments), m);
  result.name = name;
  return result;
}

function ring(g, m, name, center, height, outer, relief) {
  const a = center - height / 2;
  const b = center + height / 2;
  return lathe(g,m,name,[
    [a,outer-relief],[a+height*0.24,outer],[b-height*0.24,outer],
    [b,outer-relief],[a,outer-relief],
  ]);
}

function at(profile, y) {
  for (let i=1;i<profile.length;i++) {
    const a=profile[i-1], b=profile[i];
    if (y<=b[0]) return T.MathUtils.lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]));
  }
  return profile.at(-1)[1];
}

function patch(g, m, name, angle, profile, outline, relief, segments = 4) {
  const rows = [];
  for (let i=1;i<outline.length;i++) {
    const a=outline[i-1], b=outline[i];
    const cuts=Math.ceil((b[0]-a[0])/.68);
    const basis=Array.from({length:cuts},(_,j)=>T.MathUtils.lerp(a[0],b[0],j/cuts));
    const knees=profile.map(([y])=>y).filter(y=>y>a[0]&&y<b[0]);
    const stations=[...new Set([...basis,...knees])].sort((p,q)=>p-q);
    for (const y of stations) {
      const t=(y-a[0])/(b[0]-a[0]);
      rows.push([y,T.MathUtils.lerp(a[1],b[1],t),T.MathUtils.lerp(a[2],b[2],t)]);
    }
  }
  rows.push(outline.at(-1));
  const width=segments+1;
  const vertices=[];
  const indices=[];
  for (const [y,l,r] of rows) {
    const radius=at(profile,y)+relief;
    for (let i=0;i<=segments;i++) {
      const a=angle+T.MathUtils.lerp(l,r,i/segments);
      vertices.push(Math.sin(a)*radius,y,Math.cos(a)*radius);
    }
  }
  for (let row=1;row<rows.length;row++) {
    for (let i=0;i<segments;i++) {
      const a=(row-1)*width+i,b=a+1,c=a+width,d=c+1;
      indices.push(a,b,c,b,d,c);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const item = put(g,geometry,m);
  item.name = name;
}

function slot(g,m,name,angle,profile,y,h,w,relief) {
  patch(g,m,name,angle,profile,[[y-h/2,-w/2,w/2],[y+h/2,-w/2,w/2]],relief,2);
}

// The rounded chamber, external equatorial casing and small upper bonnet
// are read from the cutaway on printed page 46. Only the silhouette is modeled.
export function chamber(m) {
  const root = group('Fusion chamber shell');
  const profile = [
    [-15.085,0],[-14.98,3.84],[-14.62,6.84],[-13.97,8.68],[-12.94,10.17],
    [-11.70,11.13],[-9.56,11.94],[-7.95,12.30],[-5.82,12.60],[-3.15,12.72],
    [-1.72,12.64],[.02,12.45],[1.62,12.02],[3.00,11.25],[4.14,10.08],
    [5.02,8.66],[5.44,7.21],[5.66,5.35],[6.05,4.24],[6.76,3.75],
    [8.88,3.70],[9.22,4.00],[9.64,4.90],[10.16,5.24],[12.88,5.09],
    [13.62,4.75],[14.37,3.87],[14.89,2.35],[15.085,0],
  ];
  lathe(root,m.metal,'Rounded chamber and bonnet',profile,64);
  const girdle=[
    [-7.41,12.18],[-7.34,12.68],[-7.16,12.89],[-6.69,12.91],
    [-6.38,12.85],[-2.66,12.85],[-2.37,12.91],[-1.98,12.88],[-1.80,12.58],
  ];
  lathe(root,m.charcoal,'Equatorial collar backing',girdle,64);
  ring(root,m.metal,'Cast bottom edge of the equatorial collar',-6.97,.29,12.95,.13);
  ring(root,m.metal,'Cast top edge of the equatorial collar',-2.16,.28,12.95,.12);

  for(let i=0;i<12;i++){
    const a=i*tau/12;
    const rimR=[[ -6.50,12.852],[-2.62,12.852]];
    patch(root,m.trim,'Equatorial fastener panel',a,rimR,[
      [-6.42,-.198,.198],[-6.28,-.225,.225],[-2.91,-.225,.225],[-2.73,-.196,.196],
    ],.016,10);
    for(const sign of [-1,1]){
      slot(root,m.metal,'Fastener recess column',a+sign*.148,rimR,-4.56,2.25,.033,.035);
      for(const y of [-5.62,-4.57,-3.54]){
        slot(root,m.charcoal,'Captured collar fastener',a+sign*.148,rimR,y,.25,.021,.064);
      }
    }
    for(const y of [-5.33,-4.56,-3.79])slot(root,m.metal,'Collar horizontal set line',a,rimR,y,.15,.32,.038);

    const topArc=[[ -.99,-.164,.164],[-.44,-.16,.16],[.38,-.145,.145],
      [1.25,-.114,.114],[1.93,-.070,.070],[2.21,-.012,.012]];
    const footArc=[[-12.55,-.012,.012],[-12.33,-.072,.072],[-11.83,-.110,.110],
      [-11.07,-.145,.145],[-10.10,-.164,.164],[-8.45,-.167,.167]];
    for(const outline of [topArc,footArc]){
      for(const sign of [-1,1]){
        const edge=outline.map(([y,left,right])=>sign>0
          ? [y,right-.011,right+.011] : [y,left-.011,left+.011]);
        patch(root,m.charcoal,'Pressed chamber arch seam',a,profile,edge,.041,2);
      }
    }
    for(const [y0,y1] of [[-14.05,-7.61],[-1.6,4.90]]){
      patch(root,m.trim,'Gore seam in outer shell',a+.245,profile,[[y0,-.007,.007],[y1,-.007,.007]],.034,1);
    }
    slot(root,m.rust,'Bonnet hatch inlay',a,profile,12.44,.162,.287,.030);
  }
  const bonnet=[
    [9.93,5.052],[10.02,5.18],[10.38,5.245],[10.75,5.20],[11.29,5.17],[11.34,5.128],
  ];
  lathe(root,m.trim,'Bonnet rim',bonnet);
  for(const y of [10.13,10.92,11.74]){
    ring(root,m.charcoal,'Bonnet casing join',y,.115,at(profile,y)+.092,.092);
  }
  ring(root,m.metal,'Lower bonnet collar',7.08,.71,4.01,.29);
  ring(root,m.charcoal,'Chamber shoulder joint',5.15,.18,7.63,.58);
  return batch(root);
}

function tankShell(totalHalf, maxRadius, middleEnd, ringStart) {
  const side=[
    [0,maxRadius*.876],
    [middleEnd,maxRadius*.876],
    [(middleEnd+ringStart)/2,maxRadius*.888],
    [ringStart,maxRadius*.899],
    [totalHalf-maxRadius*.88,maxRadius*.903],
    [totalHalf-maxRadius*.794,maxRadius*.959],
    [totalHalf-maxRadius*.699,maxRadius*.966],
    [totalHalf-maxRadius*.56,maxRadius*.936],
    [totalHalf-maxRadius*.43,maxRadius*.871],
    [totalHalf-maxRadius*.30,maxRadius*.767],
    [totalHalf-maxRadius*.19,maxRadius*.622],
    [totalHalf-maxRadius*.082,maxRadius*.402],
    [totalHalf-maxRadius*.026,maxRadius*.220],
    [totalHalf,0],
  ];
  return [...side.slice(1).reverse().map(([y,r])=>[-y,r]),...side];
}

function tankEnds(g,m,profile,l,r){
  const collar=l-r*1.02;
  for(const sign of [-1,1]){
    ring(g,m.cream,'Rolled end collar',sign*(l-r*.853),r*.122,r,.117);
    ring(g,green,'Broad gray-green jacket',sign*collar,r*.26,r*.973,.34);
    ring(g,m.bronze,'Jacket seam',sign*(collar-r*.16),r*.060,r*.946,.15);
    ring(g,m.cream,'Jacket retaining band',sign*(collar+r*.17),r*.075,r*.98,.14);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      slot(g,m.ink,'End cap registration mark',a,profile,sign*(l-r*.694),r*.096,.088,.018);
      if(i%3===0){
        slot(g,m.ink,'Small end cap fastener pair',a-.048,profile,sign*(l-r*.32),r*.088,.041,.014);
        slot(g,m.ink,'Small end cap fastener pair',a+.048,profile,sign*(l-r*.32),r*.071,.041,.014);
      }
    }
  }
}

// The shipping and surge vessels use the p. 47 capsule ends and alternating
// broad collars. Their flattened side panels differ in the same source view.
export function bulkTank(m){
  const root = group('Bulk tank shell');
  const radial = group('Bulk tank length along X');
  radial.rotation.z = -Math.PI/2;
  root.add(radial);
  const l=15.085, r=4.72;
  const profile=tankShell(l,r,5.11,9.53);
  lathe(radial,m.cream,'Continuous bronze capsule',profile,64);
  tankEnds(radial,m,profile,l,r);

  for(const sign of [-1,1]){
    for(let i=0;i<6;i++){
      ring(radial,i%2===0?m.charcoal:m.bronze,'Bulk tank transfer casing rib',
        sign*(5.31+i*.54),.172,4.40+i*.027,.18);
    }
    ring(radial,m.brass,'Inner shoulder of bulk tank',sign*4.99,.244,4.33,.24);
  }
  for(let i=0;i<8;i++){
    const angle=i*tau/8;
    patch(radial,m.brass,'Trapezoidal bulk jacket frame',angle,profile,[
      [-4.96,-.364,.364],[-4.34,-.34,.34],[-2.12,-.284,.284],
      [2.12,-.284,.284],[4.34,-.34,.34],[4.96,-.364,.364],
    ],.114,12);
    for(const sign of [-1,1]){
      const panels=[
        [.25,-.084,.084],[.70,-.198,.198],[1.47,-.297,.297],
        [3.80,-.308,.308],[4.64,-.247,.247],
      ];
      const face=sign>0?panels:panels.map(([y,a,b])=>[-y,a,b]).reverse();
      patch(radial,m.bronze,'Bulk tank broad pressed panel',angle,profile,face,.132,12);
    }
    slot(radial,m.charcoal,'Clamp facing plate',angle,profile,0,.304,.099,.144);
    for(const y of [-3.99,3.99])slot(radial,m.trim,'Bulk panel corner plate',angle+.181,profile,y,.19,.073,.152);
  }
  return batch(root);
}

export function surgeTank(m){
  const root = group('Surge tank shell');
  const l=10.36, r=3.045;
  const profile=tankShell(l,r,3.31,6.38);
  lathe(root,m.cream,'Continuous surge-tank capsule',profile,64);
  tankEnds(root,m,profile,l,r);
  for(const sign of [-1,1]){
    ring(root,m.bronze,'Inner jacket foot',sign*3.98,1.74,2.81,.16);
    ring(root,m.cream,'Surge jacket backing lip',sign*2.09,1.06,2.958,.31);
  }
  const casing=[[-1.92,2.739],[-1.59,2.944],[1.59,2.944],[1.92,2.739]];
  lathe(root,m.brass,'Central open-looking static casing',casing,64);
  for(const sign of [-1,1])ring(root,m.brass,'Central flat case edge',sign*1.526,.145,2.985,.081);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    patch(root,green,'Double column of surge-tank recesses',a,casing,[
      [-1.47,-.126,.126],[-1.21,-.172,.172],[1.21,-.172,.172],[1.47,-.126,.126],
    ],.019,8);
    for(const y of [-.54,.54])slot(root,m.brass,'Central casing divider',a,casing,y,.088,.360,.031);
    slot(root,m.charcoal,'Surge tank index mark',a,casing,0,.19,.079,.037);
  }
  return batch(root);
}
