import * as T from 'three';
import {box,group,put,slab} from './parts.js';

const matte=(name,color)=>new T.MeshStandardMaterial({name,color,roughness:.86});
const food={
  leaf:matte('Produce foliage',0x487343),
  pale:matte('Celery green',0x88a563),
  rind:matte('Ochre fruit',0xd49748),
  berry:matte('Wine-red fruit',0x882f41),
  blossom:matte('Fuchsia petals',0xb85b88),
  violet:matte('Purple petals',0x6c5998),
  dough:matte('Unleavened bread',0xb98b59),
};
const seed=new T.IcosahedronGeometry(1,0);
const leafShape=new T.SphereGeometry(1,6,4);

function shape(x,z,w,d,c){
  const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2;
  return [[l+c,a],[r-c,a],[r,a+c],[r,b-c],[r-c,b],[l+c,b],[l,b-c],[l,a+c]];
}

function block(wall,x,z,w,d,r=.018){
  const l=x-w/2,e=x+w/2,n=z-d/2,s=z+d/2;
  wall(l,n,e,n,r);
  wall(e,n,e,s,r);
  wall(e,s,l,s,r);
  wall(l,s,l,n,r);
}

function tray(g,m,x,z,w,d,y,h,corner=.12){
  return slab(g,m,shape(x,z,w,d,corner),y,h);
}

function drum(g,m,x,y,z,a,b,h,n=10){
  return put(g,new T.CylinderGeometry(a,b,h,n),m,x,y,z);
}

function fruit(g,m,x,y,z,w,h,d,angle=0){
  const part=put(g,seed,m,x,y,z);
  part.scale.set(w,h,d);
  part.rotation.y=angle;
}

function stroke(g,m,a,b,width){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a));
  const part=box(g,m,...a.map((p,i)=>(p+b[i])/2),width,v.length(),width);
  part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
}

function plate(g,m,x,z,y,hot=false){
  drum(g,m.trim,x,y+.014,z,.16,.137,.028,10);
  drum(g,m.metal,x,y+.029,z,.117,.115,.012,10);
  if(hot){
    fruit(g,food.dough,x-.039,y+.081,z,.075,.052,.093,1.9);
    fruit(g,food.leaf,x+.057,y+.062,z+.024,.057,.034,.079,.7);
  }
}

function deliTable(g,m,wall,z){
  const x=-2.34;
  block(wall,x,z,1.58,1.63);
  tray(g,m.charcoal,x,z,.56,.46,.26,.52,.096);
  tray(g,m.rust,x,z,1.31,.64,.739,.094,.129);
  tray(g,m.bronze,x,z,1.26,.59,.796,.030,.126);
  for(const s of [-1,1]){
    const spot=z+s*.574;
    tray(g,m.charcoal,x,spot,1.09,.42,.206,.412,.10);
    tray(g,m.rust,x,spot,1.14,.453,.457,.090,.113);
    box(g,m.bronze,x,.64,spot+s*.148,.95,.29,.102);
    plate(g,m,x,spot-s*.325,.812,s<0);
  }
}

