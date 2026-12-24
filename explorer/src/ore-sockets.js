import {Shape,Path,ExtrudeGeometry,TubeGeometry,LineCurve3,Vector3} from 'three';
import {put} from './parts.js';

// Local XY bulkheads. A true aperture permits inspecting the section
// from behind the plate without a hidden face crossing the duct.
function pierced(parent,m,w,h,depth,u,v,r){
  const shape=new Shape();
  shape.moveTo(-w/2,-h/2);shape.lineTo(w/2,-h/2);
  shape.lineTo(w/2,h/2);shape.lineTo(-w/2,h/2);shape.closePath();
  const bore=new Path();
  bore.absarc(u,v,r,0,Math.PI*2,true);shape.holes.push(bore);
  const geo=new ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16});
  geo.translate(0,0,-depth/2);
  return put(parent,geo,m);
}
function throat(parent,material,a,b,r){
  const run=new LineCurve3(new Vector3(...a),new Vector3(...b));
  return put(parent,new TubeGeometry(run,1,r,32,false),material);
}
function flange(parent,m,outer,bore,length){
  const disc=new Shape();
  disc.absarc(0,0,outer,0,Math.PI*2,false);
  const hole=new Path();
  hole.absarc(0,0,bore,0,Math.PI*2,true);disc.holes.push(hole);
  const geo=new ExtrudeGeometry(disc,{depth:length,bevelEnabled:false,curveSegments:16});
  geo.translate(0,0,-length/2);
  return put(parent,geo,m);
}

export function terminalSocket(g,m,q,z){
  const x=q*3.953;
  const end=pierced(g,m.metal,2.612,3.32,.177,0,1.10-1.65,.565);
  end.position.set(x,1.65,z);end.name='Conveyor takeoff';
  const ring=flange(g,m.bronze,.696,.55,.113);
  ring.position.set(x,1.10,z-.111);
  const socket=throat(g,m.charcoal,[x,1.10,z-.172],[x,1.10,z+.089],.549);
  socket.name='Conveyor mouth';
}

const xWall=9.25,zWall=28.40,axis=23.94,y=8.02;
export function separatorWall(g,m,s){
  const side=pierced(g,m.charcoal,zWall,9.28,.23,zWall/2-axis,y-4.64,.710);
  side.rotation.y=Math.PI/2;side.position.set(s*(xWall-.115),4.64,zWall/2);
  side.name='Perforated ore bulkhead';
}
export function separatorSocket(g,m,s){
  const block=pierced(g,m.bronze,2.04,1.87,.63,0,-.02,.706);
  block.rotation.y=Math.PI/2;block.position.set(s*8.735,8.04,axis);
  const cast=flange(g,m.metal,.873,.670,.348);
  cast.rotation.y=Math.PI/2;cast.position.set(s*8.46,y,axis);cast.name='Feed casting';
  const socket=throat(g,m.charcoal,[s*8.28,y,axis],[s*9.247,y,axis],.668);
  socket.name='Feed lining';
  const rim=flange(g,m.bronze,.838,.668,.086);
  rim.rotation.y=Math.PI/2;rim.position.set(s*9.202,y,axis);
}
