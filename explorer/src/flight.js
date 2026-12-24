import * as T from 'three';
import {parked,ascent,coverName,clearY} from './hangar-layout.js';
import {deck} from './ring-layout.js';
import {pilot} from './runabout.js';
import {slideRoof} from './launch-roof.js';
import {flightSpace} from './flight-space.js';
import {watchTransfer,watchLocation} from './overlook.js';

const limit=T.MathUtils.clamp;
const ease=x=>{x=limit(x,0,1);return x*x*(3-2*x);};
const blend=(a,b,t)=>a+(b-a)*t;
const home=(berth,height)=>new T.Vector3(berth.x,deck+height,berth.z);
const orbital=425,cruiseY=155,cruisePitch=-.345;
const launchTime=2.9+3.65+6.38+8.7;
const circuitTime=35;
const vector=(...p)=>new T.Vector3(...p);
const up=vector(0,1,0);
const upright=(heading,pitch,bank=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,heading,bank,'YXZ'));
function hub(angle,height){
  return vector(orbital*Math.cos(angle),cruiseY+height,orbital*Math.sin(angle));
}

// Follow exactly the same kinematics in reverse for final approach. There
// is no change of model, scale, or coordinate system at the hull.
export function departure(t,berth=parked,height=0){
  const radial=Math.hypot(berth.x,berth.z);
  const hatch=ease(t/1.21);
  const bridge=ease((t-1.21)/1.69);
  const roof=ease((t-2.9)/3.65);
  const lift=ease((t-6.55)/6.38);
  const leave=ease((t-12.93)/5.31);
  const turn=ease((t-15.55)/6.08);
  const drift=ease((t-16.28)/5.35);
  const pos=home(berth,height);
  pos.y=blend(deck+ascent*lift,clearY,leave)+height;
  pos.y+=drift*(cruiseY-clearY);
  pos.x*=1+drift*(orbital/radial-1);pos.z*=1+drift*(orbital/radial-1);
  const heading=berth.angle-turn*Math.PI/2,pitch=cruisePitch*turn;
  return {pos,heading,pitch,lift,hatch,bridge,roof};
}
function orbitalPose(u,berth,height){
  const bearing=Math.atan2(berth.z,berth.x);
  const angle=bearing+2*Math.PI*(u-Math.sin(2*Math.PI*u)/(2*Math.PI));
  const pos=hub(angle,height);
  pos.y+=Math.sin(Math.PI*u*4)*29;
  return {pos,heading:Math.PI/2-angle,pitch:cruisePitch-.075*Math.sin(Math.PI*u*4)};
}
function status(t,launching){
  if(t<1.21)return launching?'Sealing hatch':'Opening hatch';
  if(t<2.9)return launching?'Retracting bridge':'Extending bridge';
  if(t<6.55)return launching?'Opening bay':'Closing bay';
  if(t<12.93)return launching?'Raising platform':'Lowering platform';
  return launching?'Leaving station':'Final approach';
}
function helmLabel(phase,t){
  switch(phase){
    case 'sit':return 'Taking pilot seat';
    case 'stand':return 'Leaving pilot seat';
    case 'ready':return 'Launch runabout';
    case 'fly':return 'Dock at bay';
    case 'depart':case 'dock':return status(t,phase==='depart');
    case 'circuit':return 'Take control';
    case 'return':return 'Returning to bay';
    default:return '';
  }
}
export function flight(launch,model){
  let rig=launch.fleet[0],body=rig.body,cover=model?.getObjectByName(coverName(rig.station.letter));
  const elevation=model?.userData.elevation, height=elevation?.habitat??0;
  const pos=home(rig.berth,height),velocity=vector(),wish=vector();
  const walkEye=vector(),walkLook=new T.Quaternion(),seat=vector(...pilot);
  let phase='foot',t=0,traversed=0,total=0,planned=false,chase=false;
  let heading=rig.berth.angle,pitch=0,bank=0,speed=0,lookX=0,lookY=0,avoid=false;
  let world=null,overlook=false;
  const transferView=()=>['ready','depart','dock'].includes(phase);
  const trail=[];
  const engaged=()=>phase!=='foot';
  const outside=()=>['fly','circuit','return'].includes(phase);
  const seated=()=>phase==='ready'||phase==='stand'||phase==='sit';
  function synchronize(){
    body.position.copy(pos);body.position.y-=deck;
    body.rotation.set(pitch,heading,bank,'YXZ');
    body.updateWorldMatrix(true,false);
  }
  function place(state){
    pos.copy(state.pos);heading=state.heading;pitch=state.pitch;bank=0;
  }
  function transfer(time){
    const a=departure(time,rig.berth,height);
    place(a);
    rig.position(a.lift,a.bridge,a.hatch);
    if(cover)slideRoof(cover,a.roof);
  }
  function enter(camera,selected=launch.fleet[0]){
    if(engaged())return;
    // Keep the same public controller as the walker moves between ships.
    // Collision geometry can only be reused for the same open roof.
    if(rig!==selected){
      rig=selected;body=rig.body;
      cover=model?.getObjectByName(coverName(rig.station.letter));
      world=null;
    }
    phase='sit';t=0;
    walkEye.copy(camera.position);walkLook.copy(camera.quaternion);
    velocity.set(0,0,0);lookX=lookY=bank=speed=0;chase=false;
    transfer(0);synchronize();
  }
  function free(){
    phase='fly';t=0;lookX=lookY=0;avoid=false;
    velocity.set(0,0,0);speed=0;
  }
  function remember(){
    const last=trail.at(-1);
    if(last){
      const d=last.pos.distanceTo(pos);
      // Store the actual path. Merge only interior points of straight legs.
      if(d<.00001)return;
      total+=d;
      if(trail.length>=2){
        const before=trail.at(-2);
        const straight=before.pos.distanceTo(pos);
        if(straight<5&&Math.abs(straight-(total-before.distance))<.000001)trail.pop();
      }
    }
    trail.push({pos:pos.clone(),look:upright(heading,pitch,bank),distance:total});
  }
  function use(slot=0){
    if(phase==='ready'){
      t=0;lookX=lookY=0;
      if(slot===1){phase='stand';chase=false;overlook=false;return;}
      if(!model)throw Error('Missing station for runabout launch');
      if(!cover)throw Error('Missing pressure covers in bay '+rig.station.letter);
      world??=flightSpace(model,rig.station);
      planned=slot===2;phase='depart';
      total=0;trail.length=0;
    }else if(phase==='fly'&&slot===0){
      phase='return';velocity.set(0,0,0);traversed=0;
      trail.push({pos:pos.clone(),look:upright(heading,pitch,bank),distance:total});
      t=0;avoid=false;
    }else if(phase==='circuit'&&slot===0)free();
    else if(slot===1&&!seated())toggleView();
  }
  function toggleWindow(){
    if(transferView())overlook=!overlook;
  }
  function toggleView(){
    if(engaged()&&phase!=='sit'&&phase!=='stand'){
      overlook=false;chase=!chase;lookX=lookY=0;
    }
  }
  function turn(dx,dy){
    if(phase==='circuit'&&Math.abs(dx)+Math.abs(dy)>.002)free();
    if(phase==='fly'){
      heading-=dx*2.12;
      pitch=limit(pitch-dy*2.12,-1.43,1.43);
      bank=limit(bank+dx*.84,-.276,.276);synchronize();
    }else if(!chase&&phase!=='stand'&&phase!=='sit'){
      lookX=limit(lookX-dx*2.12,-1.424,1.424);
      lookY=limit(lookY-dy*2.12,-.84,.81);
    }
  }
  function manual(keys,dt){
    const key=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const x=key('KeyD','KeyA'),z=key('KeyS','KeyW'),y=key('Space','KeyQ');
    const thrust=keys.has('ShiftLeft')||keys.has('ShiftRight')?185:52;
    wish.set(x,0,z).applyQuaternion(upright(heading,pitch)).addScaledVector(up,y);
    if(wish.lengthSq()>.0001)wish.normalize().multiplyScalar(thrust);
    const rate=1-Math.exp(-dt*(x||y||z?4:6.7));
    velocity.lerp(wish,rate);
    bank*=Math.exp(-dt*3.48);
    if(velocity.lengthSq()<.0004){speed=0;velocity.set(0,0,0);return;}
    const before=pos.clone();
    avoid=!world.move(pos,wish.copy(velocity).multiplyScalar(dt));
    if(avoid)velocity.set(0,0,0);
    speed=before.distanceTo(pos)/(dt||1);
    remember();
  }
  function attitude(a,b,u){
    const o=new T.Euler().setFromQuaternion(a.clone().slerp(b,u),'YXZ');
    heading=o.y;pitch=o.x;bank=o.z;
  }
  function rewind(dt){
    const latest=trail.at(-1),prior=trail.at(-2);
    if(t<1.16){
      attitude(latest.look,prior.look,ease(t/1.16));speed=0;return;
    }
    // The accumulated arc length drives the cabin back through each flown
    // segment, so returning from behind a pylon can't cut through it.
    const remaining=total-traversed;
    const v=Math.min(193,Math.max(4,Math.sqrt(remaining*190)),Math.max(4,(t-1.16)*110));
    traversed=Math.min(total,traversed+v*dt);
    const target=total-traversed;
    while(trail.length>2&&trail.at(-2).distance>=target)trail.pop();
    const a=trail.at(-2),b=trail.at(-1);
    const u=limit((target-a.distance)/(b.distance-a.distance||1),0,1);
    pos.copy(a.pos).lerp(b.pos,u);attitude(a.look,b.look,u);
    speed=v;
    if(traversed===total){
      phase='dock';t=launchTime;trail.length=0;transfer(t);speed=0;
    }
  }
  function update(keys,dt){
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const dx=axis('ArrowRight','ArrowLeft'),dy=axis('ArrowDown','ArrowUp');
    if(dx||dy)turn(dx*dt*.65,dy*dt*.57);
    if(phase==='circuit'&&['KeyW','KeyA','KeyS','KeyD','KeyQ','Space'].some(k=>keys.has(k)))free();
    const before=pos.clone();
    t+=phase==='dock'?-dt:dt;
    if(phase==='sit'||phase==='stand'){
      if(t>=1.47){phase=phase==='stand'?'foot':'ready';t=0;}
    }else if(phase==='depart'||phase==='dock'){
      t=limit(t,0,launchTime);
      transfer(t);speed=before.distanceTo(pos)/(dt||1);
      if(phase==='depart'&&t>=launchTime){
        free();remember();
        if(planned)phase='circuit';
      }else if(phase==='dock'&&t===0){
        phase='ready';speed=0;lookX=lookY=0;
      }
    }else if(phase==='circuit'){
      const state=orbitalPose(Math.min(1,t/circuitTime),rig.berth,height);
      if(!world.move(pos,state.pos.clone().sub(pos))){remember();free();avoid=true;}
      else{
        place(state);speed=before.distanceTo(pos)/(dt||1);remember();
        if(t>=circuitTime){
          phase='dock';trail.length=0;t=launchTime;transfer(t);speed=0;
        }
      }
    }else if(phase==='fly')manual(keys,dt);
    else if(phase==='return')rewind(dt);
    synchronize();
  }
  function sync(camera){
    if(overlook&&transferView()){watchTransfer(camera,pos,rig.station.letter,elevation);return;}
    const bayY=pos.y-height;
    if(camera.zoom!==1){camera.zoom=1;camera.updateProjectionMatrix();}
    if(chase){
      // Fold the chase arm into the opening before it reaches the roof.
      // The same curve in reverse brings the camera back into the hangar.
      const offset=vector(11.31,10.28,23.22);
      if(!outside()&&bayY<42){
        const a=ease((bayY-deck)/7),b=ease((bayY-7)/15),c=ease((bayY-22)/20);
        offset.set(blend(blend(-13.18,-7,a)-2.2*b,11.31,c),
          blend(blend(6.38,13.2,a),10.28,c),blend(blend(-16.68,-10.86,a)+19.1*b,23.22,c));
        camera.position.copy(pos).add(offset.applyQuaternion(upright(heading,pitch)));
        camera.lookAt(pos.x,pos.y+.75*(1-c),pos.z);
      }else{
        world.behind(pos,offset.applyQuaternion(upright(heading,pitch)),camera.position);
        camera.lookAt(pos);
      }
    }else{
      const bodyLook=body.getWorldQuaternion(new T.Quaternion());
      const eye=body.localToWorld(seat.clone());
      const aim=bodyLook.multiply(upright(lookX,lookY-.083+.151*ease((bayY-26)/90)));
      if(phase==='sit'||phase==='stand'){
        const u=phase==='sit'?t/1.47:1-t/1.47;
        camera.position.copy(walkEye).lerp(eye,ease(u/.84));
        camera.position.y=blend(walkEye.y,eye.y,ease((u-.68)/.32));
        camera.quaternion.copy(walkLook).slerp(aim,ease(u));
      }else{
        camera.position.copy(eye);camera.quaternion.copy(aim);
      }
    }
    camera.updateMatrixWorld();
  }
  function hit(point,target=body){
    const p=target.worldToLocal(point.clone());
    const seat=p.x> -1.31&&p.x< -.416&&p.y>.36&&p.y<1.52&&p.z< -7.999&&p.z> -9.14;
    const panel=p.x> -1.65&&p.x< -.093&&p.z> -10.55&&p.z< -8.983&&p.y>.59&&p.y<1.2;
    return seat||panel;
  }
  return {enter,use,turn,toggleView,toggleWindow,update,sync,hit,
    get bay(){return rig.station.letter;},
    get observation(){return watchLocation(rig.station.letter,pos.y,elevation);},
    get canWatch(){return transferView();},
    get watching(){return overlook&&transferView();},
    get engaged(){return engaged();},
    get phase(){return phase;},
    get chase(){return chase;},
    get label(){return helmLabel(phase,t);},
    get progress(){
      if(phase==='depart'||phase==='dock')return Math.round(100*(phase==='depart'?t/launchTime:1-t/launchTime));
      if(phase==='circuit')return Math.round(100*t/circuitTime);
      if(phase==='return')return Math.round(100*traversed/(total||1));
      return null;
    },
    get coordinates(){
      if(seated())return 'Pilot seat';
      return (avoid?'Clearance limit · ':'')+Math.round(speed)+' m/s · Y '+Math.round(pos.y)+' m';
    },
    get speed(){return speed;},
    get heading(){return heading;},
    get blocked(){return avoid;},
    get position(){return pos.clone();}
  };
}
