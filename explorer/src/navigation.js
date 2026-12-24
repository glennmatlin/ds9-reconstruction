import {socketFront} from './port-layout.js';
import {armHeight} from './elevations.js';
import {primary} from './primary-plan.js';
import {bayPitch} from './five-bay.js';
import * as T from 'three';
import {frame} from './walk.js';
import {locateHousing} from './housing-plan.js';
import {freightAt} from './freight-plan.js';
import {bayAt} from './hangar-layout.js';
import {home,family,locate,axis,relative} from './ring-layout.js';
import {rad} from './parts.js';
import {jambs} from './windows.js';
const vec=(...a)=>new T.Vector3(...a);
const clamp=T.MathUtils.clamp;

const far=18000;

// Keep the depth buffer precise on long shots. The station fits in a 900 m
// sphere, so outside it only a small fraction of the gap is clipped.
export const hullNear=(eye,minimum)=>clamp((eye.length()-900)/40,minimum,100);
const origin=[0,0,0];

export const details=[
  ['Primary port',[primary.face+121.2,5,12],[primary.face,1.92,0]],
  ['Auxiliary berth',[16,12,-784],[0,1.92,-socketFront]],
  ['Dorsal machinery',[628.8,251,617.2],[492.8,17.6,483.7]],
  ['Ventral machinery',[487.37,-117,622.79],[456.04,-13,531.06]],
  ['Crossover shoulder',[462,186,156],[557,30,0]],
  ['Pylon control deck',[262,403,55],[336,454,0]],
  ['Promenade windows',[119,59,90],[98.5,51.2,71.6]],
  ['Ops well',[133,176,27],[25,77,10]],
  ['Habitat junction',[-163,133,123],[-213,7,3]],
  ['Inner shoulder',[59,25,165],[-31,4,225]],
  ['Inboard recesses',[277,-122,649],[220,-26.3,638]],
  ['Reactor columns',[254,-184,99],[0,-110,0]],
  ['Central drum',[135,-110,19],[21,-102,0]],
  ['Reactor grilles',[103,-264,61],[11,-159,7]],
  ['Habitat fins',[459,27,-255],[139.50,0,-241.62]],
  ['Sensor pallets',[422,294,-351],[464,351,0]],
  ['Crossover saddle',[435,86,-105],[258,20,0]],
  ['Gallery tower',[178,122,64],[63,66,23]],
  ['Pylon root',[974,132,-118],[675,76,0]],
  ['Port shoulders',[primary.face+178.2,3.38,0],[primary.face,1.92,0]],
  ['Ops crown',[-158,194,71],[0,124,0]],
  ['Crossover keel',[528,-278,-267],[414,-15,0]],
  ['Rim grilles',[522.7,29,622.2],[514,.8,508.5]],
  ['Pylon coupling',[224,470,-30],[286,472,0]],
];

export const views=[
  [[540,833,2160],origin],
  [[99,182,185],[0,85,0]],
  [[193,78,108],[98.7,51,71.71]],
  [[-39,98,338],[0,18,260.56]],
  [[800,98,337],[652,0,193]],
  [[221,356,949],[535,240,0]],
  [[208,-254,259],[0,-136,0]],
  [[0,2400,0],origin,1790],
  [[-2000,0,0],origin,1380],
  ...details.map(([,eye,aim])=>[eye,aim])
];

