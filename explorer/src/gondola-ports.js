import {Box3,BufferGeometry,DoubleSide,Float32BufferAttribute,Matrix4,Mesh,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {group,put} from './parts.js';
import {cutApertures} from './windows.js';

export const gondolaPortPlane=324.50;
export const gondolaPortCenters=[-4.9,0,4.9];
const minY=458.40,maxY=459.80,half=.87,corner=.13;
const midY=(minY+maxY)/2;
const start=310;

export function gondolaPortOutline(t=0){
  return [
    [t-half+corner,minY],[t+half-corner,minY],
    [t+half,minY+corner],[t+half,maxY-corner],
    [t+half-corner,maxY],[t-half+corner,maxY],
    [t-half,maxY-corner],[t-half,minY+corner]
  ];
}

const glazing=new MeshStandardMaterial({
  name:'Gondola pressure glass',color:0xa9c8d0,transparent:true,
  opacity:.16,roughness:.19,metalness:.08,depthWrite:false,side:DoubleSide
});

function cutSlots(blade,outlines){
  const axis=new Matrix4().makeRotationY(Math.PI/2);
  const limit=new Box3(new Vector3(start,minY,-6),new Vector3(gondolaPortPlane+.03,maxY,6));
  const specs=outlines.map(outline=>({angle:0,deck:0,datum:0,outline,
    depth:[-gondolaPortPlane-.03,-start]}));
  blade.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    if(!o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).intersectsBox(limit))return;
    const matrix=axis.clone().multiply(o.matrixWorld);
    const g=o.geometry.clone().applyMatrix4(matrix);
    const vertices=g.attributes.position;
    cutApertures({children:[new Mesh(g,o.material)]},specs);
    if(g.attributes.position!==vertices)o.geometry=g.applyMatrix4(matrix.invert());
  });
}

function surface(g,material,name,positions,indices){
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions.flat(),3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return put(g,geo,material).name=name;
}

function sleeve(g,material,name,outer,inner){
  const n=outer.length,faces=[];
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    faces.push(i,j,j+n,i,j+n,i+n);
  }
  surface(g,material,name,[...outer,...inner],faces);
}

// Sample the four long sides again at their centers. The short chamfers
// already follow the skin at both ends.
function traceEdges(outline){
  return outline.flatMap((point,i)=>{
    const [t,y]=point,[u,h]=outline[(i+1)%outline.length];
    return Math.hypot(u-t,h-y)>.25
      ? [{point,i,fraction:0},{point:[(t+u)/2,(y+h)/2],i,fraction:.5}]
      : [{point,i,fraction:0}];
  });
}

// The miniature shows a continuous chamber casing. The live sight slots
// follow this model's shell, with the glass and deep cabin return unchanged.
export function fitGondolaPorts(blade,mat){
  blade.updateMatrixWorld(true);
  const outlines=gondolaPortCenters.map(gondolaPortOutline);
  const reach=gondolaPortPlane-start;
  const ray=new Raycaster(undefined,undefined,0,reach);
  const out=new Vector3(1,0,0);
  function outerSkin(t,y){
    ray.set(new Vector3(start,y,t),out);
    const hit=ray.intersectObject(blade,true)[0];
    if(!hit)throw Error('Gondola reveal missed the blade face');
    return hit.point.x;
  }
  const openings=outlines.map((outline,i)=>{
    const center=gondolaPortCenters[i];
    const trace=traceEdges(outline);
    const neck=outline.map(([t,y])=>{
      const v=center+.94*(t-center),h=midY+.94*(y-midY);
      return [outerSkin(v,h)+.33,h,v];
    });
    return {
      outer:trace.map(({point:[t,y]})=>[outerSkin(t,y)-.010,y,t]),
      edge:trace.map(({point:[t,y]})=>{
        const v=center+.973*(t-center),h=midY+.973*(y-midY);
        return [outerSkin(v,h)+.014,h,v];
      }),
      join:trace.map(({i,fraction})=>{
        const adjacent=neck[(i+1)%neck.length];
        return neck[i].map((value,j)=>value+(adjacent[j]-value)*fraction);
      }),
      entry:outline.map(([t,y])=>[gondolaPortPlane,y,t]),
      neck,
    };
  });
  cutSlots(blade,outlines);
  const g=group('Gondola sight slots');
  for(const {outer,edge,join,entry,neck} of openings){
    sleeve(g,mat.light,'Flush viewport lip',outer,edge);
    sleeve(g,mat.hull,'Inset viewport return',edge,join);
    sleeve(g,mat.dark,'Deep viewport lining',neck,entry);
    const faces=[];
    for(let i=2;i<neck.length;i++)faces.push(0,i-1,i);
    surface(g,glazing,'Sealed transparent viewport',neck,faces);
  }
  blade.add(g);
}
