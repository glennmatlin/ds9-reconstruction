import {Box3,Group,Mesh,Vector3} from 'three';

const scale=10;
const rounding=1e-6;
const foot=0.045;
const height=2.05;

function label(mesh,root){
  const names=[];
  for(let node=mesh;node&&node!==root;node=node.parent){
    if(node.name)names.unshift(node.name);
  }
  return names.join(' / ')||mesh.material?.name||mesh.type;
}

// Share original BufferGeometry and retain actual transforms. Restrict the
// survey to the meshes in the tested elevation band, including older decks.
export function around(root,limits){
  const view=new Group(),bounds=new Box3();
  root.updateWorldMatrix(true,true);
  root.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry?.attributes.position)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    if(!limits.intersectsBox(bounds.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)))return;
    const mesh=new Mesh(o.geometry,o.material);
    mesh.name=label(o,root);
    mesh.matrixAutoUpdate=false;
    mesh.matrix.copy(o.matrixWorld);
    view.add(mesh);
  });
  view.updateWorldMatrix(true,true);
  return view;
}

function clip(points,y,sign){
  const filtered=[];
  let a=points.at(-1),da=sign*(a[1]-y);
  for(const b of points){
    const db=sign*(b[1]-y);
    if((da<=0)!==(db<=0)){
      const t=da/(da-db);
      filtered.push([a[0]+t*(b[0]-a[0]),y,a[2]+t*(b[2]-a[2])]);
    }
    if(db<=0)filtered.push(b);
    a=b;da=db;
  }
  return filtered;
}

function projection(polygon){
  const edges=polygon.map(([x,,z],i)=>{
    const [a,,b]=polygon[(i+1)%polygon.length];
    const dx=a-x,dz=b-z;
    return {x,z,dx,dz,len2:dx*dx+dz*dz,area:x*b-z*a};
  });
  return {edges,area:edges.reduce((v,e)=>v+e.area,0)};
}

function inFootprint({edges,area},x,z,r2){
  let inside=Math.abs(area)>1e-10;
  for(const e of edges){
    const u=x-e.x,v=z-e.z;
    if((u*e.dz-v*e.dx)*area>1e-10)inside=false;
    const t=e.len2?Math.max(0,Math.min(1,(u*e.dx+v*e.dz)/e.len2)):0;
    if((u-t*e.dx)**2+(v-t*e.dz)**2<r2)return true;
  }
  return inside;
}

function expandedTriangle(polygon,radius,rows,accept){
  const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[2]);
  const minX=Math.ceil((Math.min(...xs)-radius)*scale-rounding);
  const maxX=Math.floor((Math.max(...xs)+radius)*scale+rounding);
  const minZ=Math.ceil((Math.min(...zs)-radius)*scale-rounding);
  const maxZ=Math.floor((Math.max(...zs)+radius)*scale+rounding);
  const shape=projection(polygon),r2=radius*radius;
  for(let j=minZ;j<=maxZ;j++){
    const z=j/scale;
    for(const [lo,hi] of rows.get(j)??[]){
      if(lo>maxX)break;
      for(let i=Math.max(lo,minX);i<=Math.min(hi,maxX);i++){
        const x=i/scale;
        if(inFootprint(shape,x,z,r2)&&(!accept||accept(x,z,r2)))return [x,z];
      }
    }
  }
}

// A triangle hits a standing cylinder exactly when its portion between the
// top of the deck finish and the visitor's head projects within the footprint.
// This also detects thin faces between sample centers and low off-axis beams.
export function bodySurvey(spans,y,radius,roots,heightAt){
  const rows=new Map(),hits=[];
  for(const [z,lo,hi] of spans){
    if(!rows.has(z))rows.set(z,[]);
    rows.get(z).push([lo,hi]);
  }
  for(const r of rows.values())r.sort((a,b)=>a[0]-b[0]);
  // Treat contact to 1 mm as tangent, including the Float32 wall transform.
  const footprint=radius-.001;
  const p=new Vector3(),bounds=new Box3();
  const low=y+foot+rounding,high=y+height-rounding;
  for(const root of roots)root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry,matrixWorld}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    bounds.copy(geometry.boundingBox).applyMatrix4(matrixWorld);
    if(bounds.min.y>high||bounds.max.y<low)return;
    const {index,attributes:{position}}=geometry,ids=index?.array;
    const vertices=new Float64Array(position.count*3);
    for(let i=0;i<position.count;i++)p.fromBufferAttribute(position,i).applyMatrix4(matrixWorld).toArray(vertices,3*i);
    for(let i=0;i<(ids?.length??position.count);i+=3){
      const a=(ids?ids[i]:i)*3,b=(ids?ids[i+1]:i+1)*3,c=(ids?ids[i+2]:i+2)*3;
      const ay=vertices[a+1],by=vertices[b+1],cy=vertices[c+1];
      if(Math.min(ay,by,cy)>high||Math.max(ay,by,cy)<low)continue;
      let polygon=[a,b,c].map(j=>[vertices[j],vertices[j+1],vertices[j+2]]);
      polygon=clip(polygon,low,-1);
      if(!polygon.length)continue;
      polygon=clip(polygon,high,1);
      if(!polygon.length)continue;
      const accept=heightAt?(x,z,r2)=>{
        const required=heightAt([x,z]);
        if(required===undefined||required>=height)return true;
        const below=clip(polygon,y+required-rounding,1);
        return below.length>0&&inFootprint(projection(below),x,z,r2);
      }:undefined;
      const hit=expandedTriangle(polygon,footprint,rows,accept);
      if(!hit)continue;
      const rounded=n=>+n.toFixed(4);
      hits.push({surface:mesh.name,point:[hit[0],rounded(y),hit[1]],
        triangle:[a,b,c].map(j=>[...vertices.subarray(j,j+3)].map(rounded))});
      return;
    }
  });
  return hits;
}
