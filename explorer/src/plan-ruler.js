// Measure on a paused copy. Movement and changes of scale can't shift the
// first point under a visitor walking through a long corridor.
export function planRuler(dialog,source){
  const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d');
  const label=dialog.querySelector('h2'),readout=dialog.querySelector('output');
  const clear=dialog.querySelector('[data-clear]');
  const points=[];
  let scale;
  const draw=()=>{
    ctx.drawImage(source,0,0);
    if(points.length===2){
      const [a,b]=points;
      const distance=Math.hypot(b.x-a.x,b.y-a.y)/scale;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
      ctx.lineWidth=7;ctx.strokeStyle='#0e192b';ctx.stroke();
      ctx.lineWidth=3;ctx.strokeStyle='#ffbb66';ctx.stroke();
      readout.textContent=distance.toFixed(2)+' m in plan. Select another point to start again.';
    }else readout.textContent=points.length?'Choose the second point.':'Select two points to measure the horizontal distance.';
    for(const p of points){
      ctx.beginPath();ctx.arc(p.x,p.y,7.5,0,2*Math.PI);
      ctx.fillStyle='#ffc876';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#0e192b';ctx.stroke();
    }
    clear.disabled=!points.length;
  };
  canvas.onclick=e=>{
    const rect=canvas.getBoundingClientRect();
    if(points.length===2)points.length=0;
    points.push({x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height});
    draw();
  };
  clear.onclick=()=>{points.length=0;draw();};
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  return title=>{
    label.textContent=title;
    canvas.width=source.width;canvas.height=Number(source.dataset.plotHeight);
    scale=Number(source.dataset.pixelsPerMeter);
    points.length=0;draw();
    dialog.showModal();
  };
}
