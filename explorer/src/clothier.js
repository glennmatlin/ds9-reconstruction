import * as THREE from 'three';
import {box, group, put, slab} from './parts.js';

// Directory 26 identifies the tenant. The cases, furnishings and fabrics
// are original scenic designs fitted to the reconstruction's shop outline.
function fixture(g,name,x,z,a=0){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=a;
  g.add(node);
  return node;
}

function cloth(name,color,roughness=.92){
  return new THREE.MeshStandardMaterial({name,color,roughness,metalness:.02,side:THREE.DoubleSide});
}

function xy(node,x,z){
  const a=node.rotation.y;
  return [node.position.x+Math.cos(a)*x+Math.sin(a)*z,
    node.position.z-Math.sin(a)*x+Math.cos(a)*z];
}

function boundary(node,wall,points,radius=.015){
  const polygon=points.map(p=>xy(node,...p));
  for(const [i,a] of polygon.entries())wall(...a,...polygon[(i+1)%polygon.length],radius);
}

function rect(x,z,w,d,c=.067){
  const [a,b,u,v]=[x-w/2,x+w/2,z-d/2,z+d/2];
  return [[a+c,u],[b-c,u],[b,u+c],[b,v-c],[b-c,v],[a+c,v],[a,v-c],[a,u+c]];
}

function rod(g,m,a,b,r,segments=10){
  const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b);
  const dir=to.clone().sub(from),center=from.clone().lerp(to,.5);
  const mesh=put(g,new THREE.CylinderGeometry(r,r,dir.length(),segments),m,...center);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
}

function lathe(g,m,points,x,y,z,segments=20){
  return put(g,new THREE.LatheGeometry(points.map(([r,h])=>new THREE.Vector2(r,h)),segments),m,x,y,z);
}

function skin(g,m,points,indices){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return put(g,geo,m);
}

function surface(g,m,sample,nu,nv){
  const points=[],indices=[];
  for(let j=0;j<=nv;j++){
    for(let i=0;i<=nu;i++){
      points.push(sample(i/nu,j/nv));
      if(j&&i){
        const k=j*(nu+1)+i;
        indices.push(k,k-1,k-nu-2,k,k-nu-2,k-nu-1);
      }
    }
  }
  return skin(g,m,points,indices);
}

function folded(g,m,color,x,y,z,w,d){
  slab(g,color,rect(x,z,w,d,.045),y+.057,.104);
  for(let i=0;i<3;i++){
    const h=y+.028+.024*i,u=w*(.391-.013*i),front=z+d/2+.003;
    skin(g,i===1?m.thread:m.darkTextile,
      [[x-u,h,front],[x+u,h,front],[x+u,h+.006,front],[x-u,h+.006,front]],
      [0,1,2,0,2,3]);
  }
  const tail=.057*w;
  skin(g,m.thread,[[x-tail,y+.112,z+d*.09],[x+tail,y+.112,z+d*.09],
    [x+tail,y+.112,z+d*.42],[x-tail,y+.112,z+d*.42]],[0,1,2,0,2,3]);
}

