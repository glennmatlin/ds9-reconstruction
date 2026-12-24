import * as THREE from 'three';
import {batch, box, group, put} from './parts.js';

const radius=7.77, end=22.555, tau=2*Math.PI;
const flutes=12, blocks=36;

// Technical Manual pp. 38–39. The lower sealed half in the p. 39
// drawing supplies the silhouette. The cutaway illustrates internals;
// the text specifies that the two complete half-cores mirror across XZ.
// Band dimensions and flute count are fitted to the illustration.
const profile=[
  [1.02,6.901,.031],[1.29,7.245,.073],[2.17,7.469,.227],
  [2.86,7.300,.425],[3.59,6.940,.639],[4.61,6.369,.781],
  [5.86,5.713,.741],[7.49,5.095,.659],[9.24,4.592,.542],
  [11.24,4.199,.425],[13.62,3.875,.348],[16.04,3.677,.257],
  [18.29,3.568,.188],[20.35,3.522,.139],[21.79,3.498,.125],
  [22.065,3.482,.104]
];

function samples(){
  const values=[];
  for(let i=0;i<profile.length-1;i++){
    const a=profile[i],b=profile[i+1];
    const steps=Math.max(1,Math.ceil((b[0]-a[0])/.995));
    for(let j=0;j<steps;j++)values.push(a.map((v,k)=>v+(b[k]-v)*j/steps));
  }
  values.push(profile.at(-1));
  return values;
}

