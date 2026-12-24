import * as T from 'three';
import {shaft} from './stack-lift.js';
import {box,group,put} from './parts.js';
import {deck,locate,relative} from './ring-layout.js';
import {floors,depth,housingLines,panes,pads,planIndex} from './housing-plan.js';
import {galleries} from './courts.js';
import {place,transitCar} from './express.js';
import {skinPoint,halfWidth,halfHeight} from './residential-skin.js';
import {addAddress} from './door-number.js';
import {flatShell} from './flat-shell.js';
import {personnelPad} from './personnel-pad.js';

// Join the rectangular wall opening to the curved window, even across the
// change in hull slope at ±10 m. Work in each room's own coordinates.
function reveal(p){
  const {side,theta,y,u,room}=p;
  const a=y-halfHeight,b=y+halfHeight;
  const face=(s,h)=>{const [x,,z]=skinPoint(side,theta,s*side*halfWidth,h);
    const [dx,d]=relative(room.pose,[x,z]);
    return [dx,h-room.y,d];};
  const wall=(s,h)=>[u+s*1.08,1.64+(h-y)*.94/halfHeight,depth];
  const geometry=[];
  const plate=(a,b,c,d)=>geometry.push(...a,...b,...c,...a,...c,...d);
  const marks=[a,...[-10,10].filter(h=>h>a&&h<b),b];
  for(let i=1;i<marks.length;i++)for(const sign of [-1,1]){
    const lo=marks[i-1],hi=marks[i];
    plate(wall(sign,lo),face(sign,lo),face(sign,hi),wall(sign,hi));
  }
  for(const h of [a,b])plate(wall(-1,h),wall(1,h),face(1,h),face(-1,h));
  return geometry;
}
function sill(g,m,windows){
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(windows.flatMap(reveal),3));
  surface.computeVertexNormals();surface.computeBoundingSphere();
  surface.setIndex(Array.from({length:surface.attributes.position.count},(_,i)=>i));
  put(g,surface,m.bronze).name='Window returns';
}
function anchor(group,site){
  return place(group,{...site.pose,y:0});
}
function colliders(fn,room,edges){
  for(const [u,v,x,z,r] of edges)fn(...locate(room.pose,u,v),...locate(room.pose,x,z),r);
}

export function housing(network,m,walls,roomDoors){
  const root=group('Habitat residences'),apartments=[],wings=[];
  network.add(root);
  const plans=[false,true].flatMap(byWindow=>[false,true].map(large=>flatShell(m,large,byWindow)));
  const pad=personnelPad(m);
  const windows=new Map();
  for(const p of panes){
    if(!windows.has(p.room))windows.set(p.room,[]);
    windows.get(p.room).push(p);
  }
  for(const area of floors){
    const g=group('Habitat Level '+area.number);
    g.position.y=area.y-deck;root.add(g);
    const corridor=group('Circulation '+area.number);
    g.add(corridor);wings.push({corridor,area});
    galleries(corridor,m,walls[area.level],area);
    for(const room of area.plots){
      const plan=plans[planIndex(room)],unit=anchor(group(room.id),room);
      const fit=plan.mesh.clone();
      unit.add(fit);g.add(unit);
      colliders(walls[area.level],room,plan.walls);
      sill(unit,m,windows.get(room));
      addAddress(unit,m,room.id);
      const door=plan.door(unit,room);
      roomDoors.push(door);
      apartments.push({unit,room,fit});
    }
    for(const site of pads.filter(p=>p.level===area.level)){
      const chamber=anchor(pad.mesh.clone(),site);
      chamber.name=site.id;corridor.add(chamber);
      box(chamber,m.charcoal,0,3.22,-.012,3.12,.145,.098);
      box(chamber,m.deck,0,-.077,-.012,3.12,.15,.098);
      colliders(walls[area.level],site,pad.walls);
    }
  }
  const cars=housingLines.map(line=>{
    root.add(shaft(m,line,floors));
    return transitCar(root,m,line,s=>walls[s.level]);
  });
  return {root,cars,apartments,wings,plans,pad};
}

export function housingVisibility(housing){
  const projection=new T.Matrix4(),view=new T.Frustum();
  const units=housing.apartments.map(({unit,room})=>{
    const [x,z]=locate(room.pose,0,depth/2);
    const sphere=new T.Sphere(new T.Vector3(x,room.y+(housing.root.userData?.rise??0)+1.6,z),11.48);
    return {unit,sphere};
  });
  return camera=>{
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const eye=camera.position;
    for(const {unit,sphere} of units){
      unit.visible=sphere.center.distanceToSquared(eye)<95**2&&view.intersectsSphere(sphere);
    }
    for(const {area,corridor} of housing.wings){
      corridor.visible=Math.abs(eye.y-area.y-1.6-
        (housing.root.userData?.rise??0)-(corridor.userData?.rise??0))<2.18;
    }
  };
}
