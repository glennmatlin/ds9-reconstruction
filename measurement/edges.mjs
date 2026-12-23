import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

// Work on the unmodified RGB values in memory. Never rewrite a reference.
export function luminance(file,w,h) {
  const rgb=execFileSync('magick',[file,'-depth','8','rgb:-'],{maxBuffer:24*1024**2});
  assert.equal(rgb.length,w*h*3);
  const grey=new Float32Array(w*h);
  for(let i=0;i<grey.length;i++){
    grey[i]=.2126*rgb[3*i]+.7152*rgb[3*i+1]+.0722*rgb[3*i+2];
  }
  return grey;
}
function smooth(pixels,w,step){
  const out=pixels.slice();
  for(let i=2*w;i<pixels.length-2*w;i++){
    out[i]=(pixels[i-2*step]+4*pixels[i-step]+6*pixels[i]+4*pixels[i+step]+pixels[i+2*step])/16;
  }
  return out;
}
function thin(grey,w,h) {
  const f=smooth(smooth(grey,w,1),w,w);
  const strength=new Float32Array(f.length),across=new Int16Array(f.length);
  for(let i=3*w;i<f.length-3*w;i++){
    const x=(f[i-w+1]-f[i-w-1]+2*(f[i+1]-f[i-1])+f[i+w+1]-f[i+w-1])/4;
    const y=(f[i+w-1]-f[i-w-1]+2*(f[i+w]-f[i-w])+f[i+w+1]-f[i-w+1])/4;
    const a=Math.abs(x),b=Math.abs(y);
    strength[i]=Math.hypot(x,y);
    across[i]=a*2.414<b?w:b*2.414<a?1:x*y>0?w+1:w-1;
  }
  const out=new Float32Array(f.length);
  for(let y=4;y<h-4;y++)for(let x=4;x<w-4;x++){
    const i=y*w+x,s=strength[i],d=across[i];
    if(s>=4.5&&s>=strength[i-d]&&s>strength[i+d])out[i]=s;
  }
  return out;
}
function turn(points,a,b,w,keep) {
  if(b-a<2)return;
  const x=points[a]%w,y=Math.floor(points[a]/w);
  const dx=points[b]%w-x,dy=Math.floor(points[b]/w)-y;
  let top=.7*Math.max(1,Math.hypot(dx,dy)),best=-1;
  for(let i=a+1;i<b;i++){
    const distance=Math.abs((points[i]%w-x)*dy-(Math.floor(points[i]/w)-y)*dx);
    if(distance>top){best=i;top=distance;}
  }
  if(best<0)return;
  turn(points,a,best,w,keep);
  keep.push(points[best]);
  turn(points,best,b,w,keep);
}

// Preserve connected strokes without linking across gaps. The weak group
// includes paint, printed text, reflections and cast shadows.
export function edgePaths(grey,w,h) {
  assert.equal(grey.length,w*h);
  return strokes(thin(grey,w,h),w,h);
}
export function strokes(on,w,h) {
  assert.equal(on.length,w*h);
  const bins=[[],[],[]];
  const steps=[1,w,-1,-w,w+1,w-1,1-w,-w-1];
  const degree=i=>steps.reduce((n,d)=>n+(on[i+d]?1:0),0);
  for(let pass=0;pass<2;pass++)for(let i=0;i<on.length;i++){
    if(!on[i]||(!pass&&degree(i)>1))continue;
    const track=[i];
    let pos=i,peak=on[i],total=0,previous=0;
    while(on[pos]){
      peak=Math.max(peak,on[pos]);
      total+=on[pos];
      on[pos]=0;
      let next=0,best=-Infinity;
      for(const d of steps){
        if(!on[pos+d])continue;
        const u=step=>step-w*Math.round(step/w),v=step=>Math.round(step/w);
        const score=(u(previous)*u(d)+v(previous)*v(d))/Math.hypot(u(d),v(d))+
          Math.min(1,on[pos+d]/60)*.5;
        if(score>best){best=score;next=d;}
      }
      if(!next)break;
      pos+=next;
      previous=next;
      track.push(pos);
    }
    if(track.length<5||peak<9)continue;
    const keep=[i];
    turn(track,0,track.length-1,w,keep);
    keep.push(track.at(-1));
    const s=total/track.length;
    const bin=s>37?2:s>14?1:0;
    bins[bin].push('M'+keep.map(k=>(k%w)+','+Math.floor(k/w)).join(' '));
  }
  return {w,h,strokes:bins.map(b=>b.length),paths:bins.map(b=>b.join(''))};
}
