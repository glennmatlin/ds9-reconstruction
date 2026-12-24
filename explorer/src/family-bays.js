import {BufferGeometry,ExtrudeGeometry,Float32BufferAttribute,Path,Shape,Vector2} from 'three';
import {group,put,rad} from './parts.js';
import {atRing,family,locate,relative} from './ring-layout.js';
import {bayCenters,bayEdges,bayFront} from './five-bay.js';

export const familyFront=x=>bayFront(x)-15.95;
export const familyRear=x=>9.26+Math.sqrt(49.76**2-x*x)-49.76;
export const familyCenters=bayCenters;
export const familyPanes=familyCenters.map(x=>atRing(
  132.28+Math.atan2(x,Math.hypot(family.x,family.z)+familyFront(x))/rad,289.44));
export const familyLiners=familyCenters.map((x,i)=>{
  const a=bayEdges[i],b=bayEdges[i+1];
  return {x,z:familyFront(x),angle:-Math.atan2(familyFront(b)-familyFront(a),b-a)};
});

const ceiling=3.30,wallDepth=.165;
const innerY=1.648,outerY=1.640;
const paneFace=.150;

function octagon(w,h,cut,y){
  return [[-w+cut,-h],[w-cut,-h],[w,-h+cut],[w,h-cut],
    [w-cut,h],[-w+cut,h],[-w,h-cut],[-w,-h+cut]].map(([x,v])=>[x,y+v]);
}

const inner=octagon(1.307,1.061,.405,innerY);
const outer=octagon(.940,.800,.047,outerY);
// Full rectangular flange over the existing through-hull recess.
const cut=[
  [-1.272,.5575],[1.272,.5575],[1.316,.5575],[1.316,2.7225],
  [1.272,2.7225],[-1.272,2.7225],[-1.316,2.7225],[-1.316,.5575],
];
const vectors=points=>points.map(([x,y])=>new Vector2(x,y));

function band(near,far,materials){
  const geometry=new BufferGeometry(),indices=[];
  for(let i=0;i<near.length;i++){
    const j=(i+1)%near.length,n=near.length;
    indices.push(i,j,j+n,i,j+n,i+n);
    geometry.addGroup(i*6,6,materials[i]);
  }
  geometry.setAttribute('position',new Float32BufferAttribute([...near,...far].flat(),3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function facet(g,m,wall,liner,i){
  const a=bayEdges[i],b=bayEdges[i+1];
  const mouth=inner.map(([u,y])=>{
    const [x,z]=locate(liner,u,0);
    return [x,y,z];
  });
  const outline=new Shape(vectors([[a,0],[b,0],[b,ceiling],[a,ceiling]]));
  outline.holes.push(new Path(vectors(mouth.map(([x,y])=>[x,y])).reverse()));
  const body=new ExtrudeGeometry(outline,{depth:wallDepth,bevelEnabled:false});
  const p=body.attributes.position;
  for(let j=0;j<p.count;j++)p.setZ(j,p.getZ(j)+familyFront(p.getX(j)));
  body.computeVertexNormals();
  put(g,body,m.wall).name='Faceted family window bulkhead';

  const pivot=familyPanes[i];
  const radial=(u,y,d)=>{
    const [x,z]=relative(family,locate(pivot,u,d));
    return [x,y,z];
  };
  const start=mouth.map(([x,y,z])=>[x,y,z+wallDepth]);
  const seat=outer.map(([u,y])=>radial(u,y,paneFace));
  const flange=cut.map(([u,y])=>radial(u,y,paneFace));
  const palette=[m.metal,m.bronze,m.wall];
  const lining=band(start,seat,[0,1,1,1,2,1,1,1]);
  put(g,lining,palette).name='Pressure pane liner';
  const seal=band(seat,flange,[0,0,0,0,0,0,0,0]);
  seal.clearGroups();
  put(g,seal,m.metal).name='Pressure pane seal';

  wall(a,familyFront(a)-.028,b,familyFront(b)-.028,.094);
}

export function familyWindows(g,m,wall){
  const wallGroup=group('Family quarters five-bay window wall');
  for(const [i,liner] of familyLiners.entries()){
    const bay=group('Family window bay '+(i+1));
    facet(bay,m,wall,liner,i);
    wallGroup.add(bay);
  }
  g.add(wallGroup);
  return wallGroup;
}