function contour(g,m,points,h,dr=0){
  const nose=[],index=[];
  for(const [i,[y,r,depth]] of points.entries()){
    for(const [theta,fade] of h){
      nose.push((r-depth*fade+dr)*Math.cos(theta),y,(r-depth*fade+dr)*Math.sin(theta));
    }
    if(i){
      const k=i*2;
      index.push(k-2,k,k-1,k,k+1,k-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(nose,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return put(g,geo,m);
}

function revolved(g,m,points,n=48){
  const winding=points.map(([r,y])=>new THREE.Vector2(r,y));
  return put(g,new THREE.LatheGeometry(winding,n),m);
}

function face(g,m,points,z,depth=0){
  const xy=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  const geo=depth?new THREE.ExtrudeGeometry(xy,{depth,bevelEnabled:false}):new THREE.ShapeGeometry(xy);
  return put(g,geo,m,0,0,z);
}

function radial(g,a,r,name){
  const s=group(name);
  s.rotation.y=Math.PI/2-a;
  s.position.set(r*Math.cos(a),0,r*Math.sin(a));
  g.add(s);
  return s;
}

function skinHalf(g,m){
  const track=samples();
  const arcs=[0,.111,.221,.358,.449,.551,.642,.779,.889,1];
  const recess=[0,.018,.161,.643,1,1,.643,.161,.018,0];
  const faces=[m.metal,m.metal,m.wall,m.charcoal,m.charcoal,m.charcoal,m.wall,m.metal,m.metal];
  const cap=(row,side)=>{
    const [y,r,d]=row,points=[];
    for(let i=0;i<flutes;i++){
      for(let j=0;j<arcs.length-1;j++){
        const theta=(i+arcs[j])*tau/flutes,reach=r-d*recess[j];
        points.push(new THREE.Vector2(reach*Math.cos(theta),-side*reach*Math.sin(theta)));
      }
    }
    const geom=new THREE.ShapeGeometry(new THREE.Shape(points));
    geom.rotateX(-side*Math.PI/2);
    put(g,geom,m.metal,0,y,0);
  };
  cap(track[0],-1);
  cap(track.at(-1),1);
  for(let i=0;i<flutes;i++){
    for(let j=0;j<arcs.length-1;j++){
      const a=(i+arcs[j])*tau/flutes,b=(i+arcs[j+1])*tau/flutes;
      contour(g,faces[j],track,[[a,recess[j]],[b,recess[j+1]]]);
    }
  }
}

function loadShoe(g,m,i){
  const angle=(i+.5)*tau/flutes;
  const shoe=radial(g,angle,6.826,'Symmetric shoulder load shoe');
  const seat=[[-.670,1.288],[.670,1.288],[.748,1.581],[.623,2.083],
    [.430,2.619],[.295,3.061],[-.295,3.061],[-.430,2.619],[-.623,2.083],[-.748,1.581]];
  face(shoe,m.charcoal,seat,-.212,.515);
  face(shoe,m.metal,[[-.542,1.417],[.542,1.417],[.618,1.665],[.446,2.226],
    [.268,2.625],[-.268,2.625],[-.446,2.226],[-.618,1.665]],.305,.100);
  box(shoe,m.metal,0,1.351,.154,.985,.153,.427);
  box(shoe,m.bronze,0,1.523,.417,.657,.073,.093);
}

function bed(g,m){
  // End cap inside the curved shell, with a stepped attenuation bed.
  // A planar annular cap around the center closes the pressure skin.
  revolved(g,m.charcoal,[[3.304,21.697],[3.458,21.788],[3.475,21.961],
    [3.456,22.029],[3.399,22.029],[3.320,22.186],[3.216,22.278],
    [2.961,22.278],[2.870,22.209],[0,22.209]],48);
  revolved(g,m.metal,[[3.451,21.950],[3.452,22.007],[3.386,22.115],
    [3.386,22.158],[3.329,22.187]],48);
  revolved(g,m.metal,[[2.953,22.260],[2.966,22.338],[2.872,22.468],
    [2.661,22.555],[0,end]],48);
  revolved(g,m.bronze,[[2.857,22.463],[2.847,22.493],[2.716,22.540],[2.685,22.547]],48);
  for(let i=0;i<flutes;i++){
    const node=radial(g,i*tau/flutes,3.139,'Attenuation bed support cap');
    face(node,m.metal,[[-.312,21.754],[.312,21.754],[.339,21.932],
      [.221,22.211],[.149,22.333],[-.149,22.333],[-.221,22.211],[-.339,21.932]],-.16,.395);
    box(node,m.charcoal,0,22.157,.210,.094,.159,.074);
  }
}

function collar(g,m){
  revolved(g,m.charcoal,[[0,-1.338],[7.161,-1.338],[7.349,-1.223],
    [7.383,-.924],[7.383,.924],[7.349,1.223],[7.161,1.338],[0,1.338]],72);
  revolved(g,m.metal,[[7.348,-1.145],[7.409,-1.072],
    [7.409,-.723],[7.381,-.689]],72);
  revolved(g,m.metal,[[7.381,.689],[7.409,.723],
    [7.409,1.072],[7.348,1.145]],72);
  revolved(g,m.metal,[[7.383,-.553],[7.405,-.508],[7.405,.508],[7.383,.553]],72);
  revolved(g,m.bronze,[[7.407,-.069],[7.444,-.046],[7.444,.046],[7.407,.069]],72);
}

function distribution(g,m,i){
  const angle=i*tau/blocks;
  const tangential=.494;
  const tip=Math.sqrt(radius**2-tangential**2);
  const block=radial(g,angle,7.343,'Equatorial distribution block '+(i+1));
  const far=tip-block.position.length();
  face(block,m.charcoal,[[-.508,-.595],[.508,-.595],[.579,-.388],
    [.579,.388],[.508,.595],[-.508,.595],[-.579,.388],[-.579,-.388]],-.063,.275);
  face(block,m.metal,[[-.395,-.548],[.395,-.548],[tangential,-.334],
    [tangential,.334],[.395,.548],[-.395,.548],[-tangential,.334],
    [-tangential,-.334]],.205,far-.205);
  // Gold integrated channel across the center, with a narrow spine and
  // converging shoulders like the repeating strip shown on the collar.
  const crest=[[-.408,-.096],[-.221,-.144],[-.108,-.196],[-.043,-.423],
    [.043,-.423],[.108,-.196],[.221,-.144],[.408,-.096],
    [.408,.096],[.221,.144],[.108,.196],[.043,.423],
    [-.043,.423],[-.108,.196],[-.221,.144],[-.408,.096]];
  // The crest is inset between the outer corner radius anchors.
  face(block,m.bronze,crest,far-.001);
  face(block,m.brass,crest.map(([x,y])=>[x*.905,y*.907]),far+.004);
  for(const s of [-1,1]){
    box(block,m.charcoal,s*.300,0,far+.003,.046,.047,.006);
  }
}

export function processor(m){
  const result=group('Mid-Core station computer');
  const upper=group('Sealed dorsal half-core');
  skinHalf(upper,m);
  for(let i=0;i<flutes;i++)loadShoe(upper,m,i);
  bed(upper,m);
  const lower=upper.clone(true);
  lower.name='Sealed ventral half-core';
  lower.scale.y=-1;
  result.add(upper,lower);
  collar(result,m);
  for(let i=0;i<blocks;i++)distribution(result,m,i);
  const merged=batch(result);
  merged.userData.equatorialBlocks=blocks;
  return merged;
}
