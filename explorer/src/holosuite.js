import * as T from 'three';
import {batch,box,put,slab} from './parts.js';

const radius=4.2;
const corner=1.74;
const roof=3.36;
const halfDoor=.8;
const shellPlan=[
  [corner,radius],[-corner,radius],[-radius,corner],[-radius,-corner],
  [-corner,-radius],[corner,-radius],[radius,-corner],[radius,corner],
];
const finish=(name,color,roughness=.79,metalness=.24)=>new T.MeshStandardMaterial({
  name,color,roughness,metalness,side:T.DoubleSide,
});
const emission=(name,color,emissiveIntensity)=>new T.MeshStandardMaterial({
  name,color,emissive:color,emissiveIntensity,roughness:.64,side:T.DoubleSide,
});
const hull=finish('Holosuite olive-charcoal hull',0x353a32);
const lower=finish('Holosuite green-grey emitter plate',0x38453b);
const joint=finish('Holosuite black seams',0x1c231e);
const border=finish('Holosuite floor border',0x1d2324,.96,.10);
const graphite=finish('Holosuite graphite deck',0x353938,.92,.10);
const floorDot=finish('Holosuite floor emitter contact',0x646f62,.84,.14);
const emitter=emission('Holosuite green emitter',0x67b466,1.07);
const tube=emission('Holosuite white tube',0xdaead5,1.54);
const cream=emission('Holosuite paired lamp',0xdacc9e,.56);
const tealBacking=finish('Holosuite petroleum-blue display',0x185751,.64,.18);
const insidePewter=finish('Holosuite pewter airway frame',0x7d8580,.58,.39);

function frame(g,name,x,z,angle){
  const result=new T.Group();
  result.name=name;
  result.position.set(x,0,z);
  result.rotation.y=angle;
  g.add(result);
  return result;
}

function face(g,m,points,indices){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return put(g,geometry,m,0,0,0);
}

function shellPanel(g,m,w,section,thickness=.045){
  const edges=section.map(([y,z])=>[[-w/2,y,z],[w/2,y,z]]);
  const vertices=edges.flat();
  const triangles=[];
  for(let i=0;i<edges.length-1;i++){
    const first=i*2;
    triangles.push(first,first+1,first+3,first,first+3,first+2);
  }
  const count=vertices.length;
  const back=vertices.map(([x,y,z])=>[x,y,z-thickness]);
  const reverse=[];
  for(let j=0;j<triangles.length;j+=3)
    reverse.push(triangles[j]+count,triangles[j+2]+count,triangles[j+1]+count);
  const ends=[0,1];
  for(let j=3;j<count;j+=2)ends.push(j);
  ends.push(count-2);
  for(let j=count-4;j>=2;j-=2)ends.push(j);
  for(let j=0;j<ends.length;j++){
    const a=ends[j],b=ends[(j+1)%ends.length];
    reverse.push(a,b,b+count,a,b+count,a+count);
  }
  return face(g,m,[...vertices,...back],[...triangles,...reverse]);
}

function emitterDots(g,m,cells,r,map,segments=6){
  const positions=[],indices=[];
  for(const [x,y] of cells){
    const first=positions.length;
    for(let i=0;i<segments;i++){
      const angle=i*Math.PI*2/segments;
      positions.push(map(x+Math.cos(angle)*r,y+Math.sin(angle)*r));
    }
    for(let i=1;i<segments-1;i++)indices.push(first,first+i,first+i+1);
  }
  if(indices.length)face(g,m,positions,indices);
}

function octagon(r,c){
  return [[c,r],[-c,r],[-r,c],[-r,-c],[-c,-r],[c,-r],[r,-c],[r,c]];
}

