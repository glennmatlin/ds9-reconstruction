import * as T from 'three';
import {group,put} from './parts.js';

export const finHeight=192.02;
export const finAngles=[60,180,300];
export const roundel=[279,45.8];
export const roundelProfile=[[8.42,5.1],[8.42,6.69],[7.69,7.2],[6.3,6.9],[5.36,7.58],[2.33,7.8],[1.46,7.72],[1.24,6.73]];
export const finPoint=298;
export const noseRadius=307.20;

// Section through the middle of the casing. The outboard edge is
// interrupted above and below the circular relief in views 2, 3 and 7.
const rows=[
  [18.72,241.5,278.2],[20.65,246.0,282.6],[26.1,252.5,284],
  [32,255.4,284.4],[38,256.9,285.9],[45,259.7,287.85],
  [53.4,263.25,288.7],[61.2,267.3,291.7],[70.2,273.1,294.8],
  [78,279.9,297.9],[83.8,285.0,298.3],[90.2,292.35,299.5],
  [94.9,296.4,300.0]
];
const half=y=>8.2-.055*y;
const outward=y=>{
  const i=rows.findIndex(([v])=>v>=y);
  const [lo,,a]=rows[i-1],[hi,,b]=rows[i];
  return a+(b-a)*(y-lo)/(hi-lo);
};

function surface(g,material,name,faces){
  const vertices=[],indices=[];
  for(const f of faces){
    const j=vertices.length/3;
    for(const point of f)vertices.push(...point);
    for(let i=2;i<f.length;i++)indices.push(j,j+i-1,j+i);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=put(g,geometry,material);
  mesh.name=name;
  return mesh;
}

// Wind each polygon on its visible side. R is measured from the station
// axis, with Z along the tangent of the selected Habitat sector.
function relief(g,m,name,outline,side,width,depth,closed=true){
  const contour=outline.map(p=>new T.Vector2(...p));
  if(T.ShapeUtils.isClockWise(contour))contour.reverse();
  const points=d=>contour.map(({x,y})=>[x,y,side*(width(y)+d)]);
  const cap=points(depth),seat=points(-.032);
  const faces=T.ShapeUtils.triangulateShape(contour,[]).map(t=>t.map(i=>cap[i]));
  if(closed)for(let i=0;i<cap.length;i++){
    const j=(i+1)%cap.length;
    faces.push([seat[i],seat[j],cap[j],cap[i]]);
  }
  if(side<0)for(const face of faces)face.reverse();
  surface(g,m,name,faces);
}

function casing(g,m){
  const faces=[];
  const slices=rows.map(([y,l,r])=>{
    const z=half(y),h=.56;
    return [[l+h,z],[r-h,z],[r,z-h],[r,-z+h],[r-h,-z],[l+h,-z],[l,-z+h],[l,z-h]]
      .map(([x,d])=>[x,y,d]);
  });
  for(let k=1;k<slices.length;k++){
    const a=slices[k-1],b=slices[k];
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      faces.push([a[i],a[j],b[j],b[i]]);
    }
  }
  faces.push(slices[0].slice().reverse(),slices.at(-1));
  surface(g,m.hull,'Tapered fin casing',faces);
  const cap=put(g,new T.CylinderGeometry(.63,1.02,1.25,10),m.red,finPoint,finHeight/2-.625,0);
  cap.name='Fin end bead';
}

function round(g,m,side){
  const [x,y]=roundel;
  const metal=[],shadow=[],bronze=[];
  function circle([r,d],i){
    const a=i*Math.PI/8;
    return [x+Math.cos(a)*r,y+Math.sin(a)*r,d*side];
  }
  for(let k=1;k<roundelProfile.length;k++){
    const list=k===3||k===7?shadow:k===2||k===6?bronze:metal;
    for(let i=0;i<16;i++){
      const a=roundelProfile[k-1],b=roundelProfile[k];
      const q=[circle(a,i),circle(a,i+1),circle(b,i+1),circle(b,i)];
      list.push(side>0?q:q.reverse());
    }
  }
  const center=Array.from({length:16},(_,i)=>circle(roundelProfile.at(-1),i));
  shadow.push(side>0?center:center.reverse());
  surface(g,m.hull,'Stepped circular cheek',metal);
  surface(g,m.dark,'Cheek reveal',shadow);
  surface(g,m.bronze,'Cheek lip',bronze);
}