function deli(g,m,wall){
  deliTable(g,m,wall,2.18);
  deliTable(g,m,wall,4.16);
  const x=-.93,z=5.84;
  block(wall,x,z,3.78,.90);
  tray(g,m.charcoal,x,z,3.71,.83,.42,.84,.242);
  tray(g,m.rust,x,z,3.69,.86,.72,.48,.240);
  tray(g,m.metal,x,z,3.78,.90,.995,.116,.245);
  tray(g,m.bronze,x,z,3.69,.805,1.067,.033,.212);
  for(const u of [-2.26,-1.59,-.92,-.25,.42]){
    box(g,m.charcoal,u,.610,z-.437,.592,.453,.028);
    stroke(g,m.bronze,[u-.21,.46,z-.459],[u+.18,.77,z-.459],.045);
  }
  for(const [u,d] of [[-2.20,5.75],[-1.65,5.85],[-1.04,5.69]]){
    tray(g,m.charcoal,u,d,.414,.36,1.112,.060,.057);
    fruit(g,food.dough,u,1.222,d,.182,.121,.126,1.6+u);
    fruit(g,food.rind,u+.081,1.160,d+.063,.057,.059,.057,.4);
  }
  box(g,m.charcoal,.514,1.22,5.90,.43,.278,.35);
  box(g,m.amber,.514,1.339,5.738,.276,.040,.027);
  block(wall,-.59,7.86,4.42,.71);
  tray(g,m.charcoal,-.59,7.86,4.42,.71,.482,.964,.112);
  box(g,m.metal,-.59,.998,7.86,4.40,.094,.70);
  for(const u of [-2.20,-1.21,-.22,.77]){
    box(g,m.rust,u,.586,7.501,.886,.61,.040);
    box(g,m.bronze,u,.743,7.469,.293,.059,.035);
  }
  for(const u of [-2.01,-1.39]){
    drum(g,m.charcoal,u,1.095,7.823,.237,.222,.100,10);
    drum(g,m.metal,u,1.253,7.823,.198,.154,.243,10);
    drum(g,m.bronze,u,1.384,7.823,.201,.186,.034,10);
    drum(g,m.charcoal,u,1.424,7.823,.039,.040,.054,8);
  }
  for(const u of [-.73,-.36,.01,.38,.75,1.12])drum(g,m.bronze,u,1.138,7.894,.071,.057,.175,8);
  box(g,m.charcoal,-.66,2.632,7.989,4.50,.548,.312);
  box(g,m.metal,-.66,2.387,7.842,4.51,.085,.294);
  for(const u of [-2.4,-1.82,-1.24,-.66,-.08,.50,1.08]){
    box(g,m.bronze,u,2.574,7.821,.422,.312,.054);
    stroke(g,m.rust,[u-.16,2.46,7.785],[u+.151,2.688,7.785],.035);
  }
  block(wall,2.72,2.50,.944,1.03);
  drum(g,m.charcoal,2.72,.430,2.50,.426,.454,.86,12);
  for(const y of [.26,.68])drum(g,m.bronze,2.72,y,2.50,.463,.460,.064,12);
  tray(g,m.rust,2.72,2.50,.91,.89,.91,.11,.165);
  for(const d of [-.204,.204])drum(g,m.metal,2.72,1.076,2.50+d,.113,.094,.204,8);
  // High oxidized ribs frame the preparation counter from the entry.
  for(const f of [-1,1]){
    stroke(g,m.bronze,[f*3.23,2.24,6.27],[f*2.45,2.94,6.27],.195);
    stroke(g,m.charcoal,[f*2.45,2.94,6.27],[f*.97,2.94,6.27],.206);
    box(g,m.amber,f*1.70,2.819,6.27,1.17,.024,.056);
  }
  return {
    path:[[0,.7],[0,2.20],[.72,3.18],[.38,4.73],[-1.07,4.75],[1.52,4.75],
      [1.55,6.96],[.25,6.96],[1.55,6.96],[1.66,3.58],[1.17,1.78],[0,.7]],
    view:[.72,3.18],target:[-.65,5.86],pitch:-.015,
  };
}

function booth(g,m,wall,z){
  const x=2.38;
  block(wall,x,z,1.51,2.34);
  for(const s of [-1,1]){
    const end=z+s*.755;
    tray(g,m.charcoal,x,end,1.4,.61,.185,.37,.13);
    tray(g,m.rust,x,end,1.42,.595,.437,.146,.13);
    const back=box(g,m.wall,x,.856,end+s*.274,1.41,.78,.162);
    back.rotation.x=-s*.113;
    box(g,m.trim,x,1.13,end+s*.277,1.32,.122,.172);
  }
  drum(g,m.charcoal,x,.358,z,.16,.34,.716,10);
  tray(g,m.trim,x,z,1.39,.956,.775,.098,.18);
  tray(g,m.metal,x,z,1.19,.768,.830,.023,.144);
  for(const d of [-.243,.243])plate(g,m,x,z+d,.845);
  drum(g,m.glassDark,x+.353,.952,z,.071,.060,.19,9);
}

