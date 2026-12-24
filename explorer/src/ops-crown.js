import {
  BufferGeometry,CircleGeometry,CylinderGeometry,Float32BufferAttribute,MathUtils,Path,Shape,ShapeGeometry,Vector2,
} from 'three';
import {box,group,put} from './parts.js';
import {frame} from './transport.js';

const turn=2*Math.PI;
const rimCount=18,crownCount=12;
const rimStep=turn/rimCount,crownStep=turn/crownCount;
const viewportBearing=Math.PI/2-frame.angle;
const portOffsets=[-2.40,0,2.40];
const rimBase=[29.665,104.64],rimTop=[28.52,107.18];
const crownBase=[21.84,114.0],crownTop=[17.46,121.03];
const lowerBase=[28.0,99.0],lowerTop=[29.70,102.36];
const portHeight=106.02;

function depthAt(a,b,angle){
  const chord=Math.cos(angle*.5);
  return y=>chord*MathUtils.lerp(a[0],b[0],(y-a[1])/(b[1]-a[1]));
}

function trapezoid(a,b,span,gap){
  const w=a[0]*Math.sin(span*.5)-gap,v=b[0]*Math.sin(span*.5)-gap;
  return [[-w,a[1]],[w,a[1]],[v,b[1]],[-v,b[1]]];
}

function facing(g,name,angle){
  const part=group(name);
  part.rotation.y=Math.PI/2-angle;
  g.add(part);
  return part;
}

function sheet(g,m,name,out,depth,holes=[]){
  const vectors=points=>points.map(([u,y])=>new Vector2(u,y));
  const outline=new Shape(vectors(out));
  for(const h of holes)outline.holes.push(new Path(vectors(h).reverse()));
  const geom=new ShapeGeometry(outline);
  const pos=geom.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,depth(pos.getY(i)));
  geom.computeVertexNormals();
  const mesh=put(g,geom,m);
  mesh.name=name;
  return mesh;
}

function edge(g,m,name,a,b,outer,inner,flat=false){
  const positions=[],indices=[];
  for(const [depth,shape] of [[outer,a],[inner,b]]){
    for(const [u,y] of shape)positions.push(u,y,depth(y));
  }
  const segments=a.length===2?1:a.length;
  for(let i=0;i<segments;i++){
    const j=(i+1)%a.length,n=a.length;
    indices.push(i,j,j+n,i,j+n,i+n);
  }
  let geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  if(flat){
    geo=geo.toNonIndexed();
    geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
  }
  geo.computeVertexNormals();
  const part=put(g,geo,m);
  part.name=name;
  return part;
}

function ellipse(x,y,wide,high){
  return Array.from({length:10},(_,i)=>{
    const a=i*turn/10;
    return [x+Math.cos(a)*wide,y+Math.sin(a)*high];
  });
}

const lowered=(depth,delta)=>y=>depth(y)-delta;

// The three round openings are cut in the sloping platform plate. They
// stop at a dark backing before the continuous pressure hull underneath.
function platform(g,m,i,angle){
  const depth=depthAt(rimBase,rimTop,rimStep);
  const sockets=portOffsets.map(x=>ellipse(x,portHeight,.678,.556));
  const out=trapezoid(rimBase,rimTop,rimStep,.088);
  const outer=facing(g,'Triple-port platform sector '+(i+1),angle);
  const plate=i%5===0?m.light:m.hull;
  sheet(outer,plate,'Pierced platform facing',out,depth,sockets);
  sockets.forEach((hole,i)=>{
    const x=portOffsets[i],back=ellipse(x,portHeight,.547,.410);
    const seat=lowered(depth,.236);
    edge(outer,m.dark,'Rim port splayed bore',hole,back,depth,seat);
    sheet(outer,m.seam,'Rim port backing',back,seat);
  });
  const upperBase=[rimTop[0],rimTop[1]];
  const upperTop=[25.83,108.30];
  const apron=depthAt(upperBase,upperTop,rimStep);
  sheet(outer,m.light,'Platform crownward shoulder',trapezoid(upperBase,upperTop,rimStep,.091),apron);
  const foot=out.slice(0,2);
  edge(outer,m.hull,'Platform basal return',foot,[...foot],depth,lowered(depth,.255));
}

