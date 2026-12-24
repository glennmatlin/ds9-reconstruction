import {omitEnclosedBoxFaces} from './hidden-box-faces.js';
import {Float32BufferAttribute} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {group,box,batch,put} from './parts.js';
import {deck} from './ring-layout.js';
import {bay,top,roofName} from './hangar-layout.js';

const coamingLow=17.46+deck;
export const coverTop=22.2;
const coverScale=(coverTop-coamingLow)/(top-coamingLow);
const coverHeight=y=>coamingLow+(y-coamingLow)*coverScale;

// Narrow the fixed coaming outside the retained 22.5 m pressure-leaf lane.
export function narrowCoamingZ(z){
  const d=Math.abs(z);
  return d<=11.25?z:Math.sign(z)*(11.25+(d-11.25)*(14.50-11.25)/(22.18-11.25));
}

// The regular alloys share the same finish. Their vertex colors preserve
// the original coatings in a single draw, leaving the gilt and lamps in
// their original material batches.
function coverLeaf(group,m,alloy,omitHiddenFaces){
  if(omitHiddenFaces)omitEnclosedBoxFaces(group);
  const leaf=batch(group);
  if(!alloy)return leaf;
  const panels=leaf.children.filter(mesh=>mesh.material!==m.gold&&mesh.material!==m.lamp);
  const pieces=panels.map(({geometry,material})=>{
    const {r,g,b}=material.color,count=geometry.attributes.position.count;
    const colors=new Float32BufferAttribute(new Float32Array(count*3),3);
    for(let i=0;i<count;i++)colors.setXYZ(i,r,g,b);
    geometry.setAttribute('color',colors);
    return geometry;
  });
  const merged=mergeGeometries(pieces);
  merged.computeBoundingSphere();
  leaf.remove(...panels);
  const mesh=put(leaf,merged,alloy);
  mesh.name=leaf.name+' / '+alloy.name;
  mesh.castShadow=mesh.receiveShadow=true;
  return leaf;
}