function automat(g,m,wall){
  block(wall,-.06,7.80,4.84,.76);
  for(const x of [-1.63,-.06,1.51]){
    box(g,m.charcoal,x,1.15,7.81,1.505,2.30,.718);
    box(g,m.trim,x,1.465,7.456,1.449,1.65,.072);
    box(g,m.glassDark,x,1.397,7.414,1.195,1.18,.044);
    box(g,m.metal,x,.798,7.421,1.19,.078,.153);
    box(g,m.teal,x,1.912,7.378,.877,.038,.034);
    for(const u of [-.366,-.122,.122,.366]){
      drum(g,m.trim,x+u,1.053,7.382,.068,.070,.190,8);
      box(g,m.brass,x+u,1.253,7.374,.100,.045,.040);
    }
    box(g,m.charcoal,x,2.252,7.417,1.32,.133,.114);
  }
}

function planet(g,m,wall){
  booth(g,m,wall,2.44);
  booth(g,m,wall,5.41);
  automat(g,m,wall);
  block(wall,-2.43,4.81,1.50,3.57);
  tray(g,m.charcoal,-2.48,4.81,1.27,3.48,.465,.93,.185);
  tray(g,m.trim,-2.45,4.81,1.41,3.50,1.009,.116,.198);
  tray(g,m.metal,-2.45,4.81,1.36,3.47,1.079,.028,.173);
  for(const d of [-1.29,-.71,-.13,.45,1.03]){
    box(g,m.wall,-1.840,.592,4.81+d,.104,.49,.510);
    box(g,m.teal,-1.775,.754,4.81+d,.028,.030,.379);
  }
  for(const d of [3.49,3.93,4.37])plate(g,m,-2.15,d,1.1,true);
  const zz=5.88;
  box(g,m.charcoal,-2.58,1.529,zz,.625,.879,.982);
  box(g,m.metal,-2.25,1.630,zz,.134,.696,.974);
  box(g,m.glassDark,-2.175,1.530,zz,.038,.520,.854);
  for(const d of [-.305,0,.305]){
    box(g,m.teal,-2.145,1.735,zz+d,.026,.052,.186);
    drum(g,m.trim,-2.112,1.234,zz+d,.056,.05,.121,8);
  }
  block(wall,-2.47,1.63,1.29,1.22);
  drum(g,m.charcoal,-2.47,.366,1.63,.13,.34,.732);
  tray(g,m.trim,-2.47,1.63,1.21,1.13,.798,.128,.192);
  box(g,m.metal,-2.47,1.13,1.69,.39,.544,.179);
  box(g,m.glassDark,-2.47,1.15,1.58,.29,.347,.047);
  for(const radius of [.74,1.15]){
    const ring=put(g,new T.TorusGeometry(radius,.040,5,32),m.metal,0,2.875,3.86);
    ring.rotation.x=Math.PI/2;
  }
  for(const d of [1.96,6.21]){
    box(g,m.charcoal,0,3.016,d,4.48,.161,.41);
    box(g,m.luminous,0,2.928,d,4.25,.019,.322);
  }
  return {path:[[0,.7],[.47,1.60],[.83,2.58],[.90,3.87],[.91,6.95],[-.96,7.0],
    [-1.02,4.4],[-.92,2.4],[0,.7]],view:[.47,1.60],target:[-.27,7.44],pitch:.038};
}

function crate(g,m,x,z,w,d,y,kind,index){
  tray(g,m.bronze,x,z,w,d,y-.072,.144,.047);
  for(const s of [-1,1]){
    box(g,m.charcoal,x+s*(w/2-.027),y+.006,z,.054,.093,d);
    box(g,m.metal,x,y+.011,z+s*(d/2-.027),w-.07,.10,.054);
  }
  const pick=kind==='root'?[food.rind,food.dough]:kind==='leaf'?[food.leaf,food.pale]:[food.berry,food.rind];
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){
    const n=3*col+row+index;
    const u=x+w*(-.36+.238*col),v=z+d*(-.31+.312*row);
    const scale=.923+.133*Math.cos(3.88*n);
    fruit(g,pick[n%5===0?1:0],u,y+.061,v,w*.116*scale,
      (kind==='leaf'?.133:.079)*scale,d*.145*scale,n*1.57);
    if(kind==='leaf'&&n%3===0)fruit(g,food.pale,u+.026,y+.146,v-.011,w*.071,.056,d*.09,n*.631);
    if(kind==='root'&&n%4===0)fruit(g,food.leaf,u+.012,y+.139,v,.025,.036,.027,n);
  }
}

