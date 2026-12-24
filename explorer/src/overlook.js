import * as T from 'three';
import {frame,galleryHeight} from './transport.js';
import {halls} from './promenade-plan.js';
import {locate,deck} from './ring-layout.js';
import {landings} from './hangar-layout.js';
import {bayUpper,upperY} from './bay-plan.js';
import {danube,sill} from './runabout.js';

const bay=halls[2];
export const watchStop={
  name:'Bay overlook',point:locate(bay,.655,3.86),
  yaw:bay.angle+Math.PI-.13,pitch:-.155
};

// Both the walking stop and the long lens use the same eye point. Sight
// lines pass through the actual inner lip, flared return and exterior pane.
const [x,z]=watchStop.point;
const eye=new T.Vector3(x,frame.deck+galleryHeight+1.64,frame.radius+z)
  .applyAxisAngle(new T.Vector3(0,1,0),frame.angle);
const target=new T.Vector3();
const cutHeight=9.45;
const lookoutPoint=[0,-14.42];
const eyeAt=([x,z],y)=>new T.Vector3(x,y,z);
const offsets=[-danube.length/2,danube.length/2].flatMap(x=>
  [-danube.beam/2,danube.beam/2].flatMap(z=>[-sill,danube.height-sill].map(y=>eyeAt([x,z],y))));
const axis=new T.Vector3(0,1,0);
const viewpoints=Object.fromEntries(landings.filter(({letter})=>letter==='B'||letter==='D').map(({letter,pose})=>{
  const point=locate(pose,...lookoutPoint);
  const gallery=eyeAt(point,deck+upperY+1.64);
  const exterior=eyeAt(locate(pose,-13.82,-9.52),34.60);
  const heading=Math.atan2(point[0]-pose.x,point[1]-pose.z);
  const stop={name:'Bay '+letter+' flight overlook',point,yaw:heading,pitch:-.36,level:bayUpper,section:'Runabouts'};
  return [letter,{stop,gallery,exterior,corners:offsets.map(p=>p.clone().applyAxisAngle(axis,pose.angle))}];
}));

export const fleetWatchStops=Object.values(viewpoints).map(({stop})=>stop);
export function watchLocation(letter,y,elevation={}){
  if(!Object.hasOwn(viewpoints,letter))return 'Exchange window';
  return 'Bay '+letter+(y-(elevation.habitat??0)<cutHeight?' gallery':' exterior');
}

const probe=new T.Vector3();
function fleetTransfer(camera,craft,view,height){
  const bayY=craft.y-height,inside=bayY<cutHeight;
  camera.position.copy(inside?view.gallery:view.exterior).y+=height;
  target.copy(craft).y+=1.44;
  camera.lookAt(target);
  camera.updateMatrixWorld();

  // Once the covers are open, cut above the aperture before the rising
  // elevator masks the gallery view. The reverse transfer uses the same cut.
  const shortest=Math.min(1,camera.aspect);
  const distant=T.MathUtils.smoothstep(bayY,53,65);
  const pullback=T.MathUtils.smoothstep(bayY,35,148);
  const context=inside?.33:1.34*Math.pow(.129/1.34,pullback);
  let fit=0;
  if(distant<1){
    // The craft is still aligned to the launch bay. Use its actual
    // proportions for the nearby shot instead of a spherical portrait crop.
    for(const offset of view.corners){
      probe.copy(craft).add(offset).applyMatrix4(camera.matrixWorldInverse);
      const depth=-probe.z;
      fit=Math.max(fit,Math.abs(probe.x)/(depth*camera.aspect*.91),Math.abs(probe.y)/(depth*.91));
    }
  }
  if(distant>0){
    const distance=camera.position.distanceTo(target);
    const field=T.MathUtils.lerp(.206,.129,T.MathUtils.smoothstep(bayY,65,148));
    const flightFit=Math.max(field,14.6/(.87*Math.sqrt(distance**2-14.6**2)))/shortest;
    fit=T.MathUtils.lerp(fit,flightFit,distant);
  }
  camera.zoom=Math.tan(camera.fov*Math.PI/360)/Math.max(fit,context/shortest);
  camera.updateProjectionMatrix();
}

export function watchTransfer(camera,craft,letter='A',elevation={}){
  const height=elevation.habitat??0;
  if(Object.hasOwn(viewpoints,letter)){
    fleetTransfer(camera,craft,viewpoints[letter],height);
    return;
  }
  camera.position.copy(eye).y+=elevation.core??0;
  target.copy(craft);
  target.y=Math.max(25.5+height,craft.y+1.8);
  camera.lookAt(target);
  // Let the port frame establish the location before following the ship.
  const fraction=T.MathUtils.smoothstep(craft.y-height,6,28);
  const field=T.MathUtils.lerp(42,18,fraction);
  const vertical=field/Math.min(1,Math.max(.49,camera.aspect));
  camera.zoom=Math.tan(camera.fov*Math.PI/360)/Math.tan(vertical*Math.PI/360);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
