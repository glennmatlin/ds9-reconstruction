import * as T from 'three';
import {group,put,box} from './parts.js';
import {letters} from './fronts.js';

export function panel(g,name,a,b){
  const part=group(name);
  part.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);
  part.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
  g.add(part);
  return [part,Math.hypot(b[0]-a[0],b[1]-a[1])];
}
export function strut(g,m,a,b,y,h,d){
  const bar=box(g,m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1])+.004,h,d);
  bar.rotation.y=Math.atan2(a[1]-b[1],b[0]-a[0]);
  return bar;
}
export function face(g,m,poly,z,d=0){
  const shape=new T.Shape(poly.map(([x,y])=>new T.Vector2(x,y)));
  const geo=d?new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false}):new T.ShapeGeometry(shape);
  return put(g,geo,m,0,0,z);
}
export function stripe(g,m,x1,y1,x2,y2,z,w=.042){
  const part=box(g,m,(x1+x2)*.5,(y1+y2)*.5,z,Math.hypot(x1-x2,y1-y2),w,.024);
  part.rotation.z=Math.atan2(y2-y1,x2-x1);
}
export function placard(g,m,title,w,y,z,lens=m.luminous){
  box(g,m.bronze,0,y,z,w,.48,.063);
  box(g,m.glassDark,0,y,z+.04,w-.062,.385,.046);
  for(const s of [-1,1])box(g,lens,s*(w/2-.095),y,z+.078,.043,.185,.015);
  letters(g,title,m.luminous,w-.35,y,.182,z+.068);
}
