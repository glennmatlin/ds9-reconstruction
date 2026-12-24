import {batch,box,group,rad} from './parts.js';
import {placard,stripe} from './promenade-parts.js';
import {areaName,mallPoint,portals} from './promenade-plan.js';
import {locate} from './ring-layout.js';

const radius=83,clear=1.675,edge=2.397,ceiling=3.07;

function pocket(g,m,s,accent){
  const center=s*(clear+edge)/2,width=edge-clear;
  box(g,m.charcoal,s*(edge-.048),1.53,0,.096,3.06,1.32);
  for(const side of [-1,1]){
    const tangent=side*.403;
    box(g,m.rust,center,1.535,tangent,width,ceiling,.496);
    box(g,m.bronze,s*(clear+.08),1.43,side*.286,.16,2.86,.28);
    box(g,m.metal,s*(clear+.13),.404,side*.646,.26,.525,.036);
    stripe(g,m.metal,s*2.244,1.063,s*1.944,2.605,side*.655,.12);
    stripe(g,m.bronze,s*2.281,1.075,s*1.983,2.619,side*.668,.045);
    box(g,accent,s*1.826,1.873,side*.659,.064,1.34,.032);
  }
  // Two nested shutter sections remain visible between the pocket returns.
  for(const side of [-1,1]){
    const x=s*(clear+.084+(side>0?.115:0)),tangent=side*.096;
    box(g,m.charcoal,x+s*.238,1.409,tangent,.476,2.804,.103);
    box(g,m.metal,x,1.407,tangent,.039,2.762,.106);
    box(g,m.bronze,x+s*.211,1.528,tangent-side*.057,.332,1.883,.026);
    for(const y of [.449,.602,2.456])box(g,m.rust,x+s*.159,y,tangent-side*.074,.244,.064,.024);
  }
  box(g,m.metal,center,.097,0,width,.194,.369);
  box(g,m.ink,s*(clear+.039),.126,0,.078,.081,.425);
  box(g,m.bronze,s*(clear+.035),2.954,0,.07,.19,.376);
}

function header(g,m,bearing){
  box(g,m.charcoal,0,2.919,0,2*edge,.302,.793);
  box(g,m.bronze,0,3.073,0,2*edge,.144,1.06);
  for(const side of [-1,1]){
    box(g,m.metal,0,2.825,side*.225,3.57,.108,.138);
    box(g,m.ink,0,2.765,side*.225,3.50,.018,.070);
    for(let i=0;i<9;i++){
      const x=(i-4)*.368;
      box(g,i===4?m.luminous:m.bronze,x,2.725,side*.225,.148,.062,.130);
    }
    const face=group('Arc direction');
    face.rotation.y=side<0?Math.PI:0;
    const t=(bearing-side*.02+360)%360;
    placard(face,m,areaName(t).toUpperCase(),2.36,2.812,.538,side>0?m.teal:m.amber);
    g.add(face);
  }
}

function jambCollision(pose,wall,s){
  const inner=s*(clear+.052),outer=s*(edge-.032);
  const corners=[[inner,-.625],[outer,-.625],[outer,.625],[inner,.625]];
  for(let i=0;i<corners.length;i++){
    wall(...locate(pose,...corners[i]),...locate(pose,...corners[(i+1)%corners.length]),.052);
  }
}

export function deliveryGates(root,m,wall){
  const gates=group('Delivery sector gates');
  for(const [index,bearing] of portals.entries()){
    const arch=group('Delivery sector gate '+(index+1));
    const [x,z]=mallPoint(bearing,radius);
    const pose={x,z,angle:-bearing*rad-Math.PI/2};
    for(const s of [-1,1]){
      pocket(arch,m,s,index===1?m.teal:m.amber);
      jambCollision(pose,wall,s);
    }
    header(arch,m,bearing);
    const model=batch(arch);
    model.position.set(x,0,z);
    model.rotation.y=pose.angle;
    gates.add(model);
  }
  root.add(gates);
  return gates;
}
