import {Box3,BufferGeometry,Float32BufferAttribute,Matrix4,Mesh,Vector3} from 'three';
import {box,group,put,rad} from './parts.js';
import {cutApertures} from './windows.js';

// The general elevation shows five craft together. Fit three rows under
// the docking belt on pressure lands inboard of both machinery courses.
export const escapeOffsets=[-7.10,-3.55,0,3.55,7.10];
export const escapeHalf=1.65;
const long=escapeOffsets.at(-1)+escapeHalf;
const radius=661.0;
export const escapeBanks=[20.2,140.2,260.2].map(theta=>{
  const angle=theta*rad;
  return {theta,pose:{x:radius*Math.cos(angle),z:-radius*Math.sin(angle),angle}};
});

const upper=-19.832,lower=-29.795,closed=-27.58;
const openX=1.705,openZ=long+.055,cutTop=-19.355,cutBottom=-29.73;
const rectangle=(x,z)=>[[-x,-z],[x,-z],[x,z],[-x,z]];

// The underside openings also interrupt two chords below the upper sill.
// Rim drawing angles increase toward +Z, opposite the boarding datum.
export function crossesEscapeBank(a,b){
  const width=Math.atan2(openZ,radius-openX);
  return escapeBanks.some(({theta})=>{
    const center=(360-theta)*rad;
    return a<center+width&&b>center-width;
  });
}

function basis({x,z,angle}){
  return new Matrix4().makeRotationY(angle).setPosition(x,0,z);
}

function trimSkin(root){
  root.updateWorldMatrix(true,true);
  const up=new Matrix4().makeRotationX(Math.PI/2);
  // Remove one opening per row and rebuild its intermediate pressure
  // webs below. This keeps the trim and skin at their original joints.
  const specs=[{angle:0,deck:0,datum:0,outline:rectangle(openX,openZ),depth:[cutBottom,cutTop]}];
  for(const {pose} of escapeBanks){
    const world=basis(pose),inverse=up.clone().multiply(world.clone().invert());
    const box=new Box3(new Vector3(-openX,cutBottom,-openZ),
      new Vector3(openX,cutTop,openZ)).applyMatrix4(world);
    root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      if(!mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).intersectsBox(box))return;
      const local=inverse.clone().multiply(mesh.matrixWorld);
      const g=mesh.geometry.clone().applyMatrix4(local);
      const before=g.attributes.position;
      cutApertures({children:[new Mesh(g,mesh.material)]},specs);
      if(g.attributes.position!==before)mesh.geometry=g.applyMatrix4(local.invert());
    });
  }
}

function shell(g,m,name,rows){
  const pos=rows.flatMap(([x,z,y])=>rectangle(x,z).flatMap(([u,t])=>[u,y,t])),index=[];
  for(let row=1;row<rows.length;row++)for(let j=0;j<4;j++){
    const a=4*(row-1)+j,b=4*(row-1)+(j+1)%4;
    index.push(a,b,b+4,b+4,a+4,a);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
  geometry.setIndex(index);geometry.computeVertexNormals();
  put(g,geometry,m).name=name;
}

function leaves(g,m){
  const pos=[],idx=[];
  for(const t of escapeOffsets)for(const s of [-1,1]){
    const a=s*1.585,b=s*.032;
    const e=pos.length/3;
    pos.push(a,closed,t-1.584,b,closed,t-1.584,b,closed,t+1.584,a,closed,t+1.584);
    if(s<0)idx.push(e,e+1,e+2,e,e+2,e+3);
    else idx.push(e,e+2,e+1,e,e+3,e+2);
  }
  const panels=new BufferGeometry();
  panels.setAttribute('position',new Float32BufferAttribute(pos,3));
  panels.setIndex(idx);panels.computeVertexNormals();
  put(g,panels,m).name='Ten closed pressure leaves';
}

function row(m){
  const g=group('ASRV launch tubes');
  shell(g,m.dark,'Continuous pressure liners',[
    [1.755,long+.105,upper],[escapeHalf,long,upper],
    [escapeHalf,long,lower+.124],[1.755,long+.105,lower+.124],
    [1.755,long+.105,upper]
  ]);
  shell(g,m.bronze,'Raised armored mouth',[
    [escapeHalf,long,lower+.176],[escapeHalf,long,lower+.056],
    [1.705,long+.055,lower],[1.774,long+.124,lower],[1.818,long+.168,lower+.104]
  ]);
  for(let i=1;i<escapeOffsets.length;i++){
    const t=(escapeOffsets[i-1]+escapeOffsets[i])/2;
    const span=upper-lower;
    box(g,m.dark,0,lower+span/2,t,2*escapeHalf,span,.25).name='Solid inter-tube web';
  }
  box(g,m.seam,0,closed+.110,0,2*escapeHalf,.176,2*long).name='Closed pressure backing';
  leaves(g,m.hull);
  return g;
}

export function fitDockingEscape(root,m){
  trimSkin(root);
  const template=row(m),assembly=group('Docking Ring escape tubes');
  for(const [i,{pose}] of escapeBanks.entries()){
    const fitted=template.clone();
    fitted.name='ASRV bank '+(i+1);
    fitted.rotation.y=pose.angle;
    fitted.position.set(pose.x,0,pose.z);
    assembly.add(fitted);
  }
  root.add(assembly);
  return assembly;
}
