import {Box3,BufferGeometry,Float32BufferAttribute,Matrix4,Mesh,Vector3} from 'three';
import {box,group,put,rad} from './parts.js';
import {cutApertures} from './windows.js';

const radius=260.56;
// Stand clear of both the launch bypasses and the lower-deck crossways.
export const lifeboatBanks=[0,120,240].flatMap(t=>[t+20.5,t+77.5]).map(theta=>{
  const angle=theta*rad;
  return {theta,pose:{x:radius*Math.cos(angle),z:-radius*Math.sin(angle),angle}};
});
export const lifeboatOffsets=[-2.60,2.60];
export const wellHalf=2.15;
const cutHalf=2.192, skinBottom=-22.11, backedTop=-19.90;
const bottom=-21.81, top=-19.982;
const doorDepth=-21.07;
const mouthOuter=2.36, mouthTop=bottom+.105, seatTop=-20.65;
const square=h=>[[-h,-h],[h,-h],[h,h],[-h,h]];

function transform({x,z,angle}){
  return new Matrix4().makeRotationY(angle).setPosition(x,0,z);
}

export function cutLifeboatWells(skin){
  skin.updateWorldMatrix(true,true);
  const flip=new Matrix4().makeRotationX(Math.PI/2);
  for(const {pose} of lifeboatBanks){
    const world=transform(pose), cutFrame=flip.clone().multiply(world.clone().invert());
    const band=lifeboatOffsets[1]+cutHalf;
    const area=new Box3(new Vector3(-cutHalf,skinBottom,-band),
      new Vector3(cutHalf,backedTop,band)).applyMatrix4(world);
    const specs=lifeboatOffsets.map(z=>({angle:0,deck:0,datum:0,
      outline:square(cutHalf).map(([u,t])=>[u,t-z]),depth:[skinBottom,backedTop]}));
    skin.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      if(!mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).intersectsBox(area))return;
      const local=cutFrame.clone().multiply(mesh.matrixWorld);
      const geometry=mesh.geometry.clone().applyMatrix4(local);
      const piece=new Mesh(geometry,mesh.material);
      const before=geometry.attributes.position;
      cutApertures({children:[piece]},specs);
      if(geometry.attributes.position!==before)mesh.geometry=geometry.applyMatrix4(local.invert());
    });
  }
}

function lap(g,m,name,rings){
  const vertices=rings.flatMap(([shape,y])=>shape.flatMap(([x,z])=>[x,y,z]));
  const indices=[];
  for(let row=1;row<rings.length;row++)for(let j=0;j<4;j++){
    const a=4*(row-1)+j,b=4*(row-1)+(j+1)%4;
    indices.push(a,b,b+4,b+4,a+4,a);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  put(g,geometry,m).name=name;
}

function well(m,seated){
  const g=group('Lined lifeboat tube');
  const inner=square(wellHalf);
  lap(g,m.dark,'Lower wall liner',[[inner,top],[inner,bottom+.14]]);
  lap(g,m.bronze,'Recessed mouth return',[[inner,bottom+.14],
    [square(2.214),bottom],[square(2.321),bottom],[square(mouthOuter),mouthTop]]);
  // Continue the hidden outer return to the solid -20.70 m cap. Keep the
  // visible bevel and its original normals in the separate mouth mesh.
  if(seated)lap(g,m.bronze,'Hidden well attachment return',[
    [square(mouthOuter),mouthTop],[square(mouthOuter),seatTop]]);
  // The door plates share a continuous pressure backing. The narrow
  // recessed stripe between their faces reads as the closed joint.
  box(g,m.seam,0,doorDepth+.091,0,2*wellHalf,.242,2*wellHalf).name='Closed pressure backing';
  for(const s of [-1,1]){
    const x=s*1.078;
    box(g,m.hull,x,doorDepth-.026,0,2.091,.14,4.196).name='Closed lifeboat door leaf';
    box(g,m.dark,x,doorDepth-.102,0,.109,.022,3.40).name='Inset strengthening rib';
    for(const d of [-1.51,1.51]){
      box(g,m.bronze,s*1.77,doorDepth-.113,d,.247,.053,.435).name='Dog casing';
    }
  }
  return g;
}

export function addLifeboatWells(skin,m,{seated=false}={}){
  const banks=group('Habitat lifeboat wells'), template=well(m,seated);
  for(const [i,{pose}] of lifeboatBanks.entries()){
    const bank=group('Lifeboat bank '+(i+1));
    bank.rotation.y=pose.angle;
    bank.position.set(pose.x,0,pose.z);
    for(const z of lifeboatOffsets){
      const tube=template.clone();
      tube.position.z=z;
      bank.add(tube);
    }
    banks.add(bank);
  }
  skin.add(banks);
  return banks;
}
