import * as T from 'three';
import {deck} from './ring-layout.js';

// Painted onto the actual tilted pilot console, so it is also visible from
// the aisle and the other seats. The offline model has physical key geometry
// behind this live instrument.
export function instruments(control,{body,berth,station:{pose:bay,letter}},index){
  if(typeof document==='undefined')return ()=>{};
  const idle={position:{...bay,y:deck},heading:berth.angle,speed:0,phase:'foot',progress:null};
  const surface=document.createElement('canvas');
  surface.width=1184;surface.height=576;
  const ctx=surface.getContext('2d',{alpha:false});
  const map=new T.CanvasTexture(surface);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const screen=new T.Mesh(new T.PlaneGeometry(1.188,.578),new T.MeshBasicMaterial({map,toneMapped:false}));
  screen.name='Flight instruments';screen.position.set(-.815,.964,-9.811);
  screen.rotation.x=-Math.PI/2+.22;
  body.add(screen);
  const ink='#101320',soft='#393d5b',lilac='#b8b9ef',copper='#ffad6a',mint='#6de2d1',pale='#ffedcd';
  function stripe(x,y,w,h,color,r=11){
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function word(x,y,text,size,color=pale,align='left'){
    ctx.font='600 '+size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,x,y);
  }
  function ring(r,color,weight=4){
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke();
  }
  let prior='';
  return ()=>{
    const ship=control.bay===letter?control:idle;
    const p=ship.position;
    const id=[ship.phase,Math.round(p.x),Math.round(p.y),Math.round(p.z),Math.round(ship.heading*150),ship.progress,Math.round(ship.speed),ship.blocked].join('-');
    if(id===prior)return;
    prior=id;
    ctx.fillStyle='#070914';ctx.fillRect(0,0,1184,576);
    stripe(6,6,1172,564,ink,52);
    stripe(23,21,244,57,copper,28);word(145,62,'DANUBE',37,ink,'center');
    stripe(277,21,612,57,soft,9);stripe(901,21,114,57,lilac,9);stripe(1026,21,135,57,mint,28);
    const phase=ship.blocked?'HOLD POSITION':({foot:'BAY '+letter,ready:'PREFLIGHT',fly:'MANUAL',circuit:'CIRCUIT',return:'RETURN',depart:'DEPARTURE',dock:'APPROACH'}[ship.phase]||'STANDBY');
    word(301,63,phase,36);
    word(1093,60,String(index+1).padStart(2,'0'),32,ink,'center');
    ctx.save();
    ctx.translate(324,294);
    for(let j=-2;j<=2;j++){
      stripe(-253,j*68-1,506,2,soft,0);
      stripe(j*75-1,-182,2,364,soft,0);
    }
    const scale=158/Math.max(760,Math.hypot(p.x,p.z)*1.19);
    stripe(-209,-2,418,4,soft,0);
    ring(649*scale,lilac,7);ring(263*scale,lilac,6);ring(114*scale,copper,8);
    for(let j=0;j<6;j++){
      ctx.save();ctx.rotate(j*Math.PI/3);
      stripe(114*scale,-3,scale*(j%2?141:530),6,lilac,1);
      if(j%2===0)stripe(649*scale-10,-10,20,20,copper,5);
      ctx.restore();
    }
    stripe(bay.x*scale-8,bay.z*scale-8,16,16,mint,6);
    ctx.translate(p.x*scale,p.z*scale);ctx.rotate(-ship.heading);
    ctx.beginPath();ctx.moveTo(0,-29);ctx.lineTo(15,17);ctx.lineTo(0,10);ctx.lineTo(-15,17);
    ctx.closePath();ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.stroke();ctx.fillStyle=mint;ctx.fill();
    ctx.restore();
    stripe(633,103,14,355,copper,7);
    const readouts=[['SPEED',Math.round(ship.speed),'M/S'],['HEIGHT',Math.round(p.y),'M'],['BAY  '+letter,Math.round(Math.hypot(p.x-bay.x,p.z-bay.z,p.y-deck)),'M']];
    readouts.forEach(([title,value,unit],i)=>{
      const y=151+i*119;
      word(689,y+11,title,35,lilac);
      word(1057,y+24,String(value),69,mint,'right');word(1074,y+18,unit,29,copper);
      stripe(690,y+45,444,6,soft,3);
    });
    const progress=ship.progress;
    for(let j=0;j<14;j++){
      const c=progress===null?[copper,lilac,lilac,mint,'#efa2a8'][j%5]:j*100/14<progress?mint:soft;
      stripe(39+j*80,502,69,44,c,12);
    }
    map.needsUpdate=true;
  };
}
