import {group,box,batch} from './parts.js';
import {locate,deck} from './ring-layout.js';
import {place} from './express.js';

export const liftRecess=.36;
export function verticalLine(theta,id,name,sign,p,landings){
  const stops=landings.map(({level,number,y},index)=>{
    const world={...p,y:y-deck};
    const [x,z]=locate(p,0,-1.42);
    return {...p,world,theta,name:'Level '+number,level,index,center:{...world,x,z}};
  });
  const choices=stops.map((_,i)=>stops.slice(1).map((_,k)=>(k+i+1)%stops.length));
  function route(from,to,rider){
    const start=stops[from].center,end=stops[to].center;
    const length=Math.abs(start.y-end.y);
    const legs=from===to?[]:[{start,end,length,duration:Math.sqrt(length)*.91}];
    return {from,to,rider,legs,t:0,arrived:from===to,progress:from===to?1:0,total:length};
  }
  return {id,name,theta,stops,sign,width:3.6,kind:'housing',
    choices,route,call:'Call '+name.toLowerCase()};
}

export function shaft(m,line,floors){
  const g=group(line.name+' shaft');
  const low=floors.at(-1).y-deck-.36,high=floors[0].y-deck+3.40,length=high-low;
  for(const x of [-1.589,1.589]){
    box(g,m.charcoal,x,low+length/2,-1.59,.152,length,3.19);
    box(g,m.bronze,.955*x,low+length/2,-1.49,.077,length,.162);
  }
  box(g,m.wall,0,low+length/2,-3.067,3.19,length,.134);
  for(const y of [low,high])box(g,m.charcoal,0,y,-1.552,3.38,.12,3.155);
  for(const [i,floor] of floors.entries()){
    const next=i===0?high:floors[i-1].y-deck;
    const top=floor.y-deck+3.302;
    const y=floor.y-deck;
    box(g,m.wall,0,(top+next)/2,.086,3.52,next-top,.132);
    // Terminate before the cabin plane. Its threshold and the fixed brass
    // lip cover the remaining 16 mm as the shutters open.
    box(g,m.deck,0,y-.071,liftRecess/2+.03,3.62,.136,liftRecess+.024);
    box(g,m.charcoal,0,y+3.29,liftRecess/2+.03,3.67,.155,liftRecess+.024);
    for(const sign of [-1,1]){
      box(g,m.wall,sign*1.753,y+1.64,liftRecess/2+.03,.149,3.29,liftRecess+.024);
    }
  }
  return place(batch(g),{...line.stops[0].world,y:0});
}
