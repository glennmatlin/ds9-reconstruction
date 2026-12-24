import * as T from 'three';
import {hullNear} from './navigation.js';
import pylonData from './pylon-track.json' with {type:'json'};
import transitData from './transit-track.json' with {type:'json'};

const browserAxis=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);

function cameraPath(track,title){
  const totalFrames=track.frames.length;
  const frameRate=track.fps;
  const duration=totalFrames/frameRate;
  const frameRatio=wide=>(wide?track.width:track.centre)/track.height;
  const frameNumber=seconds=>Math.min(totalFrames,1+Math.floor(Math.max(0,seconds)*frameRate+1e-8));

  const poses=track.frames.map(([x,y,z,qx,qy,qz,qw])=>({
    position:new T.Vector3(x,z,-y),
    rotation:new T.Quaternion(qx,qy,qz,qw).normalize().premultiply(browserAxis)
  }));

  function poseCamera(camera,frame,wide){
    const i=T.MathUtils.clamp(frame-1,0,totalFrames-1);
    const first=poses[Math.floor(i)],last=poses[Math.ceil(i)];
    camera.position.lerpVectors(first.position,last.position,i%1);
    camera.quaternion.slerpQuaternions(first.rotation,last.rotation,i%1);
    camera.near=hullNear(camera.position,4);
    camera.aspect=frameRatio(wide);
    camera.fov=track.verticalFov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Unmask the sides and top of the window without changing the projected scale.
  function takeoverLens(shotHeight,windowHeight){
    const focalPixels=shotHeight/(2*Math.tan(track.verticalFov*Math.PI/360));
    return 360/Math.PI*Math.atan(windowHeight/(2*focalPixels));
  }

  function pictureSize(width,height,wide){
    const padding=width<570?96:height<=460?52:72;
    const ratio=frameRatio(wide);
    const h=Math.min(width/ratio,Math.max(1,height-2*padding));
    return {width:h*ratio,height:h};
  }
  return {title,totalFrames,frameRate,duration,frameRatio,frameNumber,poseCamera,takeoverLens,pictureSize};
}

export const pylon=cameraPath(pylonData,'Pylon pass');
export const transit=cameraPath(transitData,'Blue transit');
export const {totalFrames,frameRate,duration,frameRatio,frameNumber,poseCamera,takeoverLens,pictureSize}=pylon;

export function linkedFrame(hash){
  const [name,query]=hash.split('?');
  if(name!=='#pylon-pass'&&name!=='#blue-transit')return null;
  const params=new URLSearchParams(query);
  const path=name==='#blue-transit'?transit:pylon;
  const frame=Number(params.get('frame'));
  const result={frame:Number.isInteger(frame)&&frame>=1&&frame<=path.totalFrames?frame:1,
    wide:params.get('shape')==='16x9',autoplay:!params.has('frame')};
  return path===transit?{...result,film:'transit'}:result;
}
