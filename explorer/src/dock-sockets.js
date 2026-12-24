import * as T from 'three';
import {group,box,put} from './parts.js';
import {socketBacking,socketFront} from './port-layout.js';

// Printed p. 53 sets the maximum inner diameter. The nine outer castings
// are fitted to the dorsal plan, centered on their actual lock leaves.
const r=3.81,segments=28;
export {socketFront};

function sleeve(g,material,profile,name){
  const geometry=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(y,x)),segments);
  const pipe=put(g,geometry,material,0,0,0);
  pipe.rotation.z=-Math.PI/2;
  pipe.name=name;
}

function cheek(g,m,sign){
  // (tangent, reach, half-height, return). Keep the mouth recessed between
  // two continuous, splayed castings. Each cheek keys into the ring beam.
  const long=sign<0;
  const sections=[
    [6.28,677.49,8.07,665],[9.4,677.38,10.8,665],
    [16.2,676.55,12.37,664],
    ...long?[
      [24.4,676.45,11.84,664],[32.3,679.38,11.4,664],
      [36.9,692.7,11.16,664],[44.6,719.32,10.91,664]
    ]:[
      [21.2,679.83,11.84,664],[25.4,705.45,11.4,664],
      [29.3,711.7,11.16,664],[32.95,719.72,10.91,664]
    ],
  ];
  const profiles=sections.map(([u,x,h,base])=>[
    [base,-h-.66],[x-6.1,-h],[x-1.42,-.76*h],[x,-.29*h],
    [x,.39*h],[x-2.1,.84*h],[x-6.75,h],[base,h+1.9],
  ].map(([a,b])=>[a,b,sign*u]));
  const vertices=[],indices=[];
  for(let i=0;i<profiles.length-1;i++){
    for(let k=0;k<8;k++){
      const n=(k+1)%8,j=vertices.length/3;
      for(const v of [profiles[i][k],profiles[i][n],profiles[i+1][n],profiles[i+1][k]])vertices.push(...v);
      if(sign>0)indices.push(j,j+1,j+2,j,j+2,j+3);
      else indices.push(j,j+2,j+1,j,j+3,j+2);
    }
  }
  for(const side of [0,profiles.length-1]){
    const j=vertices.length/3;
    vertices.push(...profiles[side].flat());
    for(let k=1;k<7;k++){
      if((side===0)===(sign>0))indices.push(j,j+k+1,j+k);
      else indices.push(j,j+k,j+k+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  put(g,geo,m.hull,0,0,0).name='Retracted clamp housing';
  const panel=(material,x,y,offset,d,h,w)=>box(g,material,x,y,sign*offset,d,h,w);
  if(!m.auxiliary){
    const offset=long?20.65:17.38;
    panel(m.dark,676.86,.50,offset,1.28,6.83,6.21);
    for(let i=-2;i<=2;i++)panel(m.light,677.60,i*1.215+.51,offset,.34,.44,5.62);
  }
  panel(m.bronze,677.46,0,11.97,1.82,9.77,3.16);
  panel(m.dark,678.24,0,11.82,.71,8.92,2.50);
  panel(sign<0?m.blue:m.beacon,678.51,3.10,11.82,.59,1.21,1.44);
  for(const side of [-1,1]){
    panel(m.dark,675.19,side*8.16,6.54,6.93,2.72,6.94);
    panel(m.light,677.83,side*7.92,6.78,2.17,1.52,5.52);
  }
}

export function smallSocket(parent,m,angle,end,level){
  const g=group('Auxiliary full-bore sleeve and retracted cheeks');
  g.rotation.y=-angle;
  g.position.y=level;
  parent.add(g);
  const back=socketBacking,front=socketFront;
  const seal=put(g,new T.CircleGeometry(7.95,segments),m.seam,back,0,0);
  seal.rotation.y=Math.PI/2;
  seal.name='Closed auxiliary tunnel backing';
  sleeve(g,m.dark,[[end+.19,7.81],[back,7.81],[back+.49,7.75],[front-2.10,6.38],[front-1.63,5.84]],'Tapered barrel');
  sleeve(g,m.bronze,[[front-1.63,5.84],[front-1.02,5.77],[front-1.02,4.76]],'Stepped auxiliary flange');
  sleeve(g,m.light,[[front-1.02,4.76],[front-.28,4.55],[front,4.28]],'Outer return');
  sleeve(g,m.gold,[[front,4.28],[front,r]],'Auxiliary tunnel lip');
  // The intermediate ring lies on the same straight 3.81 m wall.
  const passage=m.auxiliary?[[front,r],[back,r]]:[[front,r],[back+1.12,r],[back,r]];
  sleeve(g,m.dark,passage,'7.62 metre auxiliary passage');
  for(const s of [-1,1])cheek(g,m,s);
  if(m.auxiliary)g.add(m.auxiliary.clone());
}
