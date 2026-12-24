import {armHeight,elevation} from './elevations.js';
import {spokes,arc,doorX,deck,ringLevel,locate as place} from './ring-layout.js';
import {rescueBanks} from './rescue-plan.js';
import {trunkDatum,trunkFor} from './trunk-plan.js';
import {address} from './housing-plan.js';
import {bladeDirectory} from './blade-stops.js';
import {columnAt} from './column-plan.js';
import {bladeAt} from './blade-plan.js';
import {annexAt} from './annex-plan.js';
import {supplyAt} from './supply-plan.js';
import {midFloor} from './midcore-plan.js';
import {roomDirectory} from './midcore-stops.js';
import {plantFor} from './service-plan.js';
import {landings} from './hangar-layout.js';
import {circuits,circuitPath} from './ring-plan.js';
import {atPort,returnPath,atInspection} from './port-four-plan.js';
import {cargoLink} from './cargo-link-plan.js';
import {secondaryPorts,secondarySill} from './port-layout.js';
import {stops} from './walk.js';
import {wardLevel} from './transport.js';
import {crownFloor,worldPoint,upperDatum} from './upper-plan.js';
import {bayUpper,bayHeight} from './bay-plan.js';
import {terminal} from './pylon-layout.js';

const routes=circuits.map(circuitPath);
const categories=['Command','Promenade','Gallery','Habitat','Docking','Runabouts','Pylons','Freight','Engineering','Mid-Core','Medical','Upper Core','Freight delivery','Provisions','Water and air','Pylon decks','Lower Core','Service circuits','Lifeboats'];
const area=(s,i)=>s.section?categories.indexOf(s.section):i===6||i===7||i===45||s.level===wardLevel?0:
  terminal(s.level)?6:i>=20&&i<=23||s.name.startsWith('Launch bay')?5:
    s.level===ringLevel?(Math.hypot(...s.point)>600?4:3):s.level?2:1;

function plot(canvas){
  const ctx=canvas.getContext('2d');
  ctx.setTransform(.42,0,0,.42,320,320);
  const dot=([x,z],r,fill)=>{
    ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  };
  const stroke=(points,color,w=5)=>{
    ctx.strokeStyle=color;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    ctx.stroke();
  };
  ctx.lineCap='round';
  dot([0,0],144,'#172e3a');
  for(const [r,w] of [[272,56],[651,65]]){
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
    ctx.lineWidth=w;ctx.strokeStyle='#183141';ctx.stroke();
  }
  for(const {theta,primary} of spokes){
    const path=[arc(theta,80),arc(theta,primary?doorX:272)];
    stroke(path,'#1e3a49',primary?46:18);
    stroke(path,'#82a9ba',5);
    if(primary)dot(path[1],13,'#ddaf72');
  }
  for(const {theta,end} of secondaryPorts){
    stroke([arc(theta,secondarySill),arc(theta,end)],'#c7945f',8);
    dot(arc(theta,end),8,'#ddaf72');
  }
  stroke([atInspection(-2.4),atInspection(39.4),...returnPath.toReversed(),atPort(652.3,-16)],'#d9a569',4.1);
  stroke(cargoLink.path,'#d9a569',3.7);
  for(const route of routes)stroke(route,'#bdd3dc');
  for(const {pose} of landings)dot([pose.x,pose.z],15,'#57cbc0');
  return point=>{
    const [x,z]=point;
    canvas.parentNode.style.setProperty('--x',(50+x*.42/6.4)+'%');
    canvas.parentNode.style.setProperty('--z',(50+z*.42/6.4)+'%');
  };
}

