import * as T from 'three';
import {group,put} from './parts.js';

// Browser coordinates are lateral X, height Y and aft Z. Each wall is
// built with apertures through its entire depth, including the pressure skin.
export function rectangle(x0,x1,y0,y1){
  return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
}

export function rounded(points,radius){
  const corners=points.map(p=>new T.Vector2(...p)),loop=[];
  for(const [i,p] of corners.entries()){
    const incoming=corners[(i+corners.length-1)%corners.length].clone().sub(p).normalize();
    const outgoing=corners[(i+1)%corners.length].clone().sub(p).normalize();
    const half=Math.acos(incoming.dot(outgoing))/2;
    const tangent=radius/Math.tan(half);
    const center=incoming.clone().add(outgoing).normalize().multiplyScalar(radius/Math.sin(half)).add(p);
    const a=incoming.multiplyScalar(tangent).add(p).sub(center);
    const b=outgoing.multiplyScalar(tangent).add(p).sub(center);
    const start=Math.atan2(a.y,a.x);
    const sweep=(Math.atan2(b.y,b.x)-start+2*Math.PI)%(2*Math.PI);
    for(let j=0;j<=4;j++){
      const angle=start+sweep*j/4;
      loop.push([center.x+radius*Math.cos(angle),center.y+radius*Math.sin(angle)]);
    }
  }
  return loop;
}

function capsule(x0,x1,y0,y1){
  const radius=(y1-y0)/2,y=(y0+y1)/2,loop=[];
  for(const [x,start] of [[x1-radius,-Math.PI/2],[x0+radius,Math.PI/2]]){
    for(let j=0;j<=12;j++){
      const a=start+Math.PI*j/12;
      loop.push([x+radius*Math.cos(a),y+radius*Math.sin(a)]);
    }
  }
  return loop;
}

export function chamfered(x,y,width,height,chamfer){
  const [l,r,b,t]=[x-width/2,x+width/2,y-height/2,y+height/2];
  return [[l+chamfer,b],[r-chamfer,b],[r,b+chamfer],[r,t-chamfer],
    [r-chamfer,t],[l+chamfer,t],[l,t-chamfer],[l,b+chamfer]];
}

export function expanded(loop,amount){
  const bounds=new T.Box2().setFromPoints(loop.map(p=>new T.Vector2(...p)));
  const center=bounds.getCenter(new T.Vector2()),size=bounds.getSize(new T.Vector2());
  return loop.map(([x,y])=>[
    center.x+(x-center.x)*(1+2*amount/size.x),
    center.y+(y-center.y)*(1+2*amount/size.y)
  ]);
}

export function molded(g,m,name,outline,holes,map,inside,outside){
  const path=points=>points.map(p=>new T.Vector2(...p));
  const shape=new T.Shape(path(outline));
  shape.holes=holes.map(loop=>new T.Path(path(loop)));
  const geo=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const depth=T.MathUtils.lerp(inside,outside,pos.getZ(i));
    pos.setXYZ(i,...map(pos.getX(i),pos.getY(i),depth));
  }
  geo.computeVertexNormals();
  const part=put(g,geo,m);
  part.name=name;
  return part;
}

function windowWall(g,m,name,outline,windows,map,seat){
  const shell=group(name);
  g.add(shell);
  molded(shell,m.enamel,'Through-cut pressure skin',outline,
    windows.map(loop=>expanded(loop,.045)),map,0,1);
  for(const [i,loop] of windows.entries()){
    const frame=group('Window '+(i+1));
    shell.add(frame);
    // The lip overlaps its seat, the gasket overlaps the lip, and the
    // glass edge enters the gasket. The visible aperture remains the
    // measured inner loop. There is no second pane behind the assembly.
    molded(frame,m.cool,'Window lip',expanded(loop,.057),[expanded(loop,.022)],map,.40,1.014);
    molded(frame,m.charcoal,'Window gasket',expanded(loop,.033),[loop],map,seat-.13,seat+.19);
    molded(frame,m.glass,'Seated glass',expanded(loop,.012),[],map,seat-.025,seat+.025);
  }
  return shell;
}

export const aftSideX=(z,depth=1)=>2.565-.09026*z+.26*depth;
export const aftSideCenters=[9.12,9.92];
export const sternCenters=[-1.008,-.504,0,.504,1.008];
export const foreSideCenter=[-7.718,1.5205];
// Forward stations use the same landing plane for the hatch, oblong and pennants.
export const cheekX=z=>3.095+.068*(z+7)+.087*Math.min(0,z+9.68);

export function aftSideGlazing(g,m,side){
  const windows=aftSideCenters.map(z=>rounded([
    [z-.32,.84],[z+.32,.84],[z+.18,1.84],[z-.32,1.84]
  ],.055));
  const map=(z,y,depth)=>[side*aftSideX(z,depth),y,z];
  return windowWall(g,m,side<0?'Port aft glazing':'Starboard aft glazing',
    rectangle(8.516,10.67,-.025,2.305),windows,map,.61);
}

export function sternGlazing(g,m){
  const panes=sternCenters.map(x=>chamfered(x,1.34,.323,1.006,.036));
  const map=(x,y,depth)=>[x,y,10.486+.289*depth];
  return windowWall(g,m,'Stern glazing',rectangle(-1.79,1.79,.67,2.04),
    panes,map,(10.646-10.486)/.289);
}

export function foreSideGlazing(g,m,side){
  const outline=[[-8.516,.781],[-7.017,.781],[-7.017,2.322],[-7.83,2.176],[-8.516,2.046]];
  const pane=rounded(rectangle(-8.312,-7.124,1.361,1.680),.119);
  const map=(z,y,depth)=>[side*(cheekX(z)-.086*(1-depth)),y,z];
  return windowWall(g,{...m,cool:m.faceplate},
    side<0?'Port fore side glazing':'Starboard fore side glazing',outline,[pane],map,.49);
}

export function serviceFitting(g,m,side){
  const center=-3.442,y=.613;
  const aperture=capsule(center-.685/2,center+.685/2,y-.215/2,y+.215/2);
  const surround=capsule(center-.767/2,center+.767/2,y-.266/2,y+.266/2);
  const map=(z,height,depth)=>[side*(3.146-.08873*(z+4.092)+depth),height,z];
  const name=side<0?'Port short service fitting':'Starboard short service fitting';
  const part=group(name);
  g.add(part);
  molded(part,m.cool,'Service fitting collar',surround,[aperture],map,-.013,.026);
  molded(part,m.glassDark,'Set-back dark service panel',expanded(aperture,.01),[],map,-.008,.008);
  return part;
}

export function inspectionPlate(g,m,side){
  const center=-7.739,y=.613;
  const outline=capsule(center-1.215/2,center+1.215/2,y-.226/2,y+.226/2);
  const map=(z,height,depth)=>[side*(cheekX(z)+depth),height,z];
  return molded(g,m.enamel,'Pale low inspection plate',outline,[],map,-.009,.008);
}
