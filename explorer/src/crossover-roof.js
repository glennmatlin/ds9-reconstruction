import {box} from './parts.js';
import layout from '../blender/src/exterior-crossover-roof.json' with {type:'json'};

// Each compact pair spans two measured ribs and their 0.51 m gap. A
// shallow atlas groove separates the pair at the actual midpoint.
const slats=layout.panels.flatMap(panel=>Array.from({length:9},(_,i)=>{
  const x=panel.center+(i-4)*2.58;
  if(panel.count===10&&i===0)return [{x:x-.645,length:.78},{x:x+.645,length:.78}];
  return [{x,length:2.07}];
}).flat());

function plate(group,material,index){
  const p=layout.panels[index],height=layout.panel_top-layout.panel_bottom;
  const item=box(group,material,p.center,(layout.panel_top+layout.panel_bottom)/2,0,p.length,height,p.width);
  item.geometry=item.geometry.clone();
  const a=item.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
    if(a.getY(i)>0){
      a.setX(i,a.getX(i)*(1-2*layout.panel_taper/p.length));
      a.setZ(i,a.getZ(i)*(1-2*layout.panel_taper/p.width));
    }
  }
  item.geometry.computeVertexNormals();
  item.name='Crossover access plate '+(index+1);
  return item;
}

function slat(group,material,index,omit){
  const p=slats[index],height=layout.slat_top-layout.slat_bottom;
  const item=box(group,material,p.x,(layout.slat_top+layout.slat_bottom)/2,0,
    p.length,height,layout.slat_width);
  if(omit){
    item.geometry=item.geometry.clone();
    const n=item.geometry.attributes.normal;
    item.geometry.setIndex(Array.from(item.geometry.index.array).filter(i=>n.getY(i)!==-1));
    item.geometry.clearGroups();
  }
  item.name='Crossover service strip rib '+index;
  return item;
}

export function roofTrackPiece(group,material,side,index,omit){
  const ordinal=index+(side===1?23:0);
  if(ordinal===0)return plate(group,material,0);
  return slat(group,material,ordinal,omit);
}

export function roofCenterPiece(group,material,index,omit=false){
  if(index===1)return slat(group,material,0,omit);
  return plate(group,material,index-1);
}