function drape(g,m,scheme,x,yTop,w,length,index){
  const [color,motif]=scheme;
  const baseZ=.256;
  const sample=(u,v,offset=0)=>{
    const pleat=Math.cos((u*4.5+.26*Math.sin(v*2.8)+index*.09)*Math.PI*2);
    const bend=Math.sin((2.6*u+v*.7)*Math.PI)*.018*v;
    const x0=(u-.5)*w*(.95+.061*v);
    const y=yTop-length*v+.044*Math.sin(u*Math.PI*2)*v*v;
    const z=baseZ+.023+pleat*(.018+.015*v)+bend+offset;
    return [x+x0,y,z];
  };
  const cols=17, rows=14;
  surface(g,color,sample,cols,rows);
  // Interpolate on the same cloth triangles so the inlays follow each pleat.
  const stitch=(u,v,offset)=>{
    const i=Math.min(cols-1,Math.floor(u*cols)),j=Math.min(rows-1,Math.floor(v*rows));
    const a=u*cols-i,b=v*rows-j;
    const low=sample(i/cols,j/rows), high=sample((i+1)/cols,(j+1)/rows);
    const edge=a>=b?sample((i+1)/cols,j/rows):sample(i/cols,(j+1)/rows);
    const pos=low.map((point,n)=>point*(1-Math.max(a,b))+high[n]*Math.min(a,b)+edge[n]*Math.abs(a-b));
    pos[2]+=offset;
    return pos;
  };
  for(const offset of [.027,.062]){
    for(const s of [-1,1]){
      const u=s<0?offset:1-offset;
      surface(g,motif,(a,v)=>stitch(u+(a-.5)*.016,.012+v*.974,.010),1,14);
    }
  }
  for(const v of [.058,.947]){
    surface(g,motif,(u,a)=>stitch(.062+.875*u,v+(a-.5)*.010,.011),17,1);
  }
  const marks=[],indices=[];
  for(let j=0;j<11;j++){
    for(let i=0;i<5;i++){
      const u=.17+i*.164+(j%2?.017:-.017),v=.12+j*.077;
      if(index%2===1 && (j+i)%3===1)continue;
      const start=marks.length;
      for(const [a,b] of [[u,v-.020],[u+.027,v],[u,v+.020],[u-.027,v]]){
        marks.push(stitch(a,b,.016));
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  skin(g,motif,marks,indices);
  rod(g,m.bronze,[x-w*.539,yTop+.023,baseZ],[x+w*.539,yTop+.023,baseZ],.032);
}

function display(g,m,wall){
  const cases=fixture(g,'Hanging textile and folded bolt display',-3.17,3.58,Math.PI/2);
  const envelope=rect(0,.048,4.13,.632,.101);
  slab(cases,m.charcoal,envelope,.115,.227,.018);
  slab(cases,m.bronze,envelope,.274,.103,.016);
  slab(cases,m.charcoal,envelope,.432,.062,.008);
  box(cases,m.darkTextile,0,1.446,-.186,4.059,2.006,.108);
  box(cases,m.bronze,0,2.529,.037,4.124,.149,.602);
  box(cases,m.charcoal,0,2.612,.038,4.111,.121,.552);
  box(cases,m.amber,0,2.558,.351,3.82,.024,.019);
  const colors=[[m.peacock,m.thread],[m.wine,m.rose],[m.dune,m.darkTextile],
    [m.lagoon,m.pale],[m.plum,m.rose]];
  for(const [i,palette] of colors.entries()){
    const x=(i-2)*.777;
    const height=2.374-(i%2)*.093;
    drape(cases,m,palette,x,height,.637,1.472+(i%3)*.063,i);
    for(let j=0;j<2;j++){
      folded(cases,m,colors[(i+j+1)%colors.length][0],x+.012*j,.472+.116*j,-.022,.527-j*.024,.436-j*.024);
    }
  }
  for(const x of [-2.01,-1.166,-.389,.389,1.166,2.01]){
    box(cases,m.charcoal,x,1.456,-.008,.071,2.192,.399);
    box(cases,m.bronze,x,1.462,.219,.046,2.090,.033);
  }
  boundary(cases,wall,rect(0,.066,4.17,.687,.086),.024);
}

function cabinet(g,m,wall,x,z,angle,width,layers,rear=false){
  const rack=fixture(g,rear?'Rear fabric drawers':'Folded fabric case',x,z,angle);
  const depth=rear?.512:.605;
  slab(rack,m.charcoal,rect(0,0,width,depth,.077),.121,.238);
  box(rack,m.bronze,0,.371,-depth*.18,width-.044,.28,depth*.719);
  box(rack,m.charcoal,0,1.337,-depth*.44,width-.053,2.273,.067);
  for(const side of [-1,1]){
    box(rack,m.charcoal,side*(width/2-.047),1.343,0,.086,2.389,depth);
    box(rack,m.bronze,side*(width/2-.049),1.368,depth*.495,.062,2.23,.036);
  }
  const stack=[m.wine,m.pale,m.peacock,m.dune,m.plum,m.lagoon,m.rose];
  for(let row=0;row<layers;row++){
    const h=.589+row*(rear?.441:.378);
    box(rack,m.metal,0,h,0,width-.104,.057,depth-.028);
    box(rack,m.bronze,0,h-.012,depth*.482,width-.127,.054,.037);
    const count=Math.floor(width/.485);
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*.459;
      for(let j=0;j<2;j++){
        folded(rack,m,stack[(row*3+i+j)%stack.length],u+j*.014,h+.042+j*.112,-.011,
          .393-j*.035,depth*.759-j*.023);
      }
    }
  }
  box(rack,m.charcoal,0,2.568,0,width,.147,depth);
  box(rack,m.bronze,0,2.511,depth*.475,width-.142,.048,.056);
  box(rack,m.luminous,0,2.487,depth*.514,width-.294,.028,.022);
  boundary(rack,wall,rect(0,0,width+.021,depth+.037,.05),.022);
}

function shears(g,m,x,z){
  const y=1.012;
  for(const s of [-1,1]){
    const ring=put(g,new THREE.TorusGeometry(.040,.011,7,12),m.metal,x+s*.040,y,z+.047);
    ring.rotation.x=-Math.PI/2;
    const tip=[x+s*.050,y,z-.146];
    const join=[x-s*.028,y,z+.010];
    rod(g,m.charcoal,[x+s*.035,y,z+.035],[x,y,z-.001],.009,7);
    slab(g,m.metal,[[join[0]-.012,join[2]],[join[0]+.013,join[2]], [tip[0],tip[2]]],y,.009);
  }
  lathe(g,m.bronze,[[0,0],[.014,0],[.014,.011],[0,.011]],x,y+.005,z+.004,8);
}

function ticks(g,m,x,y,z,length){
  box(g,m.trim,x,y,z,length,.021,.045);
  for(let i=0;i<17;i++){
    box(g,i%4===0?m.bronze:m.charcoal,x+((i-8)/16)*(length-.018),y+.013,z,
      .004,.003,i%4===0?.026:.017);
  }
}

function cutting(g,m,wall){
  const work=fixture(g,'Cutting table and hand tools',2.387,4.819,-Math.PI/2+.11);
  const plan=rect(0,0,2.258,1.024,.132);
  slab(work,m.charcoal,rect(0,0,2.015,.769,.086),.11,.22);
  box(work,m.bronze,-.693,.486,-.084,.471,.664,.647);
  box(work,m.metal,.632,.488,-.084,.651,.668,.647);
  box(work,m.charcoal,0,.641,-.306,1.984,.154,.156);
  slab(work,m.charcoal,plan,.853,.118,.021);
  slab(work,m.bronze,plan,.926,.047,.008);
  slab(work,m.metal,rect(0,0,2.197,.975,.126),.965,.036,.008);
  for(let i=0;i<3;i++){
    const y=.351+i*.169;
    box(work,m.charcoal,.632,y,.267,.632,.122,.061);
    box(work,m.bronze,.632,y,.311,.579,.092,.028);
    box(work,m.brass,.632,y,.331,.195,.027,.019);
  }
  const shape=[[-.567,-.272],[.196,-.322],[.374,-.163],[.311,.219],[.19,.351],
    [-.418,.329],[-.619,.113]];
  slab(work,m.peacock,shape,.994,.013,.006);
  surface(work,m.peacock,(u,v)=>{
    const x=-.40+.54*u;
    return [x,.994-.146*v+.012*Math.sin(u*Math.PI*4)*v,.332+.195*v];
  },17,8);
  for(let j=0;j<6;j++){
    box(work,m.thread,-.444+j*.105,1.006,.232+.010*j,.059,.004,.005);
  }
  shears(work,m,.65,.027);
  ticks(work,m,-.084,1.009,-.231,.501);
  for(const [i,x] of [-.79,-.87,-.91].entries()){
    const color=[m.wine,m.dune,m.pale][i];
    lathe(work,color,[[0,0],[.04,0],[.04,.017],[.031,.021],[.031,.093],[.04,.1],[.04,.113],[0,.113]],
      x,.994,-.244+i*.134,13);
  }
  boundary(work,wall,rect(0,.012,2.277,1.094,.095),.029);
}

const tailProfile=[
  [.61,.399,.193],[.72,.381,.186],[.93,.340,.175],[1.13,.293,.155],
  [1.25,.251,.151],[1.47,.279,.166],[1.64,.329,.178],[1.86,.451,.177],
  [1.944,.386,.149],[2.000,.188,.120],[2.048,.123,.111]
];

function coatSample(u,v,offset=0){
  const row=v*(tailProfile.length-1),i=Math.min(tailProfile.length-2,Math.floor(row));
  const f=row-i;
  const [h,w,d]=tailProfile[i].map((a,j)=>a+(tailProfile[i+1][j]-a)*f);
  const theta=Math.PI*2*u;
  const wrinkle=Math.sin(theta*7)*(1-v)*.016;
  return [(w+offset+wrinkle)*Math.sin(theta),h,-(d+offset+wrinkle)*Math.cos(theta)];
}

function coat(g,m){
  surface(g,m.wine,coatSample,34,25);
  surface(g,m.plum,(u,v)=>coatSample(.955+u*.129,.052+.91*v,.011),12,22);
  surface(g,m.rose,(u,v)=>coatSample(.969+u*.013,.143+.755*v,.017),2,16);
  surface(g,m.thread,(u,v)=>coatSample(.013+u*.012,.134+.739*v,.017),2,16);
  surface(g,m.darkTextile,(u,v)=>coatSample(.061+u*.009,.139+.737*v,.015),2,17);
  for(const v of [.075,.118]){
    surface(g,m.thread,(u,d)=>coatSample(u,v+.008*d,.015),38,1);
  }
  for(const [i,v] of [.453,.507,.565,.629,.699,.779].entries()){
    const p=coatSample(.057,v,.022);
    const width=i%2?.020:.029;
    lathe(g,m.brass,[[0,0],[width,0],[width,.009],[0,.009]],...p,8);
  }
  for(const s of [-1,1]){
    const cuffX=s*.473;
    surface(g,m.wine,(u,v)=>{
      const a=2*Math.PI*u, x=s*(.387+.106*v);
      const r=.133-(.067*v), y=1.882-.592*v;
      return [x+r*Math.cos(a),y+.023*Math.sin(a),.016+r*.931*Math.sin(a)-.023*v];
    },18,14);
    lathe(g,m.plum,[[.055,0],[.072,0],[.069,.062],[.049,.062]],
      cuffX,1.252,-.005,20);
    lathe(g,m.thread,[[.068,0],[.072,0],[.072,.018],[.068,.018]],
      cuffX,1.299,-.005,18);
    surface(g,m.rose,(u,v)=>{
      const a=(s>0?.12:.755)+u*.122;
      return coatSample(a,.752+.197*v,.018);
    },10,7);
  }
  lathe(g,m.darkTextile,[[.09,0],[.133,0],[.139,.091],[.116,.11],[.087,.10]],
    0,2.010,0,30);
  lathe(g,m.bronze,[[.125,0],[.132,.007],[.131,.023],[.123,.028]],0,2.091,0,30);
}

function fitting(g,m,wall){
  const form=fixture(g,'Fitting plinth and tailored garment',0,6.775,.028);
  lathe(form,m.charcoal,[[0,0],[.535,0],[.617,.047],[.617,.111],[.592,.144],[0,.144]],0,0,0,36);
  lathe(form,m.bronze,[[.594,.116],[.606,.123],[.603,.139],[.584,.148]],0,0,0,36);
  lathe(form,m.patina,[[0,.149],[.557,.149],[.563,.175],[0,.175]],0,0,0,36);
  lathe(form,m.metal,[[0,.174],[.179,.174],[.155,.217],[.058,.233],[.033,.534],[.033,2.144],[0,2.144]],0,0,0,20);
  coat(form,m);
  wall(0,6.775,0,6.775,.628);
}

export function furnishClothier(g,palette,wall){
  const shop=group('Clothier furnishings');
  g.add(shop);
  const m={...palette,
    wine:cloth('Oxblood silk',0x702f42),
    rose:cloth('Muted madder brocade',0xa65452),
    lagoon:cloth('Midnight teal damask',0x22534f),
    peacock:cloth('Blue green satin',0x397980,.77),
    dune:cloth('Marigold twill',0xb68c4d),
    plum:cloth('Plum jacquard',0x54395f),
    pale:cloth('Undyed silver silk',0xbcac96),
    thread:cloth('Fine warm embroidery',0xba985d),
    patina:cloth('Fitting mat',0x53454b),
    darkTextile:cloth('Brown black textile',0x2b252d)
  };
  display(shop,m,wall);
  cabinet(shop,m,wall,3.25,2.062,-Math.PI/2,2.057,5);
  cabinet(shop,m,wall,-2.761,6.614,2.596,1.179,4,true);
  cabinet(shop,m,wall,2.065,7.143,Math.PI,1.575,4,true);
  cutting(shop,m,wall);
  fitting(shop,m,wall);
}
