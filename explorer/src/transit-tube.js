import * as T from 'three';
import {box,group,put} from './parts.js';
import {transit as h} from './transit-plan.js';

const count=96;
function circle(shape,radius){
  const p=new T.Path();
  for(let i=0;i<count;i++){
    const a=(i+.5)*Math.PI*2/count;
    const u=Math.cos(a)*radius,v=Math.sin(a)*radius;
    if(i)p.lineTo(u,v);else p.moveTo(u,v);
  }
  p.closePath();
  if(shape)shape.holes.push(p);
  return p.getPoints();
}

// Each inner flat is tangent to the cargo envelope. Measuring between
// opposite vertices instead would steal 7 mm from the clear diameter.
function ring(g,m,name,x,right,r0,r1){
  const outline=new T.Shape(circle(null,r1));
  circle(outline,r0/Math.cos(Math.PI/count));
  const shape=new T.ExtrudeGeometry(outline,{depth:right-x,bevelEnabled:false});
  put(g,shape.rotateY(Math.PI/2),m,x,h.axis).name=name;
}

export function transitTube(m){
  const g=group('Primary transfer barrel');
  ring(g,m.bronze,'Inboard compression collar',h.mouth-.34,h.mouth,h.inner,7.97);
  ring(g,m.metal,'Inspection lip',h.mouth-.47,h.mouth-.34,h.inner,7.32);
  let x=h.mouth;
  for(const center of h.expansion){
    const a=center-.205,b=center+.205;
    ring(g,m.metal,'Transfer cylinder',x,a,h.inner,h.outer);
    ring(g,m.bronze,'Expansion band',a,center-.042,h.inner+.042,h.outer);
    ring(g,m.amber,'Recessed alignment strip',center-.042,center+.042,h.inner+.066,h.outer);
    ring(g,m.bronze,'Return band',center+.042,b,h.inner+.042,h.outer);
    x=b;
  }
  ring(g,m.metal,'Cylinder seat',x,h.shoulder,h.inner,h.outer);
  // The lining seats inside the existing 7.57 m radius hole in the swing
  // panel. The exterior sleeve beyond the closed seal has the full diameter.
  ring(g,m.bronze,'Collar liner',h.shoulder,h.seat,h.inner,7.49);
  for(let i=0;i<32;i++){
    const theta=i*Math.PI/16,mid=7.61;
    const tab=box(g,i%4===0?m.rust:m.charcoal,h.mouth-.36,h.axis+mid*Math.cos(theta),
      mid*Math.sin(theta),.078,.37,i%4===0?.91:.50);
    tab.rotation.x=theta;
    const pin=put(g,new T.CylinderGeometry(.081,.081,.083,8).rotateZ(Math.PI/2),
      m.brass,h.mouth-.43,h.axis+mid*Math.cos(theta),mid*Math.sin(theta));
    pin.name='Collar fastener';
  }
  return g;
}
