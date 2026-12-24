import {PerspectiveCamera} from 'three';
import {pylon,transit} from './pylon-camera.js';

export function pylonPass({prepare,resize,invalidate,fly}){
  const id=name=>document.getElementById(name);
  const panel=id('passPanel'),seek=id('passSeek'),play=id('passPlay');
  const camera=new PerspectiveCamera(32,4/3,.05,18000);
  let elapsed=0,last=null,playing=false,wide=false;
  const selector=id('passTrack');
  let path=pylon;

  function refresh(){
    const n=path.frameNumber(elapsed);
    const label=playing?'Pause':n===path.totalFrames?'Replay':'Play';
    if(play.textContent!==label)play.textContent=label;
    if(seek.value!==String(n))seek.value=n;
    id('passCounter').textContent=String(n).padStart(3,'0')+' / '+path.totalFrames;
    seek.setAttribute('aria-valuetext','Frame '+n+' of '+path.totalFrames);
    path.poseCamera(camera,n,wide);
    invalidate();
  }
  function toggle(){
    if(!playing&&path.frameNumber(elapsed)===path.totalFrames)elapsed=0;
    playing=!playing;last=null;
    refresh();
  }
  function select(frame){
    elapsed=(Math.max(1,Math.min(path.totalFrames,frame))-1)/path.frameRate;
    playing=false;last=null;
    refresh();
  }
  function shape(isWide){
    wide=isWide;
    id('passClassic').setAttribute('aria-pressed',String(!wide));
    id('passWide').setAttribute('aria-pressed',String(wide));
    resize();refresh();
  }
  function choose(film,frame){
    path=film==='transit'?transit:pylon;
    selector.value=path===transit?'transit':'pylon';
    seek.setAttribute('aria-label',path.title+' frame');
    seek.max=path.totalFrames;
    select(frame);
  }
  function open({frame=1,wide=false,autoplay=true,film=selector.value}={}){
    if(panel.open)return;
    prepare();
    panel.showModal();
    choose(film,frame);
    shape(wide);
    if(autoplay&&!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle();
  }
  const size=()=>path.pictureSize(innerWidth,innerHeight,wide);
  function close(takeover){
    if(!panel.open)return;
    playing=false;last=null;
    panel.close();
    resize();
    if(takeover)fly(camera,path.takeoverLens(size().height,innerHeight));
    else id('showPass').focus({preventScroll:true});
  }
  function tick(now){
    if(!playing||document.hidden){last=null;return;}
    const prior=path.frameNumber(elapsed);
    if(last!==null)elapsed=Math.min(path.duration,elapsed+Math.max(0,now-last)/1000);
    last=now;
    if(elapsed>=path.duration)playing=false;
    if(!playing||path.frameNumber(elapsed)!==prior)refresh();
  }
  panel.addEventListener('cancel',e=>{e.preventDefault();close(false);});
  panel.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target===selector)return;
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')select(path.frameNumber(elapsed)+(e.code==='ArrowRight'?1:-1));
    else if(e.code==='Home'||e.code==='End')select(e.code==='Home'?1:path.totalFrames);
    else if(e.code==='Space'&&e.target.tagName!=='BUTTON'){if(!e.repeat)toggle();}
    else if(e.code==='KeyF'){e.stopPropagation();close(true);}
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{last=null;});
  seek.addEventListener('input',()=>select(Number(seek.value)));
  seek.addEventListener('pointerdown',()=>{if(playing)toggle();});
  selector.addEventListener('change',()=>{
    choose(selector.value,1);
    resize();refresh();
  });
  id('showPass').onclick=()=>open();
  id('passClose').onclick=()=>close(false);
  id('passFly').onclick=()=>close(true);
  id('passClassic').onclick=()=>shape(false);
  id('passWide').onclick=()=>shape(true);
  play.onclick=toggle;
  return {get active(){return panel.open;},open,camera,tick,size};
}
