import * as T from 'three';
import {interior,interiorLights} from './interior.js';
import {enclosedRooms} from './enclosed-rooms.js';
import {stationDirectory} from './directory.js';
import {bayUpper,serviceBay} from './bay-plan.js';
import {ringLevel} from './ring-layout.js';
import {stops,walker} from './walk.js';
import {guidedWalk} from './tour.js';
import {closestView} from './promenade-plan.js';
import {wardLevel} from './transport.js';
import {crownFloor} from './upper-plan.js';
import {bladePicker} from './blade-picker.js';
import {columnAt} from './column-plan.js';
import {bladeAt} from './blade-plan.js';
import {annexAt} from './annex-plan.js';
import {supplyAt} from './supply-plan.js';
import {midFloor} from './midcore-plan.js';
import {address} from './housing-plan.js';
import {housingVisibility} from './housing.js';
import {plantFor} from './service-plan.js';
import {terminal} from './pylon-layout.js';
import {planRuler} from './plan-ruler.js';
import {trunkReturn} from './trunk-map.js';
import {deckMap} from './map.js';
import {assembledStation as station} from './assembled-station.js';
import {placeDecks} from './place-decks.js';
import {armHeight} from './elevations.js';
import {makeSky,lightScene} from './sky.js';
import {pylonPass} from './pylon-pass.js';
import {linkedFrame} from './pylon-camera.js';
import {navigation,details} from './navigation.js';
import {redrawAfterTextureBatch} from './texture-redraw.js';

const id=name=>document.getElementById(name);
const canvas=id('viewport');
const notice=id('notice');
const help=id('controls'),measureDeck=id('deckRuler');
const keys=new Set(),pointers=new Map();
const touch=matchMedia('(pointer:coarse)').matches;
const pressed=(el,v)=>el.setAttribute('aria-pressed',String(v));

