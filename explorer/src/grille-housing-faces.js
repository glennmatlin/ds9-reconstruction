import * as T from 'three';

const names=['Titanium','Pale alloy','Oxidized metal'];
export const housingMaterials=names;
const tolerance=.005;
const dimensions=[1024,512],tileHeight=256,pad=3;

export function housingField(points,faceWidth,mirrorLids=false,hoodKind=null){
  const w=faceWidth/2;
  if(!points.every(p=>p[0]>=-7.90-tolerance&&p[0]<=2.20&&Math.abs(p[1])<=2.91+tolerance))
    return null;
  const roof=points.every(p=>Math.sign(p[1])===Math.sign(points[0][1])&&Math.abs(p[1])>=2.31);
  const cheek=points.every(p=>Math.sign(p[2])===Math.sign(points[0][2])&&Math.abs(p[2])>=w-tolerance);
  if(!roof&&!cheek)return null;
  const face=roof?0:1;
  const compact=hoodKind!==null;
  const row=compact&&roof?({[-1]:0,1:2,2:3}[hoodKind]):face;
  const height=compact?1024:dimensions[1];
  const uv=points.map(([x,y,z])=>{
    const u=T.MathUtils.clamp(roof?.5+(mirrorLids?-z:z)/(2*w):.5+y/5.5,0,1);
    const v=T.MathUtils.clamp((x+7.9)/7.9,0,1);
    return [(pad+u*(dimensions[0]-2*pad-1)+.5)/dimensions[0],
      1-(row*tileHeight+pad+v*(tileHeight-2*pad-1)+.5)/height,compact&&roof?2:1];
  });
  return {face,uv};
}

export function housingTriangleSignature(g,ids){
  const p=g.attributes.position,n=g.attributes.normal;
  return ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',')).join('/');
}

export function collectHousingFaces(dock,record=false){
  dock.updateWorldMatrix(true,true);
  const inverse=dock.matrixWorld.clone().invert();
  const faces=new Map(names.map(name=>[name,new Map()]));
  const records=[];
  for(let sector=0;sector<12;sector++){
    const hull=dock.getObjectByName('Docking ring hull section '+(sector+1));
    if(!hull)throw Error('Missing grille housing sector');
    for(const pod of hull.children.filter(o=>o.name.startsWith('Rim housing '))){
      const w=pod.userData.faceWidth;
      const families=[];
      for(const mesh of pod.children){
        if(!mesh.isMesh||!mesh.name.startsWith('Grille casting / '))continue;
        const mat=mesh.material.name;
        if(!faces.has(mat))continue;
        const original=mesh.geometry.attributes.position;
        const g=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
        const p=g.attributes.position,ids=g.index.array;
        const rows=[];
        for(let i=0;i<ids.length;i+=3){
          const corners=Array.from(ids.slice(i,i+3));
          const local=corners.map(j=>[original.getX(j),original.getY(j),original.getZ(j)]);
          const mirrored=pod.userData.mirrorLids;
          const kind=mirrored?(local[0][1]>0?pod.userData.upperHoodKind:-1):null;
          const info=housingField(local,w,mirrored,kind);
          if(!info)continue;
          const key=housingTriangleSignature(g,corners),target=faces.get(mat);
          if(target.has(key))throw Error('Duplicate housing finish carrier');
          target.set(key,info.uv);
          if(record)rows.push({role:info.face,points:corners.map(j=>[p.getX(j),-p.getZ(j),p.getY(j)]),uv:info.uv});
        }
        g.dispose();
        if(record&&rows.length)families.push({material:mat,triangles:rows});
      }
      if(record)records.push({sector,number:pod.name,faceWidth:w,families});
    }
  }
  return record?{faces,records}:faces;
}
