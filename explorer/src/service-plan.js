import {ops} from './ops-layout.js';
import {atRing,deck,locate,ringLevel} from './ring-layout.js';

// Printed pp. 28 and 38 fix the vertical offset and the computer symmetry
// plane. I use the Ops pit as the reference. These IDs index navigation
// meshes, independently of any station level numbers.
export const interfaceY=ops.base-136.1084;
export const hub=15.84,railY=-6.35;
export const processors=[60,180,300].map(theta=>atRing(theta,36));
export const six=Array.from({length:6},(_,i)=>60*i);
export const chambers=six.map(theta=>atRing(theta,43.2));
export const tanks=six.map(theta=>atRing(theta,34.20));
export const reserves=six.map(theta=>atRing(theta,23.12));
// Page 47 puts the horizontal tanks above the vertical surge vessels.
// Page 99 names Levels 30 and 32. The ledge height and aisle are fitted.
export const bulkGallery=Object.freeze({
  key:'bulk',title:'Bulk tank gallery',y:-88.90,outer:27.25,
  ledge:-83.56,back:41.85,axis:-77.64,top:-72.35
});
export const surgeAxis=bulkGallery.y;
export const coolerRadius=24.30;
export const coolers=six.map(theta=>atRing(theta,coolerRadius));
export const laboratories=six.map((theta,i)=>({...atRing(theta,38),theta,
  label:'Low-g laboratory '+(i+1)}));
export const shops=[0,30,90,120,150,210,240,270,330].map((theta,i)=>({
  ...atRing(theta,58),theta,kind:i%3?'spares':'fabrication',
  label:(i%3?'Stores ':'Fabrication ')+(i+1)
}));
// The peripheral floor below the six chamber wells climbs with the
// saucer. The walking deck above the wells stays level.
export const chamberSump=Object.freeze({radius:49.90,slope:.415});
export const sumpHeight=(plant,r)=>plant.bottom+Math.max(0,r-chamberSump.radius)*chamberSump.slope;
export const plants=[
  {key:'computer',name:'Computers',title:'Computer cores',level:12,y:interfaceY-1.60,
    outer:54,bottom:interfaceY-22.65,top:-21.75,marks:processors},
  {key:'labs',name:'Laboratories',title:'Environmental laboratories',level:13,y:-66.60,
    outer:38,top:-58.28,rooms:laboratories},
  {key:'generator',name:'Generator',title:'Fusion chamber gallery',level:14,y:-136.4,
    outer:60.5,bottom:-150.68,top:-119.12,marks:chambers},
  {key:'shops',name:'Workshops',title:'Fabrication and stores',level:15,y:-17.12,
    outer:58,top:-11.06,rooms:shops},
  {key:'fuel',name:'Tank hall',title:'Lower core tank hall',level:16,y:-97.40,
    outer:bulkGallery.outer,bottom:-99.6,top:bulkGallery.y-.176,marks:reserves},
  {key:'air',name:'Circulation',title:'Air circulation',level:17,y:-116.60,
    outer:27.88,top:-110.05,marks:coolers}
];
export const plantFor=level=>plants[level-12];
const options=[[1,2,3],[2,3,0],[3,0,1],[0,1,2]];
const port=(theta,r,y,index,name,level)=>{
  const p=atRing(theta,r);
  const [x,z]=locate(p,0,-1.42);
  return {...p,index,theta,level,name,world:{...p,y:y-deck},
    center:{x,z,y:y-deck,angle:p.angle}};
};

function line(theta,id,title,floors){
  const stops=[
    port(theta,77.6,deck,0,'Core ring',ringLevel),
    ...floors.map(({y,name,level},i)=>port(theta,hub,y,i+1,name,level))
  ];
  const name=title+' lift';
  function route(from,to,rider){
    const a=stops[from].center,b=stops[to].center,under=p=>({...p,y:railY-deck});
    const path=from===to?[a]:from===0||to===0?[a,under(a),under(b),b]:[a,b];
    const legs=path.slice(1).map((end,i)=>{
      const start=path[i],length=Math.hypot(end.x-start.x,end.z-start.z,end.y-start.y);
      // With cubic easing the peak speed is 1.5 times the mean.
      return {start,end,length,duration:Math.max(1.54,Math.sqrt(length)*.73,length*1.5/17)};
    });
    return {from,to,rider,legs,t:0,arrived:from===to,progress:from===to?1:0,
      total:legs.reduce((v,l)=>v+l.length,0)};
  }
  return {id,name,theta,stops,sign:'LIFT '+id+' / '+title.toUpperCase(),width:3.6,
    kind:'service',choices:options,route,call:'Call '+name.toLowerCase()};
}
export const serviceLines=[line(90,4,'Engineering',plants.slice(0,3)),line(270,5,'Utility',plants.slice(3))];
export function entry(area){
  const line=serviceLines.find(l=>l.stops.some(s=>s.level===area.level));
  return line.stops.find(s=>s.level===area.level);
}
export function workSite(area,p){
  for(const item of area.rooms??[]){
    const dx=p[0]-item.x,dz=p[1]-item.z;
    const across=dx*Math.cos(item.angle)-dz*Math.sin(item.angle);
    const depth=dx*Math.sin(item.angle)+dz*Math.cos(item.angle);
    if(depth>0&&Math.abs(across)<(item.kind?8.2:10.1))return item;
  }
}
export function plantName(area,p){return workSite(area,p)?.label??area.title;}

export function staffMap(area){
  const side=area.rooms?area.outer+(area.key==='shops'?15.4:18.4):area.outer;
  const size=Math.ceil(side+3.5);
  const stop=entry(area);
  const labels=[[0,0,area.level<15?'Lift 4':'Lift 5']];
  if(area.rooms)for(const room of area.rooms)labels.push([...locate(room,0,6),room.label]);
  if(area.marks)for(const [i,{x,z}] of area.marks.entries()){
    const name={generator:'Chamber',computer:'Core',air:'Air',fuel:'Surge tank'}[area.key];
    labels.push([x,z,name+' '+(i+1)]);
  }
  return {title:area.title,bounds:[-size,-size,size,size],start:locate(stop,0,2.4),labels};
}