// The surrounding plates overlap the original belt. Only the middle of the
// pad moves. Four roof leaves stack in two pockets below the fore/aft edges.
export function collar(m,pose=bay,letter='A',moving=letter==='A',lowProfile=true,omitHiddenFaces=false,narrowCoaming=lowProfile,seatBase=narrowCoaming){
  const g=group('Bay '+letter+' dorsal coaming');
  for(const s of [-1,1]){
    for(const [x,z,w,d] of [[s*19.86,0,9.62,44.36],[0,s*16.565,30.1,11.23]]){
      // The longitudinal pockets can receive both roof leaves at once.
      box(g,m.dark,x,20.41,z,w,3.18,d);
      box(g,m.seam,x,22.087,z,w-.04,.21,d-.12);
      box(g,m.hull,x,24.153,z,w-.125,.358,d-.19);
      if(x===0)box(g,m.dark,x,23.096,z,w-.05,1.795,d-.19);
      else{
        box(g,m.dark,s*24.02,23.096,0,1.261,1.795,44.31);
        for(const end of [-1,1])box(g,m.dark,x,23.096,end*16.64,w-.12,1.795,10.83);
      }
    }
    box(g,m.light,s*15.214,24.418,0,.325,.316,22.5);
    box(g,m.light,0,24.418,s*11.103,30.1,.316,.317);
    for(let i=0;i<9;i++){
      const u=3.28*i-13.12;
      box(g,m.bronze,u,24.388,s*16.21,2.86,.116,8.47);
      box(g,m.hull,u,24.487,s*16.21,2.8,.128,8.24);
      box(g,m.dark,u,24.593,s*18.07,.95,.173,3.33);
      if(i%2===0)box(g,m.blue,u,lowProfile?24.4275:24.579,s*11.788,1.23,.201,.17);
    }
    for(let i=0;i<7;i++){
      const u=(i-3)*5.64;
      box(g,m.dark,s*19.96,24.388,u,6.32,.132,5.31);
      box(g,m.light,s*19.48,24.469,u,5.04,.113,4.48);
      box(g,m.seam,s*20.2,24.579,u,3.01,.16,1.35);
      box(g,i===0||i===6?m.beacon:m.blue,s*22.51,lowProfile?24.547:24.678,u,.384,.196,1.54);
    }
    // The throat runs from the bay soffit to the bottom of the covers.
    const low=17.46+deck;
    for(const [x,z,w,d] of [[s*15.16,0,.22,22.38],[0,s*11.06,30.1,.22]]){
      const high=x===0?23.94:22.193;
      box(g,m.dark,x,(low+high)/2,z,w,high-low,d);
    }
    for(let i=-3;i<=3;i++){
      box(g,m.light,i*4.4,21,s*10.991,.3,5.39,.147);
      box(g,m.lamp,i*4.4,20.33,s*10.973,.12,3.27,.084);
    }
  }
  if(omitHiddenFaces)omitEnclosedBoxFaces(g);
  const frame=batch(g);
  // All fourteen throat inserts can be completely inside their metal strips.
  // Keep only nonempty material batches when the hidden faces are omitted.
  if(omitHiddenFaces)for(const mesh of frame.children.slice()){
    if(!mesh.geometry.index.count)frame.remove(mesh);
  }
  if(lowProfile)for(const mesh of frame.children){
    mesh.geometry.scale(1,coverScale,1);
    mesh.geometry.translate(0,coamingLow*(1-coverScale),0);
    if(narrowCoaming){
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count;i++){
        position.setZ(i,narrowCoamingZ(position.getZ(i)));
        if(seatBase){
          const y=position.getY(i);
          if(mesh.material===m.dark&&Math.abs(y-coverHeight(22))<.0001)position.setY(i,20.733);
          if(mesh.material===m.seam&&Math.abs(y-coverHeight(22.192))<.0001)position.setY(i,20.764);
        }
      }
      position.needsUpdate=true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
  }
  frame.position.set(pose.x,0,pose.z);frame.rotation.y=pose.angle;
  const roof=group(letter==='A'?roofName:'Bay '+letter+' pressure covers');frame.add(roof);
  // The full-detail export retains the original stock for the Blender build.
  roof.userData.lowProfile=lowProfile;
  const alloy=moving?m.hull.clone():null;
  if(alloy){
    alloy.name='Pressure cover alloys';
    alloy.color.set(0xffffff);
    alloy.vertexColors=true;
  }
  for(const s of [-1,1])for(const row of [0,1]){
    const p=group('Recessed cover '+s+' '+row);
    box(p,m.dark,0,-.119,0,7.534,.23,21.915);
    box(p,m.hull,0,.045,0,7.508,.12,21.83);
    for(let i=-2;i<=2;i++){
      box(p,m.light,0,.118,4.329*i,7.355,.057,4.24);
      box(p,m.seam,0,-.249,4.329*i,7.33,.109,4.206);
      box(p,m.hull,0,-.323,4.329*i,7.06,.078,3.87);
      for(const end of [-1,1])box(p,m.lamp,end*3.033,-.373,4.329*i,.145,.06,2.95);
    }
    for(const end of [-1,1]){
      box(p,m.gold,0,.174,end*8.307,7.51,.057,.469);
      if(row===0)box(p,m.red,-2.583*s,.174,end*1.786,2.22,.057,.317);
    }
    if(row===1)box(p,m.gold,2.015*s,.175,0,.492,.059,16.231);
    const leaf=coverLeaf(p,m,alloy,omitHiddenFaces);
    if(lowProfile)for(const mesh of leaf.children)mesh.geometry.scale(1,coverScale,1);
    roof.add(leaf);
  }
  slideRoof(roof,0);
  return frame;
}
export function slideRoof(roof,t){
  const dip=Math.min(1,t*4),travel=Math.max(0,(t-.25)/.75);
  roof.children.forEach((leaf,i)=>{
    const row=i%2;
    const x=3.7625+row*7.525;
    const y=top-.284-(row ? .744 : 1.481)*dip;
    leaf.position.set((i<2?-1:1)*(x+travel*(19.094-x)),roof.userData.lowProfile?coverHeight(y):y,0);
  });
}