function floorAndRoof(g,m){
  const borderPlan=octagon(radius,corner);
  const innerPlan=octagon(3.70,1.53);
  slab(g,border,borderPlan,-.067,.118);
  slab(g,graphite,innerPlan,-.005,.010);
  const rim=[];
  for(let i=0;i<borderPlan.length;i++){
    const j=(i+1)%borderPlan.length;
    rim.push(i,i+8,j+8,i,j+8,j);
  }
  face(g,border,[...borderPlan,...innerPlan].map(([x,z])=>[x,0,z]),rim);
  const cells=[];
  for(let iy=-17;iy<=17;iy++){
    for(let ix=-17;ix<=17;ix++){
      const x=ix*.206,y=iy*.206;
      if(Math.abs(x)+Math.abs(y)<5.16)cells.push([x,y]);
    }
  }
  emitterDots(g,floorDot,cells,.011,(x,z)=>[x,.002,-z],4);
  slab(g,joint,octagon(radius,corner),roof+.057,.114);
  slab(g,hull,octagon(3.58,1.43),roof+.028,.056);
  const ribs=[[.02,2.82],[2.4,.025],[.02,-2.82],[-2.4,.025]];
  ribs.forEach(([x,z],i)=>{
    const ridge=box(g,joint,x,roof+.005,z,i%2===0?4.45:.091,.031,i%2===0?.091:5.24);
    ridge.name='Ceiling panel reveal';
  });
  box(g,m.metal,0,3.329,0,.66,.048,.66).rotation.y=Math.PI/4;
  box(g,joint,0,3.296,0,.54,.022,.54).rotation.y=Math.PI/4;
}

function horizontalTube(g,w,y,z){
  const rod=put(g,new T.CylinderGeometry(.028,.028,w-.07,8),tube,0,y,z);
  rod.rotation.z=Math.PI/2;
  for(const side of [-1,1]){
    box(g,joint,side*(w/2-.025),y,z,.086,.106,.071);
    box(g,insidePewter,side*(w/2-.039),y,z+.021,.062,.065,.051);
  }
}

function poweredBay(g,w,phase){
  const wide=w-.014;
  shellPanel(g,hull,wide,[[0,.18],[.17,.225],[.984,.057],[2.401,.057],[3.36,.193]]);
  const usable=wide-.062;
  const fields=[
    {span:[.25,.90],section:[[.20,.226],[.946,.074]],rows:6},
    {span:[2.50,3.23],section:[[2.421,.071],[3.302,.194]],rows:7},
  ];
  for(const {span,section,rows} of fields){
    shellPanel(g,lower,usable,section,.025);
    const [a,b]=section;
    const surface=y=>a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0]);
    const n=Math.floor((usable-.064)/.113);
    const cells=[];
    for(let row=0;row<rows;row++){
      const y=span[0]+(span[1]-span[0])*row/(rows-1);
      for(let c=0;c<n;c++) {
        const x=(c-(n-1)/2)*.113;
        if((c*5+row*7+phase)%37!==0)cells.push([x,y]);
      }
    }
    emitterDots(g,emitter,cells,.014,(x,y)=>[x,y,surface(y)+.007],5);
  }
  box(g,joint,0,1.734,.064,usable,1.199,.038);
  for(const y of [1.254,1.727,2.201]) horizontalTube(g,usable-.041,y,.100);
  for(const y of [1.024,2.42]){
    box(g,insidePewter,0,y,.073,wide,.031,.058);
  }
}

function verticalTotem(g,m,x,z){
  const inward=Math.atan2(-x,-z);
  const unit=frame(g,'Vertical emitter status totem',x,z,inward);
  shellPanel(unit,joint,.363,[[0,.048],[.18,.087],[2.47,.098],[3.32,.033]],.068);
  shellPanel(unit,tealBacking,.236,[[.166,.108],[2.673,.116],[3.247,.059]],.028);
  for(let i=0;i<10;i++){
    const y=.344+i*.251;
    box(unit,joint,0,y,.124,.212,.138,.032);
    for(const sign of [-1,1]){
      box(unit,m.trim,sign*.052,y,.153,.070,.081,.028);
      box(unit,cream,sign*.052,y,.169,.052,.066,.010);
    }
  }
  box(unit,insidePewter,0,2.96,.104,.195,.331,.037);
  box(unit,joint,0,2.96,.126,.145,.227,.017);
  for(let i=0;i<4;i++)box(unit,tealBacking,0,2.896+i*.039,.137,.106,.016,.011);
}

