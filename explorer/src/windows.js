import * as T from 'three';
import {frame} from './transport.js';
import {count as n, cy, paneRadius, promenadePanes, rx, ry, windowAssembly} from './window-frames.js';
export {jambs} from './promenade-plan.js';
import {put,compact} from './parts.js';

// Subtract each convex aperture from every surviving portion of the triangle.
// Each outside portion is retained once, including when an original face
// spans several windows or enters the aperture from behind the jamb.
function aperturePlanes({angle,deck,cx,cy,rx,ry,count,depth,datum=frame.radius,outline,capture}) {
  const c=Math.cos(angle), s=Math.sin(angle);
  if(outline){
    const xs=outline.map(([x])=>x),ys=outline.map(([,y])=>y+deck);
    const min=Math.min(...xs),max=Math.max(...xs);
    const planes=outline.map(([x,y],i)=>{
      const [u,v]=outline[(i+1)%outline.length];
      const nx=v-y,ny=x-u;
      return [nx*c,ny,-nx*s,-nx*x-ny*(y+deck)];
    });
    planes.push([-s,0,-c,depth[0]+datum]);
    if(Number.isFinite(depth[1]))planes.push([s,0,c,-depth[1]-datum]);
    return {c,s,cx:(min+max)/2,rx:(max-min)/2,lo:Math.min(...ys),hi:Math.max(...ys),planes,capture};
  }
  const rim=Math.cos(Math.PI/count);
  const planes=Array.from({length:count},(_,i)=>{
    const theta=(i+.5)*2*Math.PI/count;
    const u=Math.cos(theta)/rx, v=Math.sin(theta)/ry;
    return [u*c,v,-u*s,-u*cx-v*(cy+deck)-rim];
  });
  planes.push([-s,0,-c,depth[0]+datum]);
  if(Number.isFinite(depth[1]))planes.push([s,0,c,-depth[1]-datum]);
  return {c,s,cx,rx,lo:deck+cy-ry,hi:deck+cy+ry,planes};
}

function subtract(source, {c,s,cx,rx,lo,hi,planes,capture}) {
  if(source.every(v=>v[1]<lo)||source.every(v=>v[1]>hi))return null;
  const tangents=source.map(v=>v[0]*c-v[2]*s);
  if(Math.min(...tangents)>cx+rx||Math.max(...tangents)<cx-rx)return null;
  let polygon=source;
  const pieces=[];
  for(const [nx,ny,nz,k] of planes){
    const distances=polygon.map(v=>nx*v[0]+ny*v[1]+nz*v[2]+k);
    if(distances.every(d=>d>0))return null;
    if(distances.every(d=>d<=0))continue;
    const outside=[], inside=[];
    let a=polygon.at(-1), da=distances.at(-1);
    for(let i=0;i<polygon.length;i++){
      const b=polygon[i], db=distances[i];
      if((da>0)!==(db>0)){
        const f=da/(da-db), point=a.map((v,j)=>v+f*(b[j]-v));
        outside.push(point);inside.push(point);
      }
      (db>0?outside:inside).push(b);
      a=b;da=db;
    }
    if(outside.length>2)pieces.push(outside);
    if(inside.length<3)return null;
    polygon=inside;
  }
  if(capture)capture(polygon);
  return pieces;
}

export function cutWindows(component, extra = []){
  return cutApertures(component,[
    ...promenadePanes.map(({angle,cx})=>({
      angle,deck:frame.deck,cx,cy,rx,ry,count:n,depth:[2,Infinity],
    })),
    ...extra,
  ]);
}

export function cutApertures(component, specs){
  const apertures=specs.map(aperturePlanes);
  const low=Math.min(...apertures.map(a=>a.lo)),high=Math.max(...apertures.map(a=>a.hi));

  for(const part of component.children){
    if(!part.isMesh)continue;
    const geo=part.geometry;
    const p=Array.from(geo.attributes.position.array),norm=Array.from(geo.attributes.normal.array);
    const index=geo.index.array,out=[];
    let changed=false;
    const vertex=i=>[p[i*3],p[i*3+1],p[i*3+2],norm[i*3],norm[i*3+1],norm[i*3+2]];
    function emit(poly){
      const base=p.length/3;
      for(const v of poly){
        p.push(v[0],v[1],v[2]);
        const length=Math.hypot(v[3],v[4],v[5])||1;
        norm.push(v[3]/length,v[4]/length,v[5]/length);
      }
      for(let j=2;j<poly.length;j++)out.push(base,base+j-1,base+j);
    }
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],d=index[i+2];
      const y0=p[a*3+1],y1=p[b*3+1],y2=p[d*3+1];
      if(Math.min(y0,y1,y2)>high||Math.max(y0,y1,y2)<low){
        out.push(a,b,d);continue;
      }
      const original=[vertex(a),vertex(b),vertex(d)];
      let polys=[original];
      for(const aperture of apertures){
        polys=polys.flatMap(poly=>subtract(poly,aperture)??[poly]);
        if(!polys.length)break;
      }
      if(polys.length===1&&polys[0]===original)out.push(a,b,d);
      else { changed=true; polys.forEach(emit); }
    }
    if(!changed)continue;
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    geo.setIndex(out);compact(geo);
    geo.computeBoundingBox();
  }
}

const fall=(x,y)=>Math.sqrt(paneRadius(y)**2-x*x)-frame.radius;

export const glazing=windowAssembly;

// The modeled jamb begins at the filmed wall and flares to meet the
// greater pitch and slant of the exterior. These depths are estimates.
export function throat(g,m,cx){
  const vertices=[],triangles=[];
  for(let i=0;i<=n;i++){
    const theta=i*2*Math.PI/n;
    const a=Math.cos(theta),b=Math.sin(theta);
    const x=cx+rx*a,y=cy+ry*b,z=fall(x,y);
    vertices.push(cx+1.068*a,5.29+1.57*b,5.66, x,y,z, cx+(rx+0.14)*a,cy+(ry+0.14)*b,z+0.015);
    if(i<n){
      const j=i*3;
      triangles.push(j,j+1,j+3,j+3,j+1,j+4,j+1,j+2,j+4,j+2,j+4,j+5);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  put(g,geo,m.metal);
}