function lowerApron(g,m,i,angle){
  const part=facing(g,'Lower saucer apron '+(i+1),angle);
  const depth=depthAt(lowerBase,lowerTop,rimStep);
  const out=trapezoid(lowerBase,lowerTop,rimStep,.096);
  const outer=[[-3.61,99.30],[3.61,99.30],[3.45,100.79],
    [2.73,101.39],[1.42,101.57],[-1.42,101.57],[-2.73,101.39],[-3.45,100.79]];
  const inner=outer.map(([u,y])=>[u*.928,100.40+(y-100.40)*.897]);
  const inset=lowered(depth,.072);
  sheet(part,m.hull,'Lower apron face',out,depth,[outer]);
  edge(part,m.bronze,'Lower apron service panel flange',outer,inner,depth,inset);
  sheet(part,i%4===0?m.bronze:m.light,'Lower apron recessed service panel',inner,inset);
}

function crownPlate(g,m,i){
  const part=facing(g,'Broad crown panel '+(i+1),i*crownStep);
  const depth=depthAt(crownBase,crownTop,crownStep);
  const out=trapezoid(crownBase,crownTop,crownStep,.138);
  const border=[[-4.68,114.43],[4.68,114.43],[4.81,114.70],[3.94,120.36],
    [3.68,120.64],[-3.68,120.64],[-3.94,120.36],[-4.81,114.70]];
  const inside=border.map(([x,y])=>[x*.928,117.52+(y-117.52)*.89]);
  const inset=lowered(depth,.165);
  // The two extreme edges visible under the slope meet return plates.
  // A side view must not look through the gap behind the inset face.
  edge(part,m.dark,'Crown side and lip returns',out,out,depth,lowered(depth,2.43));
  const collar=[[-4.71,112.54],[-3.54,112.54],[-3.46,113.12],[-2.95,113.12],[-2.87,112.54],
    [-1.38,112.54],[-1.30,113.12],[-.79,113.12],[-.71,112.54],[.71,112.54],[.79,113.12],
    [1.30,113.12],[1.38,112.54],[2.87,112.54],[2.95,113.12],[3.46,113.12],[3.54,112.54],
    [4.71,112.54],[4.71,113.73],[-4.71,113.73]];
  const lip=y=>21.61+.16*(y-112.54);
  sheet(part,m.hull,'Notched crown skirt',collar,lip);
  edge(part,m.dark,'Skirt returns',collar,collar,lip,lowered(lip,1.45));
  sheet(part,m.hull,'Crown trapezoid border',out,depth,[border]);
  edge(part,m.bronze,'Crown panel machined edge',border,inside,depth,inset);
  sheet(part,i%4===0?m.light:m.hull,'Broad inset crown face',inside,inset);
  for(const s of [-1,1]){
    const track=[[s*.69,115.50],[s*1.01,115.50],[s*.78,119.45],[s*.51,119.45]];
    const face=lowered(depth,.036);
    sheet(part,m.bronze,'Raised crown panel channel',track,face);
    edge(part,m.dark,'Crown channel returns',track,track,face,lowered(depth,.185));
    const flank=track.map(([x,y])=>[x+s*(2.91-(y-115.5)*.12),y]);
    sheet(part,m.hull,'Crown margin rib',flank,face);
    edge(part,m.dark,'Crown margin returns',flank,flank,face,lowered(depth,.185));
  }
}

// The compact crown receives the twelve measured stepped panels after the
// source generator has delivered its original plate and casting geometry.
export function fitOpsBroadCrown(core,m){
  const crown=core.getObjectByName('Ops and communications crown');
  const depth=depthAt(crownBase,crownTop,crownStep);
  const donors=new Set(['Raised crown panel channel','Crown channel returns','Crown margin rib',
    'Crown margin returns','Crown side and lip returns']);
  const out=trapezoid(crownBase,crownTop,crownStep,.138).reverse();
  const retreat=2.43*Math.tan(crownStep/2);
  const rear=out.map(([x,y])=>[x-Math.sign(x)*retreat,y]);
  const pieces=[
    ['Crown foot',m.bronze,114.485,-3.55,3.55,114.845,-3.50,3.50,.20],
    ['Crown tab',m.bronze,116.15,-.47,.47,118.95,-.38,.38,.14],
    ['Crown left rail',m.hull,114.95,-3.45,-2.78,119.85,-2.74,-2.18,.19],
    ['Crown right rail',m.hull,114.95,2.78,3.45,119.85,2.18,2.74,.19],
  ];
  for(let i=0;i<crownCount;i++){
    const part=crown.getObjectByName('Broad crown panel '+(i+1));
    const old=part.children.filter(o=>donors.has(o.name));
    if(old.length!==9)throw Error('Unexpected broad crown trim '+i);
    part.remove(...old);
    edge(part,m.dark,'Crown side and lip returns',out,rear,depth,lowered(depth,2.43),true);
    for(const [name,material,low,x0,x1,high,x2,x3,lift] of pieces){
      const front=[[x1,low],[x0,low],[x2,high],[x3,high]];
      const back=[[x1+.04,low-.025],[x0-.04,low-.025],[x2-.04,high+.025],[x3+.04,high+.025]];
      const face=lowered(depth,-lift);
      sheet(part,material,name,front,face);
      edge(part,m.dark,name+' returns',front,back,face,lowered(depth,.185),true);
    }
  }
}

