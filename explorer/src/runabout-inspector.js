import * as T from 'three';
import {bodyStudio} from './runabout-lighting.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {danube,runabout} from './runabout-09.js';
import {finishes} from './interior-finishes.js';

const byId=id=>document.getElementById(id);
const view=[
  {id:'bow-quarter',label:'Bow quarter',ref:'View 1',direction:[-.27359,.34991,-.89594],note:'High bow view. Cockpit, roof and registration.'},
  {id:'port-quarter',label:'Port quarter',ref:'View 2',direction:[-.62275,.38119,-.68328],note:'Low forward oblique. Side ports, hatch and nacelle.'},
  {id:'starboard-aft',label:'Starboard aft',ref:'View 3',direction:[.71835,.06129,.69297],note:'Low aft oblique. Aft side windows and wing saddle.'},
  {id:'port-aft',label:'Port aft',ref:'View 4',direction:[-.60417,.39847,.69007],note:'High aft oblique. Stern glazing, roof and left nacelle.'},
  {id:'bow',label:'Bow',ref:'Front',direction:[0,.04,-1],note:'Windshield, nose and engine symmetry.'},
  {id:'stern',label:'Stern',ref:'Rear',direction:[0,.04,1],note:'Direct rear view. Count and inspect the stern panes.'},
  {id:'port',label:'Port side',ref:'Profile',direction:[-1,0,0],note:'Full port profile and boarding clearance.'},
  {id:'starboard',label:'Starboard side',ref:'Profile',direction:[1,0,0],note:'Full starboard profile and aft cabin ports.'},
  {id:'dorsal',label:'Dorsal',ref:'Top',direction:[0,1,-.001],note:'Roof, wing roots and upper markings.'},
  {id:'ventral',label:'Ventral',ref:'Underside',direction:[0,-1,-.001],note:'Lower hull and nacelle mounting.'},
  {id:'aft-glazing',label:'Aft glazing',ref:'Close',direction:[-.43,.12,1],center:[0,1.47,9.9],extent:[3.9,3.8,3.2],note:'Close inspection of the rear and port side windows.'},
  {id:'hatch',label:'Port hatch',ref:'Close',direction:[-1,.10,-.23],center:[-2.59,1.18,-6.16],extent:[2.8,2.8,3.3],note:'Boarding aperture and movable shutter.'},
  {id:'cockpit',label:'Cockpit',ref:'Close',direction:[-.40,.25,-1],center:[0,1.53,-9.25],extent:[6.7,4.3,2.9],note:'Front panes, side ports and visible cabin.'}
];

function corners(box){
  const points=[];
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(new T.Vector3(x,y,z));
  return points;
}

function fitDistance(camera,points,target,direction){
  const right=new T.Vector3(0,1,0).cross(direction).normalize();
  const up=direction.clone().cross(right).normalize();
  const vertical=Math.tan(T.MathUtils.degToRad(camera.fov/2)),horizontal=vertical*camera.aspect;
  const offset=new T.Vector3();
  let range=0;
  for(const point of points){
    offset.copy(point).sub(target);
    const fit=Math.max(Math.abs(offset.dot(right))/horizontal,Math.abs(offset.dot(up))/vertical);
    range=Math.max(range,offset.dot(direction)+fit*1.085);
  }
  return range;
}