function start(){
  let dirty=true;
  redrawAfterTextureBatch(T.DefaultLoadingManager,()=>{dirty=true;});
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  renderer.setClearColor(0x050a13);
  const model=station(),scene=new T.Scene(),sky=makeSky();
  scene.add(sky,model);
  model.updateMatrixWorld(true);
  lightScene(scene,renderer);
  const nav=navigation(model);
  const geometry=placeDecks(interior());
  const cullHousing=housingVisibility(geometry.network.housing);
  const enclosedLevels=[...geometry.network.supplies.wings,...geometry.network.annex.wings,...geometry.network.column.floors];
  const cullMid=housingVisibility(geometry.network.midcore);
  const cull=enclosedRooms(geometry.network.freight);
  const rooms=new T.Scene();
  rooms.add(geometry.root);
  const illuminate=interiorLights(rooms,geometry);
  const walk=walker(geometry,model);
  const ship=walk.runabout;
  const survey=planRuler(measureDeck,id('floorMap'));
  const chart=deckMap(id('floorMap'),id('deckName'),geometry,walk);
  let mapping=false,guide=null,area=0,deckArea=0;
  const currentArea=()=>walk.floor===bayUpper||walk.floor===ringLevel&&serviceBay(walk.point)?2:walk.floor===wardLevel?5:terminal(walk.floor)||bladeAt(walk.floor)?4:Number(!!columnAt(walk.floor)||!!address(walk.floor)||!!plantFor(walk.floor)||!!annexAt(walk.floor)||!!supplyAt(walk.floor)||!!midFloor(walk.floor)||!!crownFloor(walk.floor));
  const index=id('directory');
  const picker=bladePicker({walk,choose:action,release:()=>{release();keys.clear();}});
  const showIndex=stationDirectory(index,enter,()=>{release();keys.clear();},()=>tour('family'));
  const areaFor=i=>stops[i]?.section==='Command'?5:stops[i]?.section==='Promenade'||stops[i]?.section==='Medical'&&stops[i].level===0?0:stops[i]?.section==='Runabouts'?2:i>=404&&i<=406?3:i>=316&&i<=339?4:i>=234&&i<=252&&(i<244||i>246)?3:i>=196&&i<=214?3:i>=49?1:i>=45?5:i>=36?4:i>=27?3:i>=24?0:i>=20?2:i>=12?1:0;
  const tours=['core','rings','flight','street','pylons','wardroom'];
  const labels=['Tour','Ring tour','Flight tour','Circuit','Pylon tour','Wardroom'];
  function destinations(value){
    area=value;
    id('locations').dataset.area=String(area);
    if(!guide)id('tour').textContent=labels[area];
    document.querySelectorAll('button[data-area]').forEach(b=>pressed(b,Number(b.dataset.area)===area));
    document.querySelectorAll('[data-stop]').forEach(b=>{const i=Number(b.dataset.stop);b.hidden=b.hasAttribute('data-directory-only')||area!==areaFor(i)&&!(area===5&&(i===6||i===7));});
    id('openIndex').hidden=area!==1&&area!==2&&area!==3&&area!==4;
  }
  function toggleMap(){
    mapping=!mapping;
    id('deckChart').hidden=!mapping||!inside()||!!walk.coordinates;
    pressed(id('scale'),mapping);
    dirty=true;
  }
  const inside=()=>!!walk?.enabled;
  const current=()=>inside()?walk:nav;
  const locked=()=>document.pointerLockElement===canvas;
  let steer=false,steerX=0,steerY=0,requested=false;
  function release(){
    requested=false;
    steer=false;steerX=steerY=0;
    if(locked())document.exitPointerLock();
    refresh();
  }
  function fallback(){
    if(!requested)return;
    requested=false;
    steer=inside()||nav.flying;
    refresh();
  }
  async function mouseLook(){
    if(locked()||steer||requested){release();return;}
    if(!(inside()||nav.flying))return;
    requested=true;
    if(!canvas.requestPointerLock){fallback();return;}
    try{await canvas.requestPointerLock();}catch{fallback();}
  }
  document.addEventListener('pointerlockerror',fallback);
  document.addEventListener('pointerlockchange',()=>{
    requested=false;steer=false;steerX=steerY=0;
    pointers.clear();keys.clear();refresh();
  });
  document.addEventListener('mousemove',e=>{
    if(locked()){
      current().turn(e.movementX/innerHeight,e.movementY/innerHeight);
      dirty=true;
    }
  });
  function takeOver(){
    if(!guide)return;
    guide=null;
    if(inside()&&['Runabout cockpit','Launch bay','Boarding bridge','Aft cabin','Runabout passage'].includes(walk.place))destinations(2);
    refresh();
  }
  function tour(route=inside()?tours[area]:'core'){
    if(guide){takeOver();return;}
    release();
    enter();
    guide=guidedWalk(walk,route);
    destinations(route==='maintenance'?2:route==='blades'||route==='processing'||route==='control'?4:route==='shops'||route==='public'?3:['family','residences','freight','ore','engineering','utility','habitat','midcore','command','market','transporter','delivery','supplies','reservoirs','column','trunk','egress','lifeboats','asrv'].includes(route)?1:Math.max(0,tours.indexOf(route)));
    refresh();
  }
  function enter(index){
    takeOver();stopReplay();keys.clear();
    if(!id('ruler').hidden)ruler();
    if(index===undefined)walk.resume();
    else {walk.jump(index);destinations(bladeAt(walk.floor)?4:area===5&&(index===6||index===7)?5:areaFor(index));}
    deckArea=currentArea();
    refresh();
  }
  function action(other=false){
    if(inside()&&!guide&&!other&&!walk.context()&&trunkReturn(walk.floor,walk.point)){
      tour('egress');return;
    }
    takeOver();
    if(inside()){walk.use(other);refresh();}
  }
  function status(){
    const text=inside()&&!guide?(walk.context()||(trunkReturn(walk.floor,walk.point)?'Return to hatch':'')):'';
    if(ship.engaged){
      const controls=touch?'Drag to steer · Hold to fly':'WASD to fly · Drag to steer · Space / Q up / down · Shift to boost';
      const nav=guide?'Guided flight · Move to take over':ship.phase==='ready'?'Bay '+ship.bay+' · Fly manually or take a guided circuit':ship.phase==='fly'?controls:
        ship.phase==='circuit'?'Move to take control':'Bay '+ship.bay+' · Automatic transfer';
      id('hint').textContent=ship.watching?ship.observation+' · '+(ship.chase?'Chase':'Cockpit')+' in open space':nav;
      id('bayView').hidden=!ship.canWatch;
      id('bayView').textContent=ship.bay==='A'?'Window':'Gallery';
      id('bayView').title=ship.bay==='A'?'Watch through the Exchange window (U)':'Watch from the gallery and outside Bay '+ship.bay+' (U)';
      pressed(id('bayView'),ship.watching);
      pressed(id('cockpit'),!ship.chase&&!ship.watching);pressed(id('chase'),ship.chase&&!ship.watching);
      id('thrust').hidden=ship.phase!=='fly';
    }else if(guide)id('hint').textContent=touch?'Tap the view to take over':'Guided walk · Move or press G to take over';
    else if(steer)id('hint').textContent='Move away from center to turn · L to stop';
    else if(inside()){
      const walkingHint=locked()?'WASD to walk · E to use · M for map · Esc to release mouse':touch?'Drag to look · Hold to walk':'WASD to walk · Drag to look · E to use · M for map';
      const tip=text.startsWith('Ride ')?(touch?'Turn around or hold Back to exit':'Turn around or press S to back out'):
        text==='Enter turbolift'?(touch?'Hold Forward to step in':'Walk into the cabin with W'):walkingHint;
      if(id('hint').textContent!==tip)id('hint').textContent=tip;
    }
    const panel=id('action');
    id('interact').hidden=!text;
    picker.update(text.startsWith('Ride ')&&[16,18,41].includes(walk.choices.length));
    const third=inside()&&!guide?walk.third:'';
    id('third').hidden=!third;
    id('third').textContent=third?(ship.engaged?'':'Ride to ')+third+(touch?'':'   [Y]'):'';
    const fourth=inside()&&!guide&&!ship.engaged?walk.fourth:'';
    id('fourth').hidden=!fourth;
    id('fourth').textContent=fourth?'Ride to '+fourth+(touch?'':'   [Q]'):'';
    const other=inside()&&!guide?walk.alternate:'';
    id('alternate').hidden=!other;
    id('alternate').textContent=other?(ship.engaged?'':'Ride to ')+other+(touch?'':'   [T]'):'';
    panel.hidden=!text;
    panel.textContent=text;
    if(inside()&&walk.progress!==null)panel.textContent+='  ·  '+walk.progress+'%';
    panel.disabled=!(/^(Call |Ride |Climb |Descend |Take pilot |Launch |Dock at |Take control|Clear window|Shade window|Return to hatch)/.test(text));
    if(!panel.disabled&&!touch)panel.textContent+='   [E]';
    id('range').textContent=inside()?(walk.coordinates||walk.place):nav.telemetry;
  }
  const markers=new T.Group();
  scene.add(markers);
  const dots=[0,1].map(()=>{
    const dot=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0xffc168,depthTest:false,toneMapped:false}));
    dot.renderOrder=5;
    markers.add(dot);
    return dot;
  });
  const segment=new T.Line(new T.BufferGeometry().setFromPoints(dots.map(d=>d.position)),new T.LineBasicMaterial({color:0xffc168,depthTest:false,toneMapped:false}));
  markers.add(segment);
  segment.renderOrder=4;
  segment.frustumCulled=false;
  let measuring=false,count=0,replay=0,timer;
  markers.visible=false;
  const pass=pylonPass({
    prepare(){
      release();keys.clear();pointers.clear();stopReplay();
      if(!id('ruler').hidden)ruler();
      if(id('instruments').hidden)hideUI();
    },
    resize,invalidate:()=>{dirty=true;},
    fly(camera,lens){
      nav.flyFrom(camera,lens);
      canvas.focus({preventScroll:true});
      refresh();
    }
  });
  function draw(){
    sky.visible=pass.active||inside()||!nav.orthographic;
    const camera=pass.active?pass.camera:current().camera;
    sky.position.copy(camera.position);
    if(pass.active){
      renderer.render(scene,camera);
      dirty=false;
      return;
    }
    for(const dot of dots){
      const h=nav.orthographic?2*nav.camera.top:dot.position.distanceTo(nav.camera.position)*2*Math.tan(nav.camera.fov*Math.PI/360);
      dot.scale.setScalar(h*4/innerHeight);
    }
    status();
    id('deckChart').hidden=!mapping||!inside()||!!walk.coordinates;
    if(!id('deckChart').hidden)chart();
    // Both light rigs share one camera and depth buffer through the hull.
    renderer.render(scene,camera);
    if(!replay || replay===model.children.length){
      renderer.autoClear=false;
      illuminate(camera,ship.bay);
      cull(camera);
      cullHousing(camera);cullMid(camera);
      for(const {area,floor} of geometry.network.trunks){
        const y=camera.position.y-armHeight(camera.position.x,camera.position.z);
        floor.visible=y>=area.y-.22&&y<=area.loopY+2.24;
      }
      for(const {floor,bank} of geometry.network.rescue.decks){
        const {entryY,boardY}=bank;
        const y=camera.position.y-(floor.userData.rise??0);
        floor.visible=y>=Math.min(entryY,boardY)-.25&&y<=Math.max(entryY,boardY)+3.45;
      }
      for(const {floor,area} of enclosedLevels){
        const y=camera.position.y-geometry.elevation.core;
        floor.visible=y>area.y-.71&&y<area.y+(area.height??3.78);
      }
      for(const {floor,area} of geometry.network.blades.decks){
        // One separator chamber spans the inspection windows on 26, 27 and 28.
        const band=area.n===27?13.29:2.89;
        floor.visible=Math.abs(camera.position.y-area.y-1.72)<band;
      }
      // The sealed machinery floors are visible only below the central
      // circuit. Leave the cabins and their moving shutters at the portals.
      geometry.network.serviceDecks.visible=inside()&&
        (Boolean(plantFor(walk.floor))||camera.position.y<geometry.elevation.core);
      renderer.render(rooms,camera);
      renderer.autoClear=true;
    }

    dirty=false;
  }
  function resize(){
    const dpr=Math.min(devicePixelRatio,2,Math.max(1,2200/Math.max(innerWidth,innerHeight)));
    renderer.setPixelRatio(dpr);
    const {width,height}=pass.active?pass.size():{width:innerWidth,height:innerHeight};
    canvas.style.width=pass.active?width+'px':'';
    canvas.style.height=pass.active?height+'px':'';
    renderer.setSize(width,height,false);
    sky.children[1].material.uniforms.dpr.value=dpr;
    nav.resize(innerWidth,innerHeight);
    walk?.resize(innerWidth,innerHeight);
    dirty=true;
  }
  function refresh(){
    const walking=inside(),flight=nav.flying&&!walking;
    const instrument=walking?'Deck map':'Dimensions';
    const button=id('scale');
    button.title=instrument+' (M)';
    button.setAttribute('aria-label',instrument);
    pressed(button,walking?mapping:!id('ruler').hidden);
    button.querySelector('path').setAttribute('d',walking?'M2 5L8 2L16 5L22 2V19L16 22L8 19L2 22Z M8 2V19 M16 5V22':'M2 7H22V17H2Z M6 7V12 M10 7V10 M14 7V12 M18 7V10');
    id('views').hidden=walking;
    id('detail').hidden=walking||flight||measuring;
    id('showPass').hidden=walking||measuring;
    id('detail').textContent=nav.active>=9?'Next detail ›':'Inspect hull ›';
    id('instruments').classList.toggle('piloting',ship.engaged);
    id('locations').hidden=!walking||ship.engaged;
    id('areas').hidden=!walking||ship.engaged;
    id('modes').hidden=ship.engaged;
    id('board').hidden=walking;
    id('pilotModes').hidden=!ship.engaged;
    id('scale').hidden=ship.engaged;
    id('stationIndex').hidden=ship.engaged;
    id('fromHelp').hidden=ship.engaged;
    id('assembly').hidden=ship.engaged;
    id('visit').hidden=ship.engaged||!!guide;
    id('street').hidden=ship.engaged||!!guide;
    id('commandTour').hidden=ship.engaged||!!guide;
    id('padTour').hidden=ship.engaged||!!guide;
    id('controlRoute').hidden=id('lifeboatRoute').hidden=id('asrvRoute').hidden=id('processingRoute').hidden=id('trunkRoute').hidden=id('accessRoute').hidden=id('bypassRoute').hidden=id('portRoute').hidden=id('arrivalRoute').hidden=id('clinicRoute').hidden=ship.engaged||!!guide;
    id('shopFloor').hidden=ship.engaged||!!guide;
    id('flatTour').hidden=ship.engaged||!!guide;
    id('publicTour').hidden=ship.engaged||!!guide;
    id('columnTour').hidden=ship.engaged||!!guide;
    id('bladeTour').hidden=ship.engaged||!!guide;
    id('reservoirTour').hidden=ship.engaged||!!guide;
    id('supplyTour').hidden=ship.engaged||!!guide;
    id('deliveryTour').hidden=ship.engaged||!!guide;
    id('shopsTour').hidden=ship.engaged||!!guide;
    id('marketTour').hidden=ship.engaged||!!guide;
    id('midTour').hidden=ship.engaged||!!guide;
    id('housingTour').hidden=ship.engaged||!!guide;
    id('engineeringTour').hidden=ship.engaged||!!guide;
    id('utilityTour').hidden=ship.engaged||!!guide;
    id('oreTour').hidden=ship.engaged||!!guide;
    id('holdTour').hidden=ship.engaged||!!guide;
    id('wardTour').hidden=ship.engaged||!!guide;
    id('pylonTour').hidden=ship.engaged||!!guide;
    id('loop').hidden=ship.engaged||!!guide;
    id('flightTour').hidden=ship.engaged||!!guide;
    id('pilotStop').hidden=!guide;
    id('thrust').querySelectorAll('[data-runabout]').forEach(b=>{b.hidden=!ship.engaged;});
    if(walking)destinations(area);
    document.querySelectorAll('[data-stop]').forEach(b=>pressed(b,walking&&Number(b.dataset.stop)===walk.active));
    pressed(id('tour'),!!guide);
    id('tour').textContent=guide?'Stop tour':!walking?'Full visit':labels[area];
    id('tour').title=guide?'Take over (G)':walking?'Tour this area (G)':'Walk the station and launch a runabout (J)';
    pressed(id('walk'),walking&&!guide);
    pressed(id('fly'),flight);
    pressed(id('orbit'),!walking&&!flight&&!nav.orthographic);
    id('thrust').hidden=!flight&&!walking;
    id('crosshair').hidden=!flight&&!locked()&&!steer;
    document.querySelectorAll('[data-view]').forEach(b=>pressed(b,Number(b.dataset.view)===nav.active));
    id('hint').textContent=flight&&locked()?'WASD to fly · Q/E down/up · Esc to release mouse':walking?(touch?'Drag to look · Hold to walk':'WASD to walk · Drag to look · E to use · M for map'):measuring?'Select two hull points':nav.orthographic?
      (touch?'Drag to pan · Pinch to zoom':'Drag to pan · Scroll to zoom'):
      flight?(touch?'Drag to look · Hold to fly':'WASD to fly · Q/E down/up · Drag to look · Shift to boost'):
      (nav.active>=9?(nav.active-8)+' / '+details.length+'   '+details[nav.active-9][0]:touch?'Drag to orbit · Pinch to zoom':'Drag to orbit · Scroll to zoom · Double-click to inspect');
    dirty=true;
  }
  function resetTool(on){
    measuring=on; count=0;
    markers.visible=false;
    segment.visible=false;
    for(const dot of dots)dot.visible=false;
    id('measure').textContent=on?'Cancel measurement':'Measure two points';
    id('reading').textContent=on?'Select the first point on the station.':'';
    canvas.classList.toggle('measure',on);
    refresh();
  }
  function ruler(){
    id('ruler').hidden=!id('ruler').hidden;
    pressed(id('scale'),!id('ruler').hidden);
    resetTool(false);
  }
  function select(e){
    const hit=nav.pick(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
    if(!measuring){
      if(hit){nav.focus(hit.point);refresh();}
      return;
    }
    if(!hit){id('reading').textContent='Select a point on the hull.';return;}
    if(count===2)resetTool(true);
    markers.visible=true;
    dots[count].position.copy(hit.point);
    dots[count++].visible=true;
    id('reading').textContent='Select the second point.';
    if(count===2){
      segment.geometry.setFromPoints(dots.map(d=>d.position));
      segment.visible=true;
      id('reading').textContent=dots[0].position.distanceTo(dots[1].position).toFixed(2)+' m in this model. Select again to start over.';
      id('measure').textContent='Clear measurement';
    }
    dirty=true;
  }
  function setStage(n){
    model.children.forEach((child,i)=>{child.visible=i<n;});
    renderer.shadowMap.needsUpdate=true;
    dirty=true;
  }
  function stopReplay(){
    if(!replay)return;
    clearInterval(timer);
    replay=0;
    setStage(model.children.length);
    notice.hidden=true;
  }
  function jump(i){
    takeOver();release();stopReplay(); keys.clear(); walk?.leave(); nav.jump(i); refresh();
  }
  function mode(free){
    takeOver();
    if(!free)release();
    stopReplay(); keys.clear();
    if(inside()){
      const [x]=walk.point;
      walk.leave();
      if(walk.floor===wardLevel)nav.wardView(x);
      else if(bladeAt(walk.floor))nav.besideDeck(bladeAt(walk.floor),walk.point);
      else if(terminal(walk.floor))nav.besideTip(terminal(walk.floor));
      else if(walk.floor===3||crownFloor(walk.floor)?.number<=4)nav.jump(1);
      else if(plantFor(walk.floor)||columnAt(walk.floor))nav.jump(6);
      else if((walk.floor===bayUpper||address(walk.floor)||midFloor(walk.floor)||annexAt(walk.floor)||supplyAt(walk.floor))&&free)nav.nearRings(walk.point,walk.floor);
      else if(midFloor(walk.floor)&&Math.hypot(...walk.point)<80)nav.jump(6);
      else if(walk.floor===bayUpper)nav.jump(3);
      else if(address(walk.floor))nav.jump(x>550?4:3);
      else if(free){const port=closestView(walk.point);nav.outside(port.x,port.angle);}
      else nav.jump(2);
    }
    nav.mode(free); refresh();
  }
  function assembly(){
    help.close();
    jump(0);
    if(!id('ruler').hidden)ruler();
    function advance(){
      if(++replay>model.children.length){
        stopReplay();return;
      }
      setStage(replay);
      notice.textContent='Assembly '+replay+' / '+model.children.length+'   ·   '+model.children[replay-1].name;
      notice.classList.add('toast');
      notice.hidden=false;
    }
    advance();timer=setInterval(advance,1800);
  }
  function hideUI(){
    id('instruments').hidden=!id('instruments').hidden;
    id('restore').hidden=!id('instruments').hidden;
  }
  function showHelp(){release();keys.clear();help.showModal();}
  id('guide').onclick=showHelp;
  id('walk').onclick=()=>enter();
  id('board').onclick=()=>enter(20);
  id('cockpit').onclick=()=>{takeOver();walk.switchView(false);refresh();};
  id('chase').onclick=()=>{takeOver();walk.switchView(true);refresh();};
  id('bayView').onclick=()=>{walk.watchWindow();refresh();};
  id('tour').onclick=()=>tour(inside()?undefined:'visit');
  id('visit').onclick=()=>{help.close();tour('visit');};
  id('street').onclick=()=>{help.close();tour('street');};
  id('commandTour').onclick=()=>{help.close();tour('command');};
  id('lifeboatRoute').onclick=()=>{help.close();tour('lifeboats');};
  id('asrvRoute').onclick=()=>{help.close();tour('asrv');};
  id('controlRoute').onclick=()=>{help.close();tour('control');};
  id('processingRoute').onclick=()=>{help.close();tour('processing');};
  id('trunkRoute').onclick=()=>{help.close();tour('trunk');};
  id('accessRoute').onclick=()=>{help.close();tour('access');};
  id('bypassRoute').onclick=()=>{help.close();tour('bypass');};
  id('portRoute').onclick=()=>{help.close();tour('port');};
  id('arrivalRoute').onclick=()=>{help.close();tour('arrival');};
  id('clinicRoute').onclick=()=>{help.close();tour('clinic');};
  id('shopFloor').onclick=()=>{help.close();tour('maintenance');};
  id('flatTour').onclick=()=>{help.close();tour('residences');};
  id('publicTour').onclick=()=>{help.close();tour('public');};
  id('columnTour').onclick=()=>{help.close();tour('column');};
  id('bladeTour').onclick=()=>{help.close();tour('blades');};
  id('reservoirTour').onclick=()=>{help.close();tour('reservoirs');};
  id('supplyTour').onclick=()=>{help.close();tour('supplies');};
  id('deliveryTour').onclick=()=>{help.close();tour('delivery');};
  id('padTour').onclick=()=>{help.close();tour('transporter');};
  id('shopsTour').onclick=()=>{help.close();tour('shops');};
  id('marketTour').onclick=()=>{help.close();tour('market');};
  id('midTour').onclick=()=>{help.close();tour('midcore');};
  id('housingTour').onclick=()=>{help.close();tour('habitat');};
  id('engineeringTour').onclick=()=>{help.close();tour('engineering');};
  id('utilityTour').onclick=()=>{help.close();tour('utility');};
  id('oreTour').onclick=()=>{help.close();tour('ore');};
  id('holdTour').onclick=()=>{help.close();tour('freight');};
  id('wardTour').onclick=()=>{help.close();tour('wardroom');};
  id('pylonTour').onclick=()=>{help.close();tour('pylons');};
  id('loop').onclick=()=>{help.close();tour('arcade');};
  id('flightTour').onclick=()=>{help.close();tour('flight');};
  id('pilotStop').onclick=()=>{takeOver();if(ship.phase==='circuit')action();};
  id('action').onclick=()=>action();
  id('alternate').onclick=()=>action(true);
  id('third').onclick=()=>action(2);
  id('fourth').onclick=()=>action(3);
  const usePanel=hit=>{if(hit)action(typeof hit==='number'?hit:hit==='fourth'?3:hit==='third'?2:hit==='alternate');};
  for(const b of document.querySelectorAll('button[data-area]'))b.onclick=()=>destinations(Number(b.dataset.area));
  for(const b of document.querySelectorAll('[data-stop]'))b.onclick=()=>enter(Number(b.dataset.stop));
  id('close').onclick=()=>help.close();
  id('openIndex').onclick=id('stationIndex').onclick=()=>showIndex(walk.active);
  id('fromHelp').onclick=()=>{help.close();showIndex(walk.active);};
  id('assembly').onclick=assembly;
  id('restore').onclick=hideUI;
  id('scale').onclick=()=>inside()?toggleMap():ruler();
  id('closeMap').onclick=toggleMap;
  id('survey').onclick=()=>{
    release();keys.clear();chart();
    survey(id('deckName').textContent);
  };
  id('measure').onclick=()=>resetTool(!measuring);
  function stepDetail(direction){
    const current=nav.active<9?(direction>0?-1:0):nav.active-9;
    jump(9+(current+direction+details.length)%details.length);
  }
  id('detail').onclick=e=>stepDetail(e.shiftKey?-1:1);
  id('orbit').onclick=()=>mode(false);
  id('fly').onclick=()=>mode(true);
  id('full').hidden=!document.fullscreenEnabled;
  id('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>jump(Number(b.dataset.view));
  for(const b of document.querySelectorAll('[data-key]')){
    // The action row can wrap under a held movement button. Cancel the
    // synthetic click so releasing a thumb never selects a new destination.
    b.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
    b.onpointerdown=e=>{takeOver();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);};
    b.onlostpointercapture=()=>keys.delete(b.dataset.key);
    b.oncontextmenu=e=>e.preventDefault();
  }
  const pinch=()=>{const [a,b]=pointers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));};
  canvas.onpointerdown=e=>{
    takeOver();
    if(locked()){
      if(inside()&&e.button===0&&walk.context()){
        const hit=walk.panelHit(0.5,0.5);
        usePanel(hit);
      }
      return;
    }
    stopReplay();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:false});
    if(pointers.size>1) for(const p of pointers.values())p.moved=true;
  };
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(steer){
      const deflect=v=>Math.sign(v)*Math.max(0,Math.abs(v)-0.12);
      steerX=p?0:deflect(e.clientX/innerWidth-0.5);
      steerY=p?0:deflect(e.clientY/innerHeight-0.5);
    }
    if(!p)return;
    const before=pointers.size===2?pinch():null;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(dx||dy)p.moved=true;
    p.x=e.clientX;p.y=e.clientY;
    if(before){if(!inside())nav.zoom(before/pinch());}
    else current().turn(dx/innerHeight,dy/innerHeight);
    dirty=true;
  };
  canvas.onpointerleave=()=>{steerX=steerY=0;};
  canvas.onpointerup=e=>{
    const p=pointers.get(e.pointerId);
    if(p&&!p.moved&&measuring)select(e);
    if(p&&!p.moved&&inside()&&walk.context()){
      const hit=walk.panelHit(e.clientX/innerWidth,e.clientY/innerHeight);
      usePanel(hit);
    }
    pointers.delete(e.pointerId);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.ondblclick=e=>{if(!measuring&&!inside())select(e);};
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if(inside())return;
    nav.zoom(Math.exp(T.MathUtils.clamp(e.deltaY*(e.deltaMode?0.023:0.00125),-0.5,0.5)));
    dirty=true;
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(pass.active)return;
    if(measureDeck.open){if(e.code==='KeyM')measureDeck.close();return;}
    if(index.open||help.open||picker.active||e.metaKey||e.ctrlKey||e.altKey)return;
    const k=e.code;
    if(k==='Space' && document.activeElement?.tagName==='BUTTON'&&!nav.flying&&!ship.engaged)return;
    if(k.startsWith('Arrow')||k==='Space')e.preventDefault();
    if(e.repeat)return;
    if(guide&&ship.engaged){
      if(k==='Escape'||k==='KeyG'){
        takeOver();if(ship.phase==='circuit')action();return;
      }
      if(/^(Arrow|Key[WASDETLQVFY]|Space)/.test(k))takeOver();
    }
    if(ship.engaged){
      if(k==='KeyU'){walk.watchWindow();refresh();return;}
      if(k==='KeyV'||k==='KeyF'){walk.switchView();refresh();return;}
      if(k==='Escape'){
        if(locked()||steer||requested)release();
        else if(id('instruments').hidden)hideUI();
        else if(ship.phase==='ready')action(1);
        else if(ship.phase==='fly')action(0);
        return;
      }
      if(!/^(Arrow|Key[WASDQETYLCH]|Shift|Space|Slash)/.test(k))return;
    }
    if(k==='KeyV'){if(e.shiftKey)tour('family');else showIndex(walk.active);return;}
    if(k==='KeyE'&&e.shiftKey&&inside()){tour('engineering');return;}
    if(k==='KeyN'&&e.shiftKey){tour('midcore');return;}
    if(k==='KeyH'&&e.shiftKey){tour('habitat');return;}
    if(k==='Digit1'&&e.shiftKey){tour('arrival');return;}
    if(k==='Digit4'&&e.shiftKey){tour('bypass');return;}
    if(k==='Digit9'&&e.shiftKey){tour('asrv');return;}
    if(k==='Digit8'&&e.shiftKey){tour('lifeboats');return;}
    if(k==='Digit0'&&e.shiftKey){tour('control');return;}
    if(k==='Digit7'&&e.shiftKey){tour('processing');return;}
    if(k==='Digit6'&&e.shiftKey){tour('trunk');return;}
    if(k==='Digit5'&&e.shiftKey){tour('access');return;}
    if(k==='Digit3'&&e.shiftKey){tour('port');return;}
    if(k==='Digit2'&&e.shiftKey){tour('clinic');return;}
    if(k==='KeyM'&&e.shiftKey){tour('maintenance');return;}
    if(k==='KeyQ'&&e.shiftKey){tour('residences');return;}
    if(k==='KeyC'&&e.shiftKey){tour('public');return;}
    if(k==='KeyY'&&e.shiftKey){tour('column');return;}
    if(k==='KeyT'&&e.shiftKey){tour('blades');return;}
    if(k==='KeyU'&&!e.shiftKey&&inside()&&!guide&&[16,18,41].includes(walk.choices.length)){picker.open();return;}
    if(k==='KeyU'&&e.shiftKey){tour('utility');return;}
    if(k==='KeyI'){tour(e.shiftKey?'freight':'pylons');return;}
    if(k==='KeyZ'){tour(e.shiftKey?'ore':'street');return;}
    if(k==='KeyX'){tour(e.shiftKey?'market':'arcade');return;}
    if(k==='KeyL'&&e.shiftKey){tour('delivery');return;}
    if(k==='KeyP'&&e.shiftKey){tour('transporter');return;}
    if(k==='KeyB'&&e.shiftKey){tour('shops');return;}
    if(k==='KeyO'&&e.shiftKey){tour('command');return;}
    if(k==='KeyJ'){tour(e.shiftKey?'wardroom':'visit');return;}
    if(k==='KeyR'&&e.shiftKey&&!ship.engaged){tour('reservoirs');return;}
    if(k==='KeyK'&&e.shiftKey){tour('supplies');return;}
    if(k==='KeyK'){enter(22);return;}
    if(k==='KeyG'){tour(e.shiftKey?'rings':undefined);return;}
    if(guide&&k==='Escape'){takeOver();return;}
    if(guide&&/^(Arrow|Key[WASDETL])/.test(k))takeOver();
    if(k==='KeyR'||k==='Home')jump(0);
    else if(k==='KeyP')enter();
    else if(k==='KeyE'&&inside())action();
    else if(k==='KeyT'&&inside()&&walk.alternate)action(true);
    else if(k==='KeyY'&&inside()&&walk.third)action(2);
    else if(k==='KeyQ'&&inside()&&!ship.engaged&&walk.fourth)action(3);
    else if(k==='KeyN'&&inside())destinations((area+1)%tours.length);
    else if(inside()&&(k==='BracketLeft'||k==='BracketRight'))enter(k==='BracketLeft'?10:11);
    else if(inside()&&/^Digit[0-9]$/.test(k))enter((Number(k.slice(-1))+9)%10);
    else if(k==='Digit0'||k==='BracketRight')stepDetail(1);
    else if(k==='BracketLeft')stepDetail(-1);
    else if(/^Digit[1-9]$/.test(k))jump(Number(k.slice(-1))-1);
    else if(k==='KeyF')mode(true);
    else if(k==='KeyO')mode(false);
    else if(k==='KeyH'||k==='Slash')showHelp();
    else if(k==='KeyL')mouseLook();
    else if(k==='KeyM'){
      if(!inside())release();
      inside()?toggleMap():ruler();
    }
    else if(k==='KeyB')assembly();
    else if(k==='KeyC')hideUI();
    else if(k==='Escape'){
      if(locked()||steer||requested){release();return;}
      stopReplay();
      if(id('instruments').hidden)hideUI();
      else if(!id('ruler').hidden)ruler();
      else if(inside()&&mapping)toggleMap();
      else if(inside()||nav.flying)mode(false);
    }
    else if(/^(Arrow|Key[WASDQE]|Shift|Space|Minus|Equal)/.test(k)){
      if(!inside()&&/^Key[WASDQE]$/.test(k)&&!nav.flying)mode(true);
      keys.add(k);
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();pointers.clear();if(steer||requested)release();});
  window.addEventListener('resize',resize);
  canvas.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true; dirty=true;});
  const linkedDetail=details.findIndex(([name])=>'#'+name.toLowerCase().replaceAll(' ','-')===location.hash);
  if(linkedDetail>=0)nav.jump(9+linkedDetail);
  const shot=linkedFrame(location.hash);
  if(shot)pass.open(shot);
  resize();refresh();draw();
  notice.hidden=true;
  let last=performance.now();
  function animate(now){
    const dt=Math.min(Math.max(0,(now-last)/1000),0.075);last=now;
    if(pass.active){
      pass.tick(now);
      if(dirty)draw();
      requestAnimationFrame(animate);
      return;
    }
    if(steer&&(steerX||steerY)){
      current().turn(steerX*dt*2.05,steerY*dt*1.6);dirty=true;
    }
    if(guide){
      if(!index.open&&!help.open&&!picker.active&&!measureDeck.open&&!document.hidden){
        const prior=walk.active,phase=ship.phase;
        guide.tick(dt);
        if(guide.error){console.warn(guide.error);takeOver();}
        else if(guide.done)takeOver();
        else if(prior!==walk.active||phase!==ship.phase)refresh();
        dirty=true;
      }
    }else if(keys.size||(inside()&&walk.moving)){
      const prior=current().active,phase=ship.phase;
      if(!index.open&&!help.open&&!picker.active&&!measureDeck.open&&!document.hidden)current().update(keys,dt);
      if(prior!==current().active||phase!==ship.phase)refresh();
      dirty=true;
    }
    if(inside()&&deckArea!==currentArea()){
      deckArea=currentArea();destinations(deckArea);
    }
    if(ship.engaged&&mapping){mapping=false;id('deckChart').hidden=true;}
    if(dirty)draw();
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}

try{start();}catch(err){
  notice.textContent='The station could not load. Open this file in a browser with WebGL 2 enabled. '+err.message;
  console.error(err);
}
