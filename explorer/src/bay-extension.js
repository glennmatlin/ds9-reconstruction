import {box,group} from './parts.js';
import {face} from './promenade-parts.js';

const threshold=18.75,rear=32.5,fore=-16,aft=8,top=12,skin=.18;

function panel(g,m,x,bottom,top,width,index){
  const w=width/2;
  const plate=(padding,lift,depth,material)=>{
    const left=x-w+padding,right=x+w-padding,b=bottom+lift,t=top-lift,c=.24;
    face(g,material,[[left+c,b],[right-c,b],[right,b+c],[right,t-c],[right-c,t],
      [left+c,t],[left,t-c],[left,b+c]],depth);
  };
  plate(0,0,.023,m.charcoal);
  plate(.078,.084,.042,m.metal);
  plate(.165,.167,.063,index%3===1?m.bronze:m.wall);
  const y=bottom+.39;
  box(g,m.charcoal,x,y,.071,width-.465,.086,.031);
  box(g,m.bronze,x,y-.055,.082,width-.61,.031,.036);
}

function lampRib(g,m,x,bottom,top,side){
  // Both decks use the canted pale strips and dark blocking in the manual.
  const shape=(width,lo,hi)=>{
    const along=y=>x+side*.31*(y-bottom)/(top-bottom);
    return [[along(lo)-width/2,lo],[along(lo)+width/2,lo],
      [along(hi)+width/2,hi],[along(hi)-width/2,hi]];
  };
  face(g,m.charcoal,shape(.36,bottom,top),.094);
  face(g,m.metal,shape(.252,bottom+.10,top-.10),.108);
  for(let i=0;i<7;i++){
    const y=bottom+.21+(top-bottom-.34)*i/7;
    face(g,i===0?m.amber:m.luminous,shape(.154,y,y+(top-bottom-.34)/7-.069),.119);
  }
}

function bulkhead(g,m,{x,z,angle,width,panelWidth=width}){
  const wall=group('Recessed hangar annex wall');
  wall.position.set(x,0,z);
  wall.rotation.y=angle;
  g.add(wall);
  box(wall,m.charcoal,0,top/2,-skin/2,width,top,skin);
  box(wall,m.metal,0,.192,.041,panelWidth,.384,.082);
  box(wall,m.bronze,0,.405,.081,panelWidth-.012,.053,.083);
  const count=Math.round(panelWidth/3.4);
  const pitch=(panelWidth-.30)/count;
  for(const [i,[bottom,high]] of [[.58,5.85],[6.45,11.64]].entries()){
    for(let j=0;j<count;j++)panel(wall,m,(j-(count-1)/2)*pitch,bottom,high,pitch-.18,j+i);
    for(let j=1;j<count;j+=2)lampRib(wall,m,(j-count/2)*pitch,bottom-.07,high+.065,j%4===1?1:-1);
  }
  for(const [y,h] of [[6.09,.274],[11.84,.16]]){
    box(wall,m.metal,0,y,.049,panelWidth-.012,h,.092);
    box(wall,m.bronze,0,y-.062,.098,panelWidth-.12,.037,.041);
  }
}

export function bayExtension(room,m,wall){
  const annex=group('Launch service annex shell');
  room.add(annex);
  const x=(threshold+rear)/2,z=(fore+aft)/2,width=rear-threshold,depth=aft-fore;
  box(annex,m.deck,x+skin/2,-.10,z,width+skin,.20,depth+2*skin);
  const sheetWidth=(width+skin)/4;
  for(let i=0;i<4;i++){
    const a=threshold+sheetWidth*i;
    for(const [offset,span,finish] of [[0,.06,m.charcoal],[.06,.16,m.luminous],[.22,sheetWidth-.22,m.metal]]){
      box(annex,finish,a+offset+span/2,top+.094,z,span,.188,depth+2*skin);
    }
  }
  bulkhead(annex,m,{x:rear,z,angle:-Math.PI/2,width:depth+2*skin,panelWidth:depth});
  bulkhead(annex,m,{x,z:fore,angle:0,width});
  bulkhead(annex,m,{x,z:aft,angle:Math.PI,width});
  wall(threshold,fore,rear,fore,.14);
  wall(rear,fore,rear,aft,.14);
  wall(rear,aft,threshold,aft,.14);
}
