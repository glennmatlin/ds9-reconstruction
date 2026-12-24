import {BufferGeometry,Float32BufferAttribute} from 'three';
import {box,group,put,slab} from './parts.js';
import {face,panel,stripe,strut} from './promenade-parts.js';
import {letters} from './fronts.js';
import {pierShoulder} from './stage.js';
export {pierShoulder} from './stage.js';

// Chamfered footing in local metres.
const footprint=[[-0.19638450899031812,-0.6549382658959529],[0.2592275518672208,-0.6549382658959529],[0.4909612724757953,-0.43529433526011474],[0.5105997233748272,0.3474367630057799],
  [0.29850445366528444,0.5630871676300587],[-0.2081675795297354,0.5650839306358373],[-0.4320459197786999,0.3354561849710974],[-0.4281182295988926,-0.4512684393063589]];
const [centerX,centerZ]=[0.039276901798063625,-0.03993526011560694];
const ring=scale=>footprint.map(([x,z])=>[
  centerX+(x-centerX)*scale,centerZ+(z-centerZ)*scale
]);

function skirt(g,m,bottom,top,y0,y1){
  const positions=[];
  for(const [i,[x,z]] of bottom.entries()){
    const j=(i+1)%bottom.length;
    const [u,v]=bottom[j],[a,b]=top[i],[c,d]=top[j];
    positions.push(x,y0,z,a,y1,b,c,y1,d,x,y0,z,c,y1,d,u,y0,v);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  put(g,geometry,m);
}

function pierFaces(g,m,body){
  const [front,w]=panel(g,'Pier street face',body[5],body[4]);
  const l=w*.45,r=w*.45;
  face(front,m.charcoal,[[-l,.50],[r,.50],[r,2.36],[-l,2.38]],.003,.021);
  face(front,m.bronze,[[-l+.026,.56],[r-.025,.56],[r-.041,1.19],[-l+.028,1.30]],.026,.016);
  face(front,m.glassDark,[[-l+.027,1.42],[r-.037,1.31],[r-.032,2.22],
    [r-.088,2.30],[-l+.032,2.30]],.026,.019);
  stripe(front,m.brass,-l+.033,1.34,r-.034,1.23,.042,.026);
  stripe(front,m.amber,-l+.045,2.335,r-.061,2.331,.036,.012);
  for(const x of [-l,r])box(front,m.rust,x,1.45,.018,.024,1.91,.041);

  const sideFaces=[[6,5],[7,6],[4,3],[3,2],[2,1],[0,7],[1,0]];
  for(const [a,b] of sideFaces){
    const [wall,width]=panel(g,'Pier facet',body[a],body[b]);
    const half=width*.5;
    face(wall,m.rust,[[-half+.018,.46],[half-.018,.49],
      [half-.022,2.35],[-half+.025,2.43]],.002,.022);
    face(wall,m.charcoal,[[-half+.044,.60],[half-.050,.72],
      [half-.044,2.29],[-half+.043,2.22]],.024,.009);
    face(wall,m.bronze,[[-half+.061,.68],[half-.064,.77],
      [half-.056,1.01],[-half+.058,.94]],.034,.008);
    stripe(wall,m.brass,-half+.060,2.08,half-.059,2.22,.036,.022);
  }
}

function pierSign(g,m){
  const sign=group("QUARK'S");
  sign.position.set(centerX,0,.559);
  g.add(sign);
  face(sign,m.rust,[[-.54,2.91],[-.43,2.77],[.43,2.77],[.54,2.91],
    [.54,3.08],[.41,3.21],[-.41,3.21],[-.54,3.08]],.001,.088);
  face(sign,m.brass,[[-.49,2.92],[-.40,2.81],[.40,2.81],[.49,2.92],
    [.49,3.065],[.39,3.17],[-.39,3.17],[-.49,3.065]],.089,.015);
  face(sign,m.glassDark,[[-.47,2.94],[-.38,2.836],[.38,2.836],[.47,2.94],
    [.47,3.051],[.37,3.147],[-.37,3.147],[-.47,3.051]],.104,.011);
  letters(sign,"QUARK'S",m.luminous,.77,2.991,.178,.116);
  for(const s of [-1,1]){
    stripe(sign,m.amber,s*.400,2.90,s*.437,2.956,.117,.021);
    stripe(sign,m.amber,s*.437,3.025,s*.394,3.091,.117,.021);
  }
}

function sideTies(g,m){
  for(const side of [-1,1]){
    const [x,z]=pierShoulder(side);
    const inside=[centerX+side*.335,z];
    const outside=[x,z];
    const flare=[x-side*.135,z];
    strut(g,m.rust,inside,flare,3.05,.534,.401);
    strut(g,m.bronze,inside,outside,3.04,.426,.362);
    box(g,m.bronze,x,3.041,z,.174,.611,.376);
    const outline=[[inside[0],2.70],[x-side*.190,2.735],[x,2.818],
      [x,3.16],[inside[0],3.248]];
    face(g,m.bronze,outline,z+.146,.038);
    stripe(g,m.amber,inside[0],2.757,x,2.757,z+.190,.034);
  }
}

export function buildPier(g,m,ground){
  const pier=group("Quark's street pier");
  g.add(pier);
  const rim=ring(.96),body=ring(.93),cap=ring(1.05);
  slab(pier,m.charcoal,footprint,.055,.11);
  skirt(pier,m.bronze,footprint,rim,.11,.25);
  skirt(pier,m.brass,rim,body,.25,.30);
  skirt(pier,m.bronze,body,body,.30,2.54);
  skirt(pier,m.rust,body,cap,2.54,2.75);
  skirt(pier,m.bronze,cap,cap,2.75,3.285);
  skirt(pier,m.brass,cap,rim,3.285,3.34);
  slab(pier,m.bronze,rim,3.36,.04);
  pierFaces(pier,m,body);
  for(const [i,a] of cap.entries()){
    const [facet,w]=panel(pier,'Capital fluting',cap[(i+1)%cap.length],a);
    for(const s of [-1,0,1])box(facet,m.brass,s*w*.23,3.12,.005,.016,.154,.026);
  }
  sideTies(pier,m);
  pierSign(pier,m);
  for(const [i,a] of footprint.entries())ground(...a,...footprint[(i+1)%footprint.length],.051);
}