function rack(g,m,wall,side){
  const x=side*2.83,z=4.55;
  block(wall,x,z,.93,4.63);
  box(g,m.charcoal,x,.417,z,.881,.834,4.63);
  box(g,m.bronze,x+side*.341,1.18,z,.242,1.37,4.58);
  for(const [i,d] of [2.66,3.57,4.48,5.39,6.30].entries()){
    crate(g,m,x,d,.82,.82,.892,['leaf','root','berry'][(i+side+4)%3],i);
    crate(g,m,x+side*.145,d,.54,.74,1.425,['root','berry','leaf'][(i+side+4)%3],i+5);
    box(g,m.trim,x-side*.396,.761,d,.056,.104,.299);
  }
  for(const dz of [-2.175,2.175]){
    box(g,m.metal,x,.976,z+dz,.917,1.951,.127);
    box(g,m.bronze,x,1.877,z+dz,.85,.205,.167);
  }
}

function grocer(g,m,wall){
  rack(g,m,wall,-1);
  rack(g,m,wall,1);
  const z=4.07;
  block(wall,0,z,2.18,2.61);
  tray(g,m.charcoal,0,z,2.05,2.51,.281,.562,.282);
  tray(g,m.bronze,0,z,2.18,2.61,.682,.239,.299);
  for(const s of [-1,1]){
    for(const [i,d] of [3.188,4.07,4.952].entries()){
      crate(g,m,s*.508,d,.867,.78,.885,['berry','leaf','root'][(i+2+s)%3],i);
    }
    for(const d of [3.10,3.75,4.40,5.05])box(g,m.charcoal,s*1.073,.548,d,.042,.18,.514);
  }
  for(const d of [3.03,5.11])box(g,m.trim,0,1.101,d,.239,.313,.136);
  block(wall,-.22,7.82,4.92,.71);
  tray(g,m.charcoal,-.22,7.82,4.92,.71,.47,.94,.18);
  tray(g,m.metal,-.22,7.82,4.88,.70,.975,.082,.14);
  for(const x of [-2.12,-1.17,-.22,.73,1.68]){
    box(g,m.wall,x,.49,7.451,.830,.66,.052);
    box(g,m.bronze,x,.744,7.418,.255,.052,.035);
    fruit(g,food.leaf,x,1.087,7.80,.170,.17,.190,x);
  }
  box(g,m.bronze,0,2.655,7.956,4.22,.365,.197);
  for(const x of [-1.54,-.51,.51,1.54])box(g,m.luminous,x,2.551,7.825,.89,.032,.061);
  return {path:[[0,.7],[0,1.66],[-1.74,2.21],[-1.74,4.13],[-1.72,6.44],[0,6.54],
    [1.71,6.44],[1.71,3.97],[1.71,2.17],[0,1.66],[0,.7]],
    view:[-1.74,4.13],target:[.91,4.97],pitch:-.18};
}

function bunch(g,m,x,base,z,scale,hue,phase){
  const pot=.158*scale;
  drum(g,m.bronze,x,base+.143*scale,z,pot,pot*.77,.284*scale,8);
  drum(g,m.charcoal,x,base+.275*scale,z,pot*.91,pot*.86,.021*scale,8);
  for(let i=0;i<4;i++){
    const a=phase+i*2.36,r=scale*(.087+.026*i);
    const end=[x+Math.cos(a)*r,base+scale*(.59+i*.058),z+Math.sin(a)*r];
    stroke(g,food.leaf,[x,base+.278*scale,z],end,.013*scale);
    const mid=end.map((v,j)=>j===1?v-.195*scale:v);
    const leaf=put(g,leafShape,food.leaf,mid[0],mid[1],mid[2]);
    leaf.scale.set(.049*scale,.113*scale,.022*scale);
    leaf.rotation.set(.41,a,-Math.cos(a)*.61);
    for(let j=0;j<4;j++){
      const t=j*Math.PI/2+a,r=.042*scale;
      fruit(g,hue,end[0]+Math.cos(t)*r,end[1],end[2]+Math.sin(t)*r,.058*scale,.032*scale,.058*scale,t);
    }
    fruit(g,m.trim,end[0],end[1]+.023*scale,end[2],.032*scale,.028*scale,.032*scale);
  }
}