function setup(){
  const stage=byId('stage'),theater=byId('theater');
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=bodyStudio.exposure;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.setClearColor(0,0);
  const canvas=renderer.domElement;
  canvas.tabIndex=0;canvas.setAttribute('aria-label','Drag to orbit the exterior model');
  stage.prepend(canvas);
  const scene=new T.Scene();
  const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  const reflections=pmrem.fromScene(studio,.06);
  scene.environment=reflections.texture;scene.environmentIntensity=bodyStudio.environment;
  studio.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xffffff,0xffffff,bodyStudio.hemisphere));
  const studioLamps=[];
  for(const [color,intensity,position,shadows] of bodyStudio.directional){
    const lamp=new T.DirectionalLight(color,intensity);lamp.position.set(...position);scene.add(lamp);studioLamps.push(lamp);
    if(shadows){
      lamp.castShadow=true;lamp.shadow.mapSize.setScalar(bodyStudio.shadow.size);
      Object.assign(lamp.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.1,far:65});
      Object.assign(lamp.shadow,{bias:bodyStudio.shadow.bias,normalBias:bodyStudio.shadow.normalBias,radius:bodyStudio.shadow.radius});lamp.shadow.camera.updateProjectionMatrix();
    }
  }
  const ship=runabout(finishes(),()=>{});
  ship.close(1);scene.add(ship.body);ship.body.updateWorldMatrix(true,true);
  const leaf=ship.body.getObjectByName('Port cabin hatch');
  const bounds=new T.Box3().setFromObject(ship.body,true);
  const center=bounds.getCenter(new T.Vector3());
  const size=bounds.getSize(new T.Vector3());
  const modelPoints=[];
  const camera=new T.PerspectiveCamera(37,1,.025,500);
  const controls=new OrbitControls(camera,canvas);
  controls.minDistance=.55;controls.maxDistance=180;
  controls.enableDamping=false;controls.autoRotateSpeed=.75;
  controls.zoomSpeed=.8;controls.panSpeed=.75;
  const emitters=new Map();
  ship.body.traverse(part=>{
    if(!part.isMesh)return;
    const positions=part.geometry.attributes.position;
    for(let i=0;i<positions.count;i++)modelPoints.push(new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld));
    part.castShadow=!Array.isArray(part.material)&&!part.material.transparent;part.receiveShadow=true;
    for(const material of Array.isArray(part.material)?part.material:[part.material]){
      if(material.emissiveIntensity>0&&material.emissive?.getHex()>0){
        if(!emitters.has(material))emitters.set(material,material.emissiveIntensity);
        material.emissiveIntensity=0;
      }
    }
  });
  let active=view[0],lastPreset=view[0],frame=0,previousTime=0;
  let hatchCurrent=1,hatchTarget=1;
  let powered=false;

  function draw(){
    // Preserve depth precision on the thin paint and grille faces in long lens views.
    const near=Math.max(.025,(camera.position.distanceTo(center)-size.length()/2)*.45);
    if(camera.near!==near){
      camera.near=near;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene,camera);
    byId('distance').textContent=`Range ${camera.position.distanceTo(controls.target).toFixed(1)} m`;
  }
  function tick(time){
    frame=0;
    const dt=previousTime?Math.min(.05,(time-previousTime)/1000):1/60;
    previousTime=time;
    if(controls.autoRotate)controls.update(dt);
    if(hatchCurrent!==hatchTarget){
      const step=dt*1.7;
      hatchCurrent=Math.abs(hatchTarget-hatchCurrent)<=step?hatchTarget:hatchCurrent+Math.sign(hatchTarget-hatchCurrent)*step;
      ship.close(hatchCurrent);
      renderer.shadowMap.needsUpdate=true;
    }
    draw();
    if(controls.autoRotate||hatchCurrent!==hatchTarget)requestDraw();else previousTime=0;
  }
  function requestDraw(){if(!frame)frame=requestAnimationFrame(tick);}
  function setSpin(on){
    controls.autoRotate=on;byId('turntable').setAttribute('aria-pressed',String(on));
    byId('turntable').textContent=on?'Pause turntable':'Turntable';requestDraw();
  }
  function markPreset(preset){
    active=preset;
    for(const button of byId('presets').children)button.setAttribute('aria-pressed',String(button.dataset.view===preset?.id));
    byId('viewname').textContent=preset?.label??'Free inspection';
    byId('viewnote').textContent=preset?.note??'Rotate, zoom and pan to inspect the model.';
  }
  function position(preset){
    const direction=new T.Vector3(...preset.direction).normalize();
    const target=preset.center?new T.Vector3(...preset.center):center;
    const points=preset.extent?corners(new T.Box3().setFromCenterAndSize(target,new T.Vector3(...preset.extent))):modelPoints;
    const distance=fitDistance(camera,points,target,direction);
    controls.target.copy(target);camera.position.copy(target).addScaledVector(direction,distance);
    controls.update();requestDraw();
  }
  function select(preset){
    const sign=preset.id==="ventral"?-1:1;
    for(const [i,lamp] of studioLamps.entries()){
      const [x,y,z]=bodyStudio.directional[i][2];lamp.position.set(x,y*sign,z);
    }
    renderer.shadowMap.needsUpdate=true;
    setSpin(false);lastPreset=preset;markPreset(preset);position(preset);
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=stage;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    if(active)position(active);else requestDraw();
  }
  function zoom(factor){
    markPreset(null);
    const offset=camera.position.clone().sub(controls.target);
    const distance=T.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).add(offset.setLength(distance));controls.update();requestDraw();
  }
  for(const preset of view){
    const button=document.createElement('button');button.dataset.view=preset.id;
    button.textContent=preset.label;const sub=document.createElement('span');sub.textContent=preset.ref;button.append(sub);
    button.setAttribute('aria-pressed','false');button.onclick=()=>select(preset);byId('presets').append(button);
  }
  byId('turntable').onclick=()=>{
    if(!controls.autoRotate)markPreset(null);
    setSpin(!controls.autoRotate);
  };
  byId('power').onclick=()=>{
    powered=!powered;
    for(const [material,value] of emitters)material.emissiveIntensity=powered?value:0;
    byId('power').setAttribute('aria-pressed',String(powered));
    byId('fuel').textContent=powered?'SHIP POWERED':'STUDIO LIGHT';requestDraw();
  };
  byId('hatch').onclick=()=>{
    hatchTarget=hatchTarget===0?1:0;
    byId('hatch').setAttribute('aria-pressed',String(hatchTarget===0));
    byId('hatch').textContent=hatchTarget===0?'Close port hatch':'Open port hatch';requestDraw();
  };
  byId('zoom-in').onclick=()=>zoom(.8);byId('zoom-out').onclick=()=>zoom(1.25);
  byId('reset').onclick=()=>select(lastPreset);
  byId('fullscreen').onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(theater.classList.contains('expanded')){theater.classList.remove('expanded');resize();return;}
    try{await theater.requestFullscreen();}catch{theater.classList.add('expanded');resize();}
  };
  document.addEventListener('fullscreenchange',()=>{
    byId('fullscreen').setAttribute('aria-pressed',String(!!document.fullscreenElement));resize();
  });
  canvas.addEventListener('keydown',event=>{
    if(event.key==='+'||event.key==='='){event.preventDefault();zoom(.8);}
    if(event.key==='-'){event.preventDefault();zoom(1.25);}
    if(event.key==='Home'){event.preventDefault();select(lastPreset);}
  });
  controls.addEventListener('start',()=>{setSpin(false);markPreset(null);});
  controls.addEventListener('change',requestDraw);
  const observer=new ResizeObserver(resize);observer.observe(stage);
  for(const item of ['length','beam','height'])byId(item).textContent=danube[item].toFixed(2);
  byId('fuel').textContent='STUDIO LIGHT';
  resize();select(active);
  window.danubeInspection={state:()=>{
    const projected=new T.Box2(),point=new T.Vector3();
    for(const vertex of modelPoints){point.copy(vertex).project(camera);projected.expandByPoint(point);}
    return {
      active:active?.id??'free',camera:camera.position.toArray(),target:controls.target.toArray(),distance:camera.position.distanceTo(controls.target),
      bounds:size.toArray(),hatchCurrent,hatchTarget,hatchZ:leaf?.position.z??null,powered,emitterCount:emitters.size,spinning:controls.autoRotate,
      lighting:{profile:bodyStudio.name,mode:lastPreset.id==="ventral"?"ventral":"studio",
        exposure:renderer.toneMappingExposure,environment:scene.environmentIntensity,positions:studioLamps.map(lamp=>lamp.position.toArray())},
      triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,
      projectedBounds:[projected.min.x,projected.max.x,projected.min.y,projected.max.y],
    };
  },dispose:()=>{
    if(frame)cancelAnimationFrame(frame);
    observer.disconnect();controls.dispose();reflections.dispose();renderer.dispose();renderer.forceContextLoss();
  }};
}

try{setup();}catch(error){
  const failure=byId('failure');failure.style.display='block';failure.textContent=`The 3D viewer could not start. ${error.message}`;
  console.error(error);
}