export function navigation(model){
  const levels=model.userData?.elevation;
  const heightFor=(x,z)=>{
    if(!levels)return 0;
    const r=Math.hypot(x,z);
    if(r<=148)return levels.core;
    if(r<=310)return levels.habitat;
    return armHeight(x,z);
  };
  const perspective=new T.PerspectiveCamera(38,1,0.23,far);
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0.1,far);
  const center=vec(), sphere=new T.Spherical();
  const caster=new T.Raycaster();
  const delta=vec(), local=vec(), flatRight=vec(),up=vec(0,1,0);
  const look=new T.Euler(0,0,0,'YXZ');
  let camera=perspective, aspect=1, range=0, flying=false, active=0, span=1;
  let boost=false,precision=false,flightLens=62;
  function project(){
    if(camera===ortho){
      const h=span/2;
      Object.assign(ortho,{left:-aspect*h,right:aspect*h,top:h,bottom:-h});
    }else{
      camera.aspect=aspect;
      camera.fov=flying?flightLens:38;
      camera.near=hullNear(camera.position,flying?0.14:clamp(range/2400,0.06,1.1));
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function aim(){
    camera.position.setFromSpherical(sphere).add(center);
    camera.lookAt(center);
    range=sphere.radius;
    project();
  }
  function jump(index){
    active=index;
    flying=false;
    const [position,target,orthographic]=views[index];
    camera=orthographic?ortho:perspective;
    center.fromArray(target);
    const offset=vec(...position).sub(center);
    if(!orthographic&&target!==origin&&Math.abs(target[1])<200)center.y+=heightFor(center.x,center.z);
    if(!orthographic){
      const minWidth=index===0?1.07:1.03;
      offset.multiplyScalar(Math.max(1,minWidth/aspect));
    }
    camera.up.set(0,1,0);
    camera.position.copy(center).add(offset);
    range=offset.length();
    if(orthographic){
      span=Math.max(orthographic,1730/aspect);
      if(index===7) camera.up.set(0,0,-1);
    }
    sphere.setFromVector3(offset);
    camera.lookAt(center);
    project();
  }
  function flyFrom(shot,lens){
    camera=perspective;
    camera.position.copy(shot.position);
    camera.quaternion.copy(shot.quaternion);
    camera.up.set(0,1,0);
    look.setFromQuaternion(camera.quaternion);
    active=-1;flying=true;flightLens=lens;
    project();
  }
  function mode(free){
    if(camera===ortho)jump(0);
    if(flying===free)return;
    flying=free;
    flightLens=62;
    if(flying) {
      look.setFromQuaternion(camera.quaternion);
      active=-1;
    }else {
      // Pivot on the hull in front of the visitor when possible.
      const hit=pick(0,0);
      range=hit?.point.distanceTo(camera.position)??clamp(camera.position.length(),50,3000);
      camera.getWorldDirection(center).multiplyScalar(range).add(camera.position);
      sphere.setFromVector3(delta.copy(camera.position).sub(center));
    }
    project();
  }
  function nearRings([x,z],level=4){
    camera=perspective;
    const point=[x,z],dock=bayAt(point),r=Math.hypot(x,z);
    const bearing=Math.atan2(-z,x)/rad;
    const view=(pose,a,h,b,u,k,v)=>{
      const [px,pz]=locate(pose,a,b),[cx,cz]=locate(pose,u,v);
      const rise=heightFor(x,z);
      camera.position.set(px,h+rise,pz);center.set(cx,k+rise,cz);
    };
    const frontage=[home,family].find(pose=>{
      const [u,v]=relative(pose,point);
      return Math.abs(u)<11&&v>=-5&&v<=15;
    });
    const hold=freightAt(point);
    const flat=locateHousing(level,point);
    if(flat?.side)view(flat.pose,1.8,flat.y+3.8,23.4,0,flat.y+1.64,14.8);
    else if(hold?.kind==='ventral')view(hold.pose,12,-72,23,0,-28,14.9);
    else if(hold?.kind==='four')view(hold.pose,7,12.2,52,0,8.1,35);
    else if(dock)view(dock.pose,-35,61,22,0,23,0);
    else if(frontage)view(frontage,4,4.12,29,0,2.2,15);
    else if(r>640){
      const theta=30*Math.round(bearing/30);
      view(axis(theta),764,24,33,theta%120===0?primary.face:socketFront,1.92,0);
    }else if(r>612)view(axis(bearing),778,98,45,654,0,0);
    else if(r<=138)view(axis(bearing),215,125,68,108,15,0);
    else if(r>=228&&r<=308)view(axis(bearing),343,54,27,272,0,0);
    else view(axis(bearing),r+13,75,-26,r,8,0);
    camera.lookAt(center);
    range=camera.position.distanceTo(center);
    flying=false;mode(true);
  }
  function besideDeck(area,[x,z]){
    camera=perspective;
    const [a,b]=locate(area.tip.axis,area.center-32,118);
    camera.position.set(a,area.y+32,b);
    center.set(x,area.y+1.64,z);
    camera.lookAt(center);range=camera.position.distanceTo(center);
    flying=false;mode(true);
  }
  function besideTip(stop){
    camera=perspective;
    const [x,z]=locate(stop.axis,226,51);
    const [u,v]=locate(stop.axis,289,0);
    camera.position.set(x,stop.sign*447,z);
    center.set(u,stop.sign*469.5,v);
    camera.lookAt(center);
    range=camera.position.distanceTo(center);
    flying=false;mode(true);
  }
  function wardView(x){
    camera=perspective;
    const port=bayPitch*clamp(Math.round(x/bayPitch),-2,2);
    const at=(u,h,d)=>vec(u,h+(levels?.core??0),d).applyAxisAngle(up,frame.angle);
    camera.position.copy(at(port+2.20,29.58,154.13));
    center.copy(at(port,28.45,142.9));
    camera.lookAt(center);
    range=camera.position.distanceTo(center);
    flying=false;mode(true);
  }
  function outside(x,orientation=0){
    // Fly from just beyond the nearest window, looking back at the deck.
    const pane=jambs.reduce((a,b)=>Math.abs(a-x)<Math.abs(b-x)?a:b);
    const at=(x,h,z)=>vec(x,frame.deck+h+(levels?.core??0),frame.radius+z).applyAxisAngle(up,frame.angle+orientation);
    camera=perspective;
    camera.position.copy(at(pane+4,7.5,23));
    center.copy(at(pane,5.04,5.57));
    camera.lookAt(center);
    range=camera.position.distanceTo(center);
    flying=false;
    mode(true);
  }
  function turn(x,y){
    if(camera===ortho){
      center.addScaledVector(flatRight.setFromMatrixColumn(camera.matrixWorld,0),-x*span);
      center.addScaledVector(delta.setFromMatrixColumn(camera.matrixWorld,1),y*span);
      camera.position.copy(center).add(vec(...views[active][0]));
    }else if(flying){
      look.y-=x*2.2;
      look.x=clamp(look.x-y*2.2,-1.565,1.565);
      camera.quaternion.setFromEuler(look);
    }else{
      sphere.theta-=x*3.5;
      sphere.phi=clamp(sphere.phi-y*3.5,0.005,Math.PI-0.005);
      aim();
    }
    camera.updateMatrixWorld();
  }
  function move(direction){
    const length=direction.length();
    if(!length)return;
    // Sweep the camera along the current displacement. Stop before the
    // first hull surface even when moving several metres in a frame.
    caster.set(camera.position,direction.normalize());
    caster.far=length+1.5;
    const hit=caster.intersectObject(model,true)[0];
    const travel=hit?Math.max(0,hit.distance-1.5):length;
    camera.position.addScaledVector(direction,travel).clampLength(0,6300);
    project();
  }
  function zoom(factor){
    if(camera===ortho)span=clamp(span*factor,10,5200);
    else if(flying)move(camera.getWorldDirection(delta).multiplyScalar(-Math.log(factor)*60));
    else{
      sphere.radius=clamp(sphere.radius*factor,2.5,7000);
      aim();
    }
    project();
  }
  function pick(x,y){
    caster.far=far;
    caster.setFromCamera({x,y},camera);
    return caster.intersectObject(model,true).find(h=>{
      for(let o=h.object;o;o=o.parent) if(!o.visible)return false;
      return true;
    });
  }
  function focus(point){
    if(camera===ortho||flying)return;
    active=-1;
    center.copy(point);
    sphere.setFromVector3(delta.copy(camera.position).sub(center));
    sphere.radius=clamp(sphere.radius*0.27,5,315);
    aim();
  }
  function update(keys,dt){
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const x=axis('ArrowRight','ArrowLeft'),y=axis('ArrowDown','ArrowUp');
    if(x||y)turn(x*dt*(flying?0.52:-0.33),y*dt*(flying?0.52:-0.33));
    if(keys.has('Equal')||keys.has('Minus'))zoom(Math.exp(dt*axis('Minus','Equal')));
    if(!flying)return;
    boost=keys.has('ShiftLeft')||keys.has('ShiftRight');
    precision=keys.has('Space');
    local.set(axis('KeyD','KeyA'),axis('KeyE','KeyQ'),axis('KeyW','KeyS'));
    if(local.lengthSq()){
      local.normalize().multiplyScalar(dt*(precision?8:boost?260:68));
      camera.getWorldDirection(delta).multiplyScalar(local.z);
      flatRight.setFromMatrixColumn(camera.matrixWorld,0);
      move(delta.addScaledVector(flatRight,local.x).addScaledVector(up,local.y));
    }
  }
  jump(0);
  return {
    jump,flyFrom,outside,nearRings,besideDeck,besideTip,wardView,turn,zoom,mode,pick,focus,update,
    resize(w,h){
      const next=w/h,previous=aspect;
      aspect=next;
      if(camera===ortho)span*=Math.max(1,1.12/next)/Math.max(1,1.12/previous);
      else if(!flying&&active>=0) {
        const ratio=active===0?1.07:1.03;
        sphere.radius*=Math.max(1,ratio/next)/Math.max(1,ratio/previous);
        aim();
      }
      project();
    },
    get camera(){return camera;},
    get active(){return active;},
    get flying(){return flying;},
    get orthographic(){return camera===ortho;},
    get telemetry(){
      if(camera===ortho)return 'View width  '+Math.round(span*aspect).toLocaleString('en-US')+' m';
      if(flying)return 'From core  '+Math.round(camera.position.length()).toLocaleString('en-US')+' m';
      return 'Range  '+Math.round(range).toLocaleString('en-US')+' m';
    }
  };
}