function jambPolygon(g,m,polygon,z,depth){
  const shape=new T.Shape(polygon.map(([x,y])=>new T.Vector2(x,y)));
  const solid=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  return put(g,solid,m,0,0,z);
}

function doorway(g,m,wall){
  for(const sign of [-1,1]){
    const x=(corner+halfDoor)/2*sign;
    const fixture=frame(g,'Holosuite doorway flanking section',x,radius,Math.PI);
    box(fixture,hull,0,roof/2,.046,corner-halfDoor,roof,.092);
    const wing=[[.812,.05],[1.36,.05],[1.68,.418],[1.58,1.454],
      [1.72,2.66],[1.30,3.21],[1.077,2.79],[.931,2.2]];
    jambPolygon(fixture,hull,wing.map(([p,y])=>[p*sign+x,y]),.099,.043);
    wall(.87*sign,radius-.063,corner*sign,radius-.063,.069);
  }
  // Open passage at z=4.20. The arch projects into the chamber only.
  const moulding=frame(g,'Holosuite inward arch',0,radius,Math.PI);
  const guides=[[.80,0],[.80,1.17],[.81,1.89],[.777,2.20],
    [.69,2.451],[.58,2.617],[.38,2.732]];
  for(const sign of [-1,1]){
    const outer=[[1.07,.0],[1.11,1.21],[1.132,2.01],[1.09,2.48],
      [.91,2.78],[.73,2.94],[.38,3.09]];
    const shape=[...guides,...outer.slice().reverse()].map(([x,y])=>[sign*x,y]);
    jambPolygon(moulding,joint,shape,.004,.284);
    jambPolygon(moulding,insidePewter,shape,.299,.036);
    for(let i=0;i<6;i++){
      const [a,b]=[guides[i],guides[i+1]];
      const n=Math.ceil((b[1]-a[1])/.092);
      for(let j=0;j<n;j++){
        const k=j/n;
        const x=sign*(T.MathUtils.lerp(a[0],b[0],k)+.053);
        const y=T.MathUtils.lerp(a[1],b[1],k);
        box(moulding,m.metal,x,.044+y,.344,.075,.025,.048);
      }
    }
    const fin=[[1.16,.022],[1.28,.022],[1.58,.361],[1.46,1.56],
      [1.69,2.69],[1.39,3.088],[1.134,2.54]];
    jambPolygon(moulding,m.metal,fin.map(([x,y])=>[x*sign,y]),.091,.062);
    wall(.882*sign,3.988,.882*sign,4.193,.079);
  }
  jambPolygon(moulding,joint,[[-.43,2.75],[-.31,2.75],[-.25,2.67],[.25,2.67],
    [.31,2.75],[.43,2.75],[.43,3.36],[-.43,3.36]],.002,.292);
  jambPolygon(moulding,insidePewter,[[-.37,2.94],[-.26,2.94],[-.22,2.82],[.22,2.82],
    [.26,2.94],[.37,2.94],[.37,3.17],[-.37,3.17]],.298,.030);
  box(moulding,m.metal,0,3.196,.163,3.48,.327,.248);
  for(const side of [-1,1])box(moulding,tealBacking,side*1.424,2.961,.235,.133,.050,.054);
}

export function holosuite(m,wall){
  const room=new T.Group();
  room.name='Holosuite';
  floorAndRoof(room,m);
  doorway(room,m,wall);
  for(let i=1;i<shellPlan.length;i++){
    const a=shellPlan[i],b=shellPlan[(i+1)%shellPlan.length];
    const [dx,dz]=[b[0]-a[0],b[1]-a[1]];
    const w=Math.hypot(dx,dz);
    const edge=frame(room,'Faceted holosuite emitter wall',(a[0]+b[0])/2,
      (a[1]+b[1])/2,-Math.atan2(dz,dx));
    poweredBay(edge,w,i);
    wall(...a,...b,.239);
  }
  for(const [x,z] of shellPlan)verticalTotem(room,m,x*.974,z*.974);
  return batch(room);
}