// Component drawings keep local datums. The directory reports the floor
// in the same station frame as the visitor and the exported cameras.
export function directoryLocation(s){
  const {level,point}=s,[x,z]=point;
  const site=terminal(level),upper=crownFloor(level);
  const staff=plantFor(level),home=address(level)??midFloor(level)??supplyAt(level)??annexAt(level)??bladeAt(level)??columnAt(level);
  const outside=!!home||!!staff;
  const position=outside||level===bayUpper?point:site?place(site.world,-z,x):worldPoint(level,point);
  const r=Math.round(Math.hypot(...position)),theta=(Math.round(Math.atan2(z,x)*180/Math.PI)+360)%360;
  const rise=armHeight(x,z),trunk=trunkFor(level);
  const read=(y,before,after='')=>({position,y,text:before+' · Y '+y.toFixed(2)+' m'+after});
  if(s.section==='Lifeboats'){
    const {pose}=rescueBanks.find(b=>b.id===s.bank);
    return read(s.y+armHeight(pose.x,pose.z),s.zone);
  }
  if(s.section==='Runabouts')return read(deck+bayHeight(level,point)+rise,'Habitat Ring',' · '+r+' m from core');
  if(s.blade)return read(home.y,s.blade+' · '+String(s.station).padStart(2,'0'));
  if(upper)return read(upperDatum(level,point)+elevation.core,'Level '+upper.number,' · '+r+' m from core');
  if(home&&(s.kind||level!==ringLevel)){
    const floor=trunk?trunkDatum(trunk,Math.hypot(...point)):home.y;
    // Level 13 is shared by Core lodgings and Habitat quarters.
    const frame=bladeAt(level)?0:trunk||level===ringLevel?rise:address(level)?elevation.habitat:elevation.core;
    const name=s.section==='Service circuits'?'Habitat '+home.number:s.kind??'Level '+home.number;
    return read(floor+frame,name,' · '+theta+'°');
  }
  if(staff)return read(staff.y+elevation.core,staff.name);
  return {position,text:outside?r+' m from core · '+theta+'°':site?.name};
}

export function stationDirectory(dialog,enter,release,visit){
  const list=dialog.querySelector('section'),search=dialog.querySelector('input');
  const title=dialog.querySelector('strong'),location=dialog.querySelector('output');
  const locate=plot(dialog.querySelector('canvas'));
  const items=categories.map(name=>{
    const row=document.createElement('div'),heading=document.createElement('h3');
    heading.textContent=name;row.append(heading);list.append(row);
    return {name,row,entries:[]};
  });
  const featured=new Set(stops.filter(s=>s.blade).map(s=>s.name));
  const destinations=[...stops,...roomDirectory,...bladeDirectory];
  const entries=destinations.map((s,i)=>{
    const group=items[area(s,i)];
    const node=document.createElement('button');
    node.textContent=s.name;
    if(s.blade&&i>=stops.length)node.dataset.deck=String(i);
    else if(s.kind)node.dataset.apartment=s.name.slice(-6);
    else node.dataset.destination=i;
    node.onclick=()=>{dialog.close();enter(i);};
    function show(){
      const {position,text}=directoryLocation(s);
      locate(position);
      title.textContent=s.name;
      location.textContent=text??group.name+' · central core';
      for(const b of list.querySelectorAll('[aria-current]'))b.removeAttribute('aria-current');
      node.setAttribute('aria-current','location');
    }
    node.onfocus=show;node.onpointerenter=show;
    group.row.append(node);
    const entry={node,show,duplicate:!!node.dataset.deck&&featured.has(s.name),kind:s.kind??node.dataset.deck,text:[s.name,group.name,s.kind,s.blade,s.role,s.zone,s.bank,s.blade?'Level '+s.station:''].filter(Boolean).join(' ').toLowerCase()};
    group.entries.push(entry);return entry;
  });
  function filter(){
    const query=search.value.trim().toLowerCase();
    for(const entry of entries){
      const hidden=entry.duplicate||!entry.text.includes(query)||(entry.kind&&query.length<2);
      if(entry.node.hidden!==Boolean(hidden))entry.node.hidden=Boolean(hidden);
    }
    for(const {entries,row} of items)row.hidden=entries.every(e=>e.node.hidden);
    const first=items.flatMap(i=>i.entries).find(e=>!e.node.hidden);
    dialog.querySelector('small').hidden=!!first;
    if(first)first.show();
    else {title.textContent='No matches';location.textContent='';}
    list.scrollTop=0;
  }
  search.oninput=filter;
  search.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing)return;
    e.preventDefault();e.stopPropagation();
    list.querySelector('[data-destination]:not([hidden]),[data-apartment]:not([hidden]),[data-deck]:not([hidden])')?.click();
  };
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-family]').onclick=()=>{dialog.close();visit();};
  return index=>{
    release();search.value=index>=stops.length?destinations[index]?.name??'':'';filter();
    dialog.showModal();list.scrollTop=0;
    (entries[index]??entries[0]).show();
  };
}
