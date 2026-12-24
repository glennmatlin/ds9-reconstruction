import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {hullNear,navigation} from '../src/navigation.js';
import {station} from '../src/station.js';
import {transit,duration,frameNumber,frameRate,linkedFrame,pictureSize,poseCamera,takeoverLens,totalFrames} from '../src/pylon-camera.js';

const view=(camera,x,y,z,width,height)=>{
  const point=new T.Vector3(x,y,z).project(camera);
  return new T.Vector2(width*point.x/2,-height*point.y/2);
};

test('the station marker matches independently measured Blender coordinates in both crops',t=>{
  // browser_pass.py projects the fixed marker with Blender world_to_camera_view.
  const measured=[[1,2002.75589,755.08750],[45,1955.85571,943.10499],[64,1971.75842,874.51425],
    [90,2199.45076,212.53228],[136,2312.26662,151.79827],[180,2304.08455,237.99103]];
  const camera=new T.PerspectiveCamera(32,1,.05,18000);
  let worst=0;
  for(const [n,u,v] of measured)for(const wide of [false,true]){
    poseCamera(camera,n,wide);
    const screen=view(camera,302.5,476,6,wide?3840:2880,2160);
    worst=Math.max(worst,screen.distanceTo(new T.Vector2(u-1920,v-1080)));
  }
  t.diagnostic('Largest 2160-line projection difference '+worst.toFixed(5)+' px');
  assert.ok(worst<.005,worst);
});

test('taking control retains eye, roll, aim and screen scale on every frame',t=>{
  const shot=new T.PerspectiveCamera(32,1,.05,18000);
  const nav=navigation(new T.Group());
  let worst=0,samples=0;
  for(const [width,height] of [[1360,900],[390,844],[320,568],[844,390]]){
    nav.resize(width,height);
    for(const wide of [false,true]){
      const box=pictureSize(width,height,wide);
      for(let n=1;n<=totalFrames;n++){
        poseCamera(shot,n,wide);
        nav.flyFrom(shot,takeoverLens(box.height,height));
        assert.ok(nav.flying&&!nav.orthographic&&nav.active===-1);
        assert.ok(shot.position.equals(nav.camera.position));
        assert.ok(shot.quaternion.equals(nav.camera.quaternion));
        nav.turn(0,0);
        const a=view(shot,302.5,476,6,box.width,box.height);
        const b=view(nav.camera,302.5,476,6,width,height);
        worst=Math.max(worst,a.distanceTo(b));
        assert.ok(worst<1e-6,worst);
        samples++;
      }
    }
  }
  assert.equal(samples,1440);
  nav.mode(false);nav.mode(true);
  assert.equal(nav.camera.fov,62);
  t.diagnostic(samples+' handoffs, largest shift '+worst.toExponential(2)+' px');
});

test('the camera uses the available depth range without trimming exterior surfaces',t=>{
  const model=station(),point=new T.Vector3();
  model.updateMatrixWorld(true);
  let radius=0;
  model.traverse(o=>{
    if(!o.isMesh)return;
    const vertices=o.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)radius=Math.max(radius,point.fromBufferAttribute(vertices,i).applyMatrix4(o.matrixWorld).length());
  });
  assert.ok(radius>700&&radius<900,radius);
  const cam=new T.PerspectiveCamera(32,1,.05,18000);
  for(let i=0;i<=716;i++){
    poseCamera(cam,1+i/4,false);
    const farthest=cam.position.length()+radius;
    const resolution=farthest*farthest/(cam.near*(2**24-1));
    assert.ok(resolution<.06,[i,resolution]);
    assert.ok(cam.near===4||cam.near<(cam.position.length()-radius)/30);
  }
  const nav=navigation(new T.Group());nav.flyFrom(cam,40);
  const far=nav.camera.near;
  nav.update(new Set(['KeyW','ShiftLeft']),1);
  assert.ok(far>30&&nav.camera.near<far);
  assert.equal(hullNear(new T.Vector3(810,0,0),.14),.14);
  t.diagnostic('Hull radius '+radius.toFixed(3)+' m. Close and distant clipping verified at 717 samples.');
});

test('film time and links choose a numbered frame with a stable start and end',()=>{
  assert.ok(Math.abs(duration-7.5075)<1e-12);
  assert.equal(frameNumber(2.64),64);
  for(let n=1;n<=180;n++)assert.equal(frameNumber((n-1)/frameRate),n);
  assert.equal(frameNumber(999),180);
  assert.deepEqual(linkedFrame('#pylon-pass'),{autoplay:true,frame:1,wide:false});
  assert.deepEqual(linkedFrame('#pylon-pass?frame=64&shape=16x9'),{autoplay:false,frame:64,wide:true});
  for(const raw of ['-1','181','3.2','x','Infinity']){
    assert.equal(linkedFrame('#pylon-pass?frame='+raw).frame,1);
  }
  assert.equal(linkedFrame('#pylon-coupling'),null);
});

test('the transit track follows the 42 mm Blender camera and preserves scale on takeover',t=>{
  const camera=new T.PerspectiveCamera(32,1,.05,18000);
  const nav=navigation(new T.Group());
  const guide=[[1,1945.39948,907.51031],[24,1881.89701,925.77963],[36,1848.94409,935.93100],
    [63,1775.27069,960.29644],[84,1718.43922,980.69432],[96,1686.15635,992.91039]];
  const marker=[302.5,476,6];
  assert.equal(transit.totalFrames,96);
  assert.equal(transit.frameNumber(transit.duration),96);
  assert.equal(transit.frameNumber(-1),1);
  assert.ok(Math.abs(transit.duration-4.004)<1e-8);
  assert.deepEqual(linkedFrame('#blue-transit?frame=96&shape=16x9'),
    {film:'transit',autoplay:false,wide:true,frame:96});
  assert.equal(linkedFrame('#blue-transit?frame=97').frame,1);
  assert.equal(linkedFrame('#blue-transit').autoplay,true);
  let worst=0,shift=0,samples=0;
  for(const wide of [true,false]){
    for(const [n,u,v] of guide){
      transit.poseCamera(camera,n,wide);
      const pt=view(camera,...marker,wide?3840:2880,2160);
      worst=Math.max(worst,pt.distanceTo(new T.Vector2(u-1920,v-1080)));
    }
    for(const [width,height] of [[1360,900],[390,844],[320,568],[844,390]]){
      const box=transit.pictureSize(width,height,wide);
      nav.resize(width,height);
      for(let n=1;n<=transit.totalFrames;n++){
        transit.poseCamera(camera,n,wide);
        assert.ok(camera.position.length()+726<camera.far);
        assert.ok(camera.position.length()-726>camera.near);
        nav.flyFrom(camera,transit.takeoverLens(box.height,height));
        assert.ok(nav.flying&&nav.camera.position.equals(camera.position));
        assert.ok(nav.camera.quaternion.equals(camera.quaternion));
        nav.turn(0,0);
        const from=view(camera,...marker,box.width,box.height);
        shift=Math.max(shift,from.distanceTo(view(nav.camera,...marker,width,height)));
        samples++;
      }
    }
  }
  t.diagnostic('Transit marker error '+worst.toFixed(6)+' px, handoff shift '+shift.toExponential(2)+' px');
  assert.equal(samples,768);
  assert.ok(worst<.005&&shift<1e-6);
});