function florist(g,m,wall){
  const x=-1.34,z=3.71;
  block(wall,x,z,1.69,2.44);
  tray(g,m.charcoal,x,z,1.54,2.30,.205,.410,.224);
  tray(g,m.bronze,x,z,1.69,2.44,.574,.326,.249);
  tray(g,m.metal,x,z,1.62,2.37,.760,.070,.244);
  for(const [i,d] of [2.965,3.735,4.495].entries()){
    bunch(g,m,x-.359,.795,d,1.10,[food.blossom,food.violet,food.rind][i],i);
    bunch(g,m,x+.365,.795,d,1.19,[food.rind,food.blossom,food.violet][i],i+.78);
  }
  block(wall,2.50,2.53,1.24,2.42);
  tray(g,m.charcoal,2.50,2.53,1.24,2.42,.313,.626,.162);
  for(const [i,d] of [1.74,2.53,3.32].entries()){
    const y=.693+i*.155;
    box(g,m.wall,2.50,y-.120,d,1.19,.240,.729);
    tray(g,m.trim,2.50,d,1.21,.75,y+.019,.039,.085);
    bunch(g,m,2.49,y+.039,d,1.48,[food.blossom,food.rind,food.violet][i],i+1.3);
  }
  block(wall,2.59,5.79,1.26,2.45);
  tray(g,m.charcoal,2.60,5.79,1.12,2.36,.46,.92,.164);
  tray(g,m.metal,2.60,5.79,1.22,2.45,.970,.111,.182);
  for(const d of [-.835,-.292,.262,.817]){
    box(g,m.wall,2.033,.608,5.79+d,.076,.41,.486);
    box(g,m.bronze,1.983,.724,5.79+d,.039,.077,.247);
  }
  tray(g,m.rust,2.415,5.35,.66,.591,1.046,.043,.069);
  for(const d of [5.96,6.19,6.42]){
    const roll=drum(g,m.trim,2.64,1.111,d,.086,.086,.725,9);
    roll.rotation.z=Math.PI/2;
  }
  block(wall,-.37,7.62,4.81,1.028);
  tray(g,m.charcoal,-.37,7.62,4.73,1.009,.35,.70,.189);
  tray(g,m.bronze,-.37,7.62,4.81,1.028,.691,.19,.211);
  for(const [i,u] of [-2.10,-1.41,-.72,-.03,.66,1.35].entries()){
    box(g,m.metal,u,1.66,7.98,.075,1.97,.079);
    bunch(g,m,u,.795,7.54,1.73,[food.violet,food.rind,food.blossom][i%3],i);
  }
  for(const y of [1.33,1.91,2.55]){
    box(g,m.metal,-.37,y,8.01,4.71,.063,.082);
  }
  for(const u of [-2.18,-.97,.24,1.45]){
    stroke(g,m.bronze,[u,2.67,7.989],[u,2.968,6.42],.067);
    box(g,m.luminous,u,2.914,6.49,.033,.028,.44);
  }
  return {path:[[0,.7],[.70,1.62],[.68,2.63],[.71,5.65],[-1.70,5.67],[-1.71,6.36],
    [.71,6.36],[1.21,4.55],[1.33,2.02],[0,.7]],view:[.68,2.63],target:[-1.28,4.18],pitch:-.065};
}

const fittings={deli,planet,grocer,florist};

// The Promenade cutaway and the production storefront sketch inform the
// modular forms. Each interior is an original fit within its commercial bay.
export function furnishCafe(g,m,id,wall){
  const furnish=fittings[id];
  if(!Object.hasOwn(fittings,id))throw new Error('Unknown market food shop '+id);
  const shop=group('Fitted '+id);
  g.add(shop);
  return furnish(shop,m,wall);
}
