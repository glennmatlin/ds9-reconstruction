import * as T from 'three';
import {box,put} from './parts.js';

const upholstery=new T.MeshStandardMaterial({
  name:'Classroom charcoal upholstery',color:0x25272a,roughness:.90,
});
const graphite=new T.MeshStandardMaterial({
  name:'Classroom black pedestal',color:0x202126,metalness:.21,roughness:.62,
});
const bodyStone=new T.MeshStandardMaterial({
  name:'Classroom pale warm-grey housing',color:0xbcb4a9,roughness:.69,metalness:.12,
});
const stoneInset=new T.MeshStandardMaterial({
  name:'Classroom parchment work surface',color:0xd1c9ba,roughness:.84,
});
const copper=new T.MeshStandardMaterial({
  name:'Classroom copper identity plaque',color:0x9d674f,roughness:.57,metalness:.48,
});

function octagon(width,depth,cut){
  const x=width/2,z=depth/2;
  return [[-x,-z+cut],[-x+cut,-z],[x-cut,-z],[x,-z+cut],
    [x,z-cut],[x-cut,z],[-x+cut,z],[-x,z-cut]];
}

function turning(g,m,shape,x,z,steps=16,aspect=1){
  const geo=new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),steps);
  const o=put(g,geo,m,x,0,z);
  o.scale.z=aspect;
}

function bevelPlate(g,m,shape,x,y,z,depth,bevel=.008){
  const geo=new T.ExtrudeGeometry(new T.Shape(shape.map(([u,v])=>new T.Vector2(u,v))),{
    depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,
  });
  return put(g,geo,m,x,y,z);
}

function bevelBlock(g,m,y,centerZ,w,d,depth,tilt){
  const top=octagon(w,d,.052);
  const rings=[
    [y,w-.032,d-.038],
    [y+.023,w,d],
    [y+depth-.027,w,d],
    [y+depth,w-.041,d-.053],
  ];
  const p=[],ids=[];
  for(const [height,rw,rd] of rings){
    top.forEach(([x,z])=>p.push(x*rw/w,height-z*tilt,z*rd/d+centerZ));
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    for(let r=0;r<3;r++){
      const a=r*8+i,b=r*8+j;
      ids.push(a,b+8,b,a,a+8,b+8);
    }
  }
  for(let i=1;i<7;i++)ids.push(0,i,i+1,24,25+i,24+i);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setIndex(ids);
  const flat=geometry.toNonIndexed();
  flat.computeVertexNormals();
  return put(g,flat,m,0,0,0);
}

function chair(g,m){
  const center=.195;
  turning(g,graphite,[[0,0],[.267,0],[.291,.018],[.283,.035],[.147,.047],[.116,.062],
    [.072,.109],[.069,.306],[.094,.343],[.140,.36],[.140,.385],[0,.385]],0,center,16);
  turning(g,m.charcoal,[[0,.381],[.227,.381],[.257,.405],[.262,.447],[.239,.465],[0,.465]],
    0,center,16,1.10);
  turning(g,upholstery,[[0,.462],[.238,.462],[.255,.478],[.258,.496],[.246,.514],
    [.211,.527],[.095,.533],[0,.534]],0,center-.004,16,1.07);
  for(const sign of [-1,1]){
    box(g,graphite,sign*.166,.554,.365,.054,.237,.062).rotation.x=.21;
  }
  const back=[
    [-.224,-.105],[-.253,-.077],[-.266,.001],[-.247,.076],[-.188,.119],
    [-.09,.141],[.09,.141],[.188,.119],[.247,.076],[.266,.001],
    [.253,-.077],[.224,-.105],[.13,-.12],[-.13,-.12],
  ];
  const frame=bevelPlate(g,graphite,back,0,.754,.380,.063,.018);
  frame.rotation.x=.10;
  const pad=bevelPlate(g,upholstery,back.map(([x,y])=>[x*.93,y*.94]),0,.751,.347,.044,.025);
  pad.rotation.x=.10;
}

function desktop(g,m){
  const grain=.219;
  bevelBlock(g,bodyStone,.652,-.279,.813,.406,.246,grain);
  bevelBlock(g,stoneInset,.895,-.279,.747,.335,.018,grain);
  bevelPlate(g,m.trim,octagon(.712,.145,.027),0,.786,-.490,.017,.006);
  const plaque=box(g,copper,-.222,.814,-.500,.108,.041,.006);
  plaque.name='Copper identity plaque';
  for(const x of [-.259,-.186])box(g,m.charcoal,x,.815,-.504,.008,.008,.002);
  box(g,m.charcoal,0,.644,-.17,.701,.044,.114).rotation.x=-.031;
  // One off-axis arm takes the desk load back to the central seat assembly.
  const cantilever=[[-.237,.658],[-.165,.704],[-.067,.673],[.070,.491],
    [.215,.396],[.179,.333],[.091,.335],[-.019,.401],[-.134,.501]];
  const fork=bevelPlate(g,m.metal,cantilever,.282,0,0,.095,.011);
  fork.rotation.y=-Math.PI/2;
  box(g,graphite,.152,.358,.152,.235,.056,.104);
  box(g,bodyStone,.334,.550,-.103,.11,.072,.088).rotation.x=.49;
}

export function schoolDesk(m){
  const unit=new T.Group();
  unit.name='School console and pedestal seat';
  chair(unit,m);
  desktop(unit,m);
  return unit;
}
