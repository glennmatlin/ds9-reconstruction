import assert from 'node:assert/strict';
import {project,vertices} from './measure.mjs';
import {strokes} from './edges.mjs';

// Independent of the studio lighting. Cast through reference pixel centres,
// as in the silhouette study. Count the first glass surface as solid.
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];

export function triangles(surface){
  const faces=[],materials=new Set();
  for(const part of surface.parts)for(const b of part.batches){
    const xyz=vertices(b),bytes=Buffer.from(b.indices,'base64'),stride=b.vertices>65535?4:2;
    materials.add(b.material);
    for(let i=0;i<b.triangles;i++){
      const p=[0,1,2].map(k=>xyz[bytes.readUIntLE((3*i+k)*stride,stride)]);
      const n=cross(sub(p[1],p[0]),sub(p[2],p[0])),len=Math.hypot(...n);
      if(len>1e-10)faces.push({p,n:n.map(x=>x/len),mat:b.material,name:part.name});
    }
  }
  return {faces,materials:materials.size};
}

function draw(z,id,w,h,f,key){
  const [[ax,ay,a],[bx,by,b],[cx,cy,c]]=f;
  const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
  if(Math.abs(area)<1e-9)return;
  const start=(...s)=>Math.max(0,Math.ceil(Math.min(...s)-.5));
  const end=(lim,...s)=>Math.min(lim-1,Math.floor(Math.max(...s)-.5));
  const l=start(ax,bx,cx),r=end(w,ax,bx,cx),t=start(ay,by,cy),u=end(h,ay,by,cy);
  for(let j=t;j<=u;j++)for(let i=l;i<=r;i++){
    const x=i+.5-ax,y=j+.5-ay;
    const v=((cy-ay)*x-(cx-ax)*y)/area;
    const q=((bx-ax)*y-(by-ay)*x)/area;
    if(v<0||q<0||v+q>1)continue;
    const k=w*j+i,depth=a+(b-a)*v+(c-a)*q;
    if(depth>z[k]){z[k]=depth;id[k]=key;}
  }
}

export function section(faces,c,observe){
  const [w,h]=c.reference.dimensions;
  return raster(faces,w,h,p=>[...project(c,p),-1/dot(sub(p,c.eye),c.axes[2])],z=>1/z,observe);
}

export function raster(faces,w,h,projection,range,observe){
  const depth=new Float64Array(w*h),idx=new Int32Array(w*h).fill(-1);
  for(const [key,f] of faces.entries()){
    const points=f.p.map(projection);
    draw(depth,idx,w,h,points,key);
  }
  // Optionally inspect which installed triangles win the depth test.
  observe?.(idx,w,h);
  const field=new Uint8Array(w*h),cos=Math.cos(18*Math.PI/180);
  let area=0;
  for(let k=0;k<idx.length;k++){
    const a=idx[k];
    if(a===-1)continue;
    area++;
    for(const j of [k-1,k+1,k-w,k+w]){
      const b=idx[j];
      if(a===b||depth[j]>depth[k])continue;
      if(b===-1){field[k]=60;continue;}
      const gap=Math.abs(range(depth[k])-range(depth[j]));
      const bend=Math.abs(dot(faces[a].n,faces[b].n));
      const strength=bend<cos||gap>.095?33:faces[a].mat!==faces[b].mat?12:0;
      field[k]=Math.max(field[k],strength);
    }
  }
  return {area,...strokes(field,w,h)};
}

function signedArea(r){
  return r.reduce((sum,[x,y],i)=>{
    const [u,v]=r[(i+1)%r.length];
    return sum+(x*v-y*u)/2;
  },0);
}

export function verifySection(data,rings){
  const expected=rings.reduce((s,ring)=>s+signedArea(ring),0);
  const delta=(data.area-expected)/expected;
  assert(Math.abs(delta)<.01,'Surface coverage disagrees with the saved silhouette');
  return {pixels:data.area,expected,delta};
}