const recessProfile=[
  [25.83,108.30],[24.59,108.43],[24.02,108.55],[23.56,108.75],
  [23.19,109.06],[22.95,109.36],[22.84,109.71],[23.04,110.28],
];
function recess(g,m,panel,angle){
  for(let j=1;j<recessProfile.length;j++)panel(g,j===1?m.hull:m.dark,'Curved platform recess',
    recessProfile[j-1],recessProfile[j],angle,rimStep,rimStep,2);
}

function equipment(g,m,angle){
  const part=facing(g,'Crown recess equipment',angle);
  for(const s of [-1,1]){
    const d=s===-1?22.19:22.04;
    box(part,m.dark,s*1.56,111.35,d-.24,1.74,1.62,.86).name='Crown equipment base';
    const block=box(part,m.bronze,s*1.56,111.44,d+.23,1.58,1.27,.284);
    block.name='Recessed crown equipment housing';
    block.rotation.x=s*.082;
    if(s===1){
      const drum=put(part,new CylinderGeometry(.44,.52,1.00,10),m.light,s*1.54,111.43,d+.42);
      drum.name='Crown equipment drum';
      drum.rotation.x=Math.PI/2;
      put(part,new CircleGeometry(.208,10),m.dark,s*1.54,111.43,d+.924).name='Crown equipment drum hub';
    }else{
      for(const y of [111.24,111.49]){
        box(part,m.dark,s*1.56,y,d+.383,1.04,.098,.028).name='Crown equipment housing slots';
      }
    }
  }
}

// Six holes on the near side of this small cone. Fit
// the returns behind the inclined skin, ahead of the pressure roof.
function crownPorts(g,m,shell){
  const base=[11.78,121.13],top=[6.4,124.10];
  const depth=depthAt(base,top,crownStep);
  const rim=trapezoid(base,top,crownStep,.034);
  const mouth=ellipse(0,122.52,.68,.43),back=ellipse(0,122.52,.54,.329);
  const seat=lowered(depth,.40);
  shell(g,m.hull,'Crown port skirt',[
    [12.13,120.66],[11.94,121.15],[11.04,121.15],[10.8,120.80],
  ],48);
  for(let i=0;i<crownCount;i++){
    const petal=facing(g,'Crown port panel '+(i+1),viewportBearing+i*crownStep);
    sheet(petal,m.hull,'Conical crown sheet',rim,depth,[mouth]);
    edge(petal,m.dark,'Crown port reveal',mouth,back,depth,seat);
    sheet(petal,m.seam,'Crown port backing',back,seat);
  }
  shell(g,m.light,'Antenna deck rim',[
    [6.69,123.58],[6.57,124.07],[6.11,124.10],[3.0,124.10],[2.68,123.94],
  ],48);
  shell(g,m.dark,'Antenna deck opening',[
    [2.68,123.94],[2.56,123.63],[2.53,122.76],[2.31,122.50],[0,122.50],
  ],36);
}

// Repeat the broad crown fields, undercut hardware and groups of three ports.
// Their phase relative to the office window is fitted.
export function buildOpsCrown(g,m,{panel,shell}){
  for(let i=0;i<rimCount;i++){
    const angle=viewportBearing+i*rimStep;
    platform(g,m,i,angle);
    lowerApron(g,m,i,angle);
    if(Math.cos(angle-viewportBearing)<Math.cos(rimStep*.55))recess(g,m,panel,angle);
  }
  crownPorts(g,m,shell);
  shell(g,m.dark,'Lower saucer curved undercut',[
    [24.3,97.62],[25.14,97.89],[26.14,98.12],[27.25,98.59],[27.96,99.02],
  ],48);
  shell(g,m.dark,'Crown skirt recessed foundation',[
    [21.33,111.85],[21.52,112.26],[21.48,112.52],[21.24,112.79],
  ],48);
  shell(g,m.bronze,'Crown skirt stepped band',[
    [21.18,112.65],[21.34,112.91],[21.53,113.20],[21.45,113.48],[21.13,113.61],
  ],48);
  shell(g,m.light,'Crown skirt dressed lip',[
    [21.14,113.50],[21.64,113.69],[21.86,113.89],[21.84,114.02],
  ],48);
  for(let i=0;i<crownCount;i++){
    const angle=i*crownStep;
    crownPlate(g,m,i);
    if(Math.cos(angle-viewportBearing)<Math.cos(crownStep*.57))equipment(g,m,angle);
  }
}