function corrugation(g,m,y0,y1,n){
  const crests=[],valleys=[],walls=[];
  const pitch=(y1-y0)/n;
  function section(y,h,side){
    return [outward(y)+h,y,side*(half(y)-.65)];
  }
  const rows=[];
  for(let i=0;i<n;i++){
    const y=y0+pitch*i;
    rows.push([y,.59],[y+.31*pitch,1.46],[y+.63*pitch,1.46]);
  }
  rows.push([y1,.59]);
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    const front=[section(...a,-1),section(...b,-1),section(...b,1),section(...a,1)];
    (i%3===2?crests:valleys).push(front);
  }
  // These two side panels are planes. One return behind each folded edge
  // closes it without repeating every corrugation inside the solid casing.
  const back=-1.25;
  for(const side of [-1,1]){
    const rim=rows.map(row=>section(...row,side));
    const outline=[section(y0,back,side),...rim,section(y1,back,side)];
    const faces=T.ShapeUtils.triangulateShape(outline.map(([x,y])=>new T.Vector2(x,y)),[]);
    for(const face of faces){
      const tri=face.map(i=>outline[i]);
      walls.push(side<0?tri.reverse():tri);
    }
  }
  for(const row of [rows[0],rows.at(-1)]){
    const end=[section(row[0],back,-1),section(...row,-1),section(...row,1),section(row[0],back,1)];
    walls.push(row===rows[0]?end:end.reverse());
  }
  surface(g,m.light,'Outboard fin ridges',crests);
  surface(g,m.dark,'Fin folds',valleys);
  surface(g,m.hull,'Fin returns',walls);
}

function vane(g,m){
  casing(g,m);
  for(const s of [-1,1]){
    const surround=[[267.9,60.05],[274.65,69.91],[281.03,77.48],[286.49,83.13],
      [293.74,89.49],[288.6,72.2],[284.51,56.95],[271.60,56.7]];
    const inset=[[269.37,60.13],[275.69,69.51],[281.93,76.80],[287.0,82.0],
      [291.92,86.47],[287.47,72.31],[283.59,58.15],[271.99,57.89]];
    const strip=[];
    for(let i=0;i<inset.length;i++){
      const j=(i+1)%inset.length;
      const point=([x,y],d)=>[x,y,s*(half(y)+d)];
      for(const [a,b,c,d] of [[surround,-.06,surround,.53],[surround,.53,inset,.53],[inset,.53,inset,.14]]){
        const face=[point(a[i],b),point(a[j],b),point(c[j],d),point(c[i],d)];
        strip.push(s<0?face:face.reverse());
      }
    }
    surface(g,m.dark,'Inset border',strip);
    relief(g,m.red,'Recessed red panel',inset,s,half,.14,false);
    relief(g,m.hull,'Panel outer rail',[[284.63,57.66],[293.65,87.62],[295.32,89.05],[287.1,58.37]],s,half,.57);
    relief(g,m.dark,'Inboard molding',[[251.52,22.75],[257.77,38.1],[264.10,52.8],[266.16,54.08],[260.8,41.86],[254.2,22.75]],s,half,.34);
    relief(g,m.light,'Lower fin plate',[[268.9,22.33],[277.42,22.33],[279.35,35.79],[270.2,35.79]],s,half,.31);
    round(g,m,s);
  }
  corrugation(g,m,27.48,37.45,8);
  corrugation(g,m,54.73,80.75,21);
}

function prow(g,m){
  // Above the occupied band the return runs back into the flared cheek.
  // At deck height it only bites into the unglazed axis of the belt.
  const path=[[288.8,0],[287.40,12.03],[281.9,17.90],[277.2,22.24],
    [277.4,29.33],[284.1,29.33],[286.28,21.2],[noseRadius,2.32]];
  const outline=[...path,...path.slice(1).reverse().map(([r,y])=>[r,-y])];
  const faces=[];
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    faces.push([[...a,5.15],[...b,5.15],[...b,-5.15],[...a,-5.15]]);
  }
  surface(g,m.light,'Habitat fin prow',faces);
  for(const side of [-1,1]){
    relief(g,m.hull,'Prow flank',outline,side,()=>5.15,0,false);
    for(const sign of [-1,1]){
      const panel=(x,y)=>[x,y*sign];
      relief(g,m.bronze,'Triangular return',[
        panel(289.38,1.36),panel(286.18,18.82),panel(305.92,1.36)],side,()=>5.15,.35);
      relief(g,m.hull,'Prow inset',[
        panel(290.54,2.63),panel(287.79,15.88),panel(302.2,2.63)],side,()=>5.50,.13);
    }
  }
}

export function finPair(mat,angle){
  const g=group('Vane '+angle,angle);
  for(const sign of [1,-1]){
    const blade=group(sign>0?'Upper Habitat fin':'Lower Habitat fin');
    if(sign<0)blade.rotation.x=Math.PI;
    vane(blade,mat);
    g.add(blade);
  }
  prow(g,mat);
  return g;
}
