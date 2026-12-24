import {TorusGeometry} from 'three';
import {bladePoint} from './blade-plan.js';
import {box,batch,group,put,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {letters} from './fronts.js';
import {processorFace,processorFloorEdge,processorPlan,processorThroat} from './processor-plan.js';
import {processorVessel} from './processor-vessel.js';

const glazing=new WeakMap();
const lid=3.94;
const stations=['FEED INSPECTION','SEPARATOR INSPECTION','DISCHARGE INSPECTION'];

function paneMaterial(m){
  if(!glazing.has(m)){
    const glass=m.glassDark.clone();
    glass.name='Laminated inspection glazing';
    glass.color.setHex(0x547f88);
    glass.transparent=true;
    glass.opacity=.13;
    glass.depthWrite=false;
    glazing.set(m,glass);
  }
  return glazing.get(m);
}

function strip(g,m,a,b,y,height,depth,offset=-depth/2){
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  const part=box(g,m,(a[0]+b[0])/2-dz/length*offset,y,(a[1]+b[1])/2+dx/length*offset,
    length,height,depth);
  part.rotation.y=Math.atan2(-dz,dx);
  return part;
}

function plainWall(g,m,a,b){
  strip(g,m.wall,a,b,lid/2,lid,.145);
  strip(g,m.bronze,a,b,.224,.315,.054,.023);
  strip(g,m.metal,a,b,3.475,.197,.076,.025);
}

function viewport(g,m){
  const z=processorFace.near;
  const x0=-13.02,x1=-3.16,span=x1-x0,cell=span/4;
  const start=.91,end=3.27;
  const center=(x0+x1)/2;
  box(g,m.wall,center,start/2,z+.04,span,start,.14);
  box(g,m.charcoal,center,(end+lid)/2,z+.04,span,lid-end,.14);
  box(g,m.bronze,center,.978,z-.060,span,.128,.219);
  box(g,m.metal,center,3.236,z-.050,span,.169,.196);
  box(g,m.charcoal,center,.704,z-.076,span,.169,.104);
  for(let i=0;i<=4;i++){
    const x=x0+cell*i;
    box(g,m.charcoal,x,(start+end)/2,z+.012,.138,end-start,.164);
    box(g,m.metal,x,(start+end)/2,z-.066,.094,end-start,.056);
  }
  for(let i=0;i<4;i++){
    const x=x0+cell*(i+.5),half=cell/2-.055;
    const points=[
      [x-half,start+.08],[x+half,start+.08],[x+half,end-.29],
      [x+half-.2,end-.04],[x-half+.2,end-.04],[x-half,end-.29],
    ];
    box(g,paneMaterial(m),x,(start+end)/2,z+.080,2*half,end-start-.08,.015);
    face(g,m.metal,[[x-half,end-.29],[x-half+.2,end-.04],[x-half,end-.04]],z-.078,.13);
    face(g,m.metal,[[x+half,end-.29],[x+half-.2,end-.04],[x+half,end-.04]],z-.078,.13);
    for(const k of [2,3,4]){
      const [a,b]=[points[k],points[k+1]];
      const trim=box(g,m.bronze,(a[0]+b[0])/2,(a[1]+b[1])/2,z-.083,
        Math.hypot(b[0]-a[0],b[1]-a[1]),.042,.067);
      trim.rotation.z=Math.atan2(b[1]-a[1],b[0]-a[0]);
    }
    box(g,m.luminous,x,3.331,z-.115,cell*.68,.041,.107);
    box(g,i===1?m.teal:m.amber,x-1.01,.872,z-.175,.097,.039,.027);
  }
}

function aperture(g,m){
  const {t,width,height}=processorThroat;
  box(g,m.wall,-.116,(lid+height)/2,t,.16,lid-height,width);
  box(g,m.bronze,-.184,height+.083,t,.15,.166,width+.18);
  box(g,m.luminous,-.267,height+.055,t,.059,.075,width-.27);
  for(const s of [-1,1]){
    box(g,m.charcoal,-.196,1.509,t+s*(width/2+.054),.229,3.018,.108);
    box(g,m.bronze,-.322,1.47,t+s*(width/2+.059),.052,2.67,.084);
    box(g,m.amber,-.358,2.142,t+s*(width/2+.055),.028,.226,.050);
  }
  box(g,m.metal,-.048,-.022,t,.186,.052,width-.008);
  for(const s of [-1,1])box(g,m.brass,-.26,.005,t+s*.844,.31,.010,.046);
}

function instruments(g,m,n,edges){
  const x=-9.50,z=-11.47,tone=[m.amber,m.teal,m.amber][n];
  const work=group('Ore sample diagnostics');
  work.position.set(x,0,z);g.add(work);
  box(work,m.charcoal,0,.44,0,3.18,.88,.69);
  box(work,m.bronze,0,.915,.082,3.28,.135,.89);
  box(work,m.metal,0,1.367,-.219,3.12,.762,.35);
  box(work,m.glassDark,0,1.531,-.015,2.97,.330,.077);
  for(let i=0;i<8;i++){
    const a=(i-3.5)*.339;
    box(work,i%3?m.teal:tone,a,1.538,-.061,.177,.042+(i%4)*.044,.016);
    box(work,m.trim,a,1.411,-.061,.131,.026,.017);
  }
  const gauge=put(work,new TorusGeometry(.16,.022,5,16),m.brass,1.08,1.177,-.005);
  gauge.rotation.y=Math.PI;
  box(work,tone,0,.716,.353,2.97,.051,.034);
  edges.push([x-1.66,z+.52,x+1.66,z+.52,.082],
    [x-1.66,z-.45,x-1.66,z+.52,.082],[x+1.66,z-.45,x+1.66,z+.52,.082]);
  const placard=group('Inspection gallery sign');
  placard.position.set(-7.3,0,-11.765);g.add(placard);
  box(placard,m.charcoal,0,2.48,0,3.06,.38,.084);
  letters(placard,stations[n],m.trim,2.83,2.479,.122,.054);
  box(placard,tone,-1.433,2.48,.053,.043,.172,.026);
}

function gallery(m,area,name){
  const g=group(name),edges=[];
  slab(g,m.deck,processorFloorEdge,-.074,.148);
  const ceiling=processorFloorEdge.map(([x,z])=>[x===0?.020:x,z]);
  slab(g,m.charcoal,ceiling,lid+.071,.142);
  for(let i=1;i<processorFloorEdge.length;i++){
    const a=processorFloorEdge[i],b=processorFloorEdge[(i+1)%processorFloorEdge.length];
    if(i===4)viewport(g,m);
    else plainWall(g,m,a,b);
    edges.push([...a,...b,.047]);
  }
  aperture(g,m);
  const n=area.n-26,tone=n===1?m.teal:m.amber;
  for(const x of [-12.75,-9.65,-6.55,-3.45]){
    box(g,m.bronze,x,3.829,-9.92,.288,.213,3.42);
    box(g,m.luminous,x,3.706,-9.26,.135,.042,2.01);
    box(g,tone,x,.004,-8.55,.060,.008,2.50);
  }
  for(const s of [-1,1])box(g,tone,-1.05,.004,processorThroat.t+s*.83,1.47,.008,.049);
  instruments(g,m,n,edges);
  const mesh=batch(g);
  for(const child of mesh.children)if(child.material.transparent)child.castShadow=false;
  return {mesh,edges};
}

const kits=new WeakMap();

export function buildProcessor(floor,m,wall,area){
  const plan=processorPlan(area);
  if(!plan)return;
  if(!kits.has(m))kits.set(m,new Map());
  const library=kits.get(m);
  if(!library.has(area.n))library.set(area.n,gallery(m,area,plan.name));
  const {mesh,edges}=library.get(area.n);
  const u=area.crew.station-area.crew.x;
  const root=group(plan.name);
  const [x,z]=bladePoint(area,u,0);
  root.position.set(x,0,z);
  root.rotation.y=area.tip.axis.angle;
  floor.add(root);
  root.add(mesh.clone());
  for(const [a,b,c,d,r] of edges)wall(...bladePoint(area,u+a,b),...bladePoint(area,u+c,d),r);
  if(area.n===27)root.add(processorVessel(m,area));
  return root;
}
