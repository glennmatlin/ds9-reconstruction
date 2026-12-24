import * as THREE from 'three';
import {box,group,put,slab} from './parts.js';

// The principal pylon cutaway gives the transfer tunnel and local ribs.
// The desks, luggage handling and visitor lounge are fitted reconstructions.
function fixture(parent,name,x,z,angle=0){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=angle;
  parent.add(node);
  return node;
}

function bounds(node,wall,points,radius=.028){
  const a=node.rotation.y,c=Math.cos(a),s=Math.sin(a);
  const p=points.map(([x,z])=>[node.position.x+x*c+z*s,node.position.z-x*s+z*c]);
  for(const [i,v] of p.entries())wall(...v,...p[(i+1)%p.length],radius);
}

function bevelRect(w,d,c,x=0,z=0){
  const [a,b,p,q]=[x-w*.5,x+w*.5,z-d*.5,z+d*.5];
  return [[a+c,p],[b-c,p],[b,p+c],[b,q-c],[b-c,q],[a+c,q],[a,q-c],[a,p+c]];
}

function layer(g,m,outline,scale,y,h,edge=0){
  return slab(g,m,outline.map(([x,z])=>[x*scale,z*scale]),y,h,edge);
}

function face(g,m,points,z,depth=0){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  const geo=depth?new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}):new THREE.ShapeGeometry(shape);
  return put(g,geo,m,0,0,z);
}

function line(g,m,[x,y],[a,b],z,w,h=.022){
  const stroke=box(g,m,(x+a)*.5,(y+b)*.5,z,Math.hypot(a-x,b-y),w,h);
  stroke.rotation.z=Math.atan2(b-y,a-x);
}

function panelFace(g,m,x,y,w,h,z,c,thickness){
  return face(g,m,bevelRect(w,h,c,x,y),z,thickness);
}

function deskReadout(parent,m,x,z,a,accent){
  const panel=fixture(parent,'Visitor or staff display',x,z,a);
  panel.position.y=1.062;
  box(panel,m.charcoal,0,.045,0,.639,.083,.279);
  const screen=group('Angled terminal');
  screen.rotation.x=.457;
  screen.position.set(0,.179,-.014);
  panel.add(screen);
  panelFace(screen,m.bronze,0,.005,.595,.323,-.033,.052,.052);
  panelFace(screen,m.glassDark,0,.005,.528,.274,.020,.037,.016);
  for(let j=0;j<5;j++){
    box(screen,j===1?m.amber:accent,-.029+(.022*j),.085-.040*j,.044,.382-(j*.047),.015,.011);
    box(screen,j===2?m.red:m.metal,.195,.085-.040*j,.044,.042,.012,.011);
  }
  for(let j=-1;j<=1;j++)box(panel,accent,j*.161,.091,.093,.087,.019,.033);
}

function panels(parent,m,side,x,z){
  const arm=fixture(parent,'Inset desk face',x,z,side*.23);
  const shell=bevelRect(.764,.747,.085,0,.578);
  face(arm,m.charcoal,shell,-.012,.048);
  panelFace(arm,m.bronze,0,.578,.682,.664,.035,.074,.027);
  panelFace(arm,m.rust,0,.578,.609,.573,.062,.065,.013);
  for(let i=0;i<3;i++){
    const s=side*(.13+i*.116);
    line(arm,i%2?m.metal:m.brass,[s,.359],[s-side*.143,.812],.083,.028,.015);
  }
}

function desk(parent,m,wall,side,accent){
  const station=fixture(parent,'Pylon visitor reception desk',side*4.125,4.529,-side*2.245);
  const outline=[
    [-1.34,-.438],[1.42,-.438],[1.562,-.225],[1.47,.147],[1.24,.433],
    [.797,.478],[-.974,.478],[-1.34,.397],[-1.56,.13],[-1.52,-.183]
  ];
  layer(station,m.charcoal,outline,.905,.074,.148);
  layer(station,m.metal,outline,.899,.461,.681,.019);
  layer(station,m.charcoal,outline,.966,.820,.143,.012);
  layer(station,m.bronze,outline,1,.918,.088,.008);
  layer(station,m.brass,outline,.976,.973,.032);
  layer(station,m.metal,outline,.934,1.002,.035,.007);
  layer(station,m.charcoal,outline,.861,1.021,.019);
  box(station,m.charcoal,0,.614,.435,1.037,.283,.092);
  box(station,m.bronze,0,.614,.489,.935,.220,.027);
  for(let i=0;i<7;i++){
    box(station,i%3===1?accent:m.charcoal,(i-3)*.117,.616,.508,.068,.084,.012);
  }
  panels(station,m,-1,-.887,.367);
  panels(station,m,1,.886,.367);
  box(station,m.amber,-.103,.815,.490,1.468,.029,.013);
  deskReadout(station,m,-.657,-.109,.194,accent);
  deskReadout(station,m,.703,.137,Math.PI+.241,accent);
  box(station,m.trim,-.055,1.044,.164,.314,.020,.186).rotation.y=.21;
  box(station,m.bronze,-.044,1.060,.101,.263,.017,.048).rotation.y=.21;
  bounds(station,wall,outline,.042);
}

function dockDiagram(g,m,accent){
  for(const r of [.242,.175,.088]){
    put(g,new THREE.TorusGeometry(r,.007,5,26),accent,-.201,1.694,.393);
  }
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3+.21, x=Math.cos(a), y=Math.sin(a);
    line(g,m.amber,[-.201+x*.084,1.694+y*.084],[-.201+x*.239,1.694+y*.239],.393,.015,.010);
  }
  for(let i=0;i<5;i++){
    box(g,i%3===1?m.amber:accent,.271,1.862-i*.080,.393,.303-.042*(i%3),.019,.009);
  }
}

function rack(parent,m,wall,side,accent){
  const hardware=fixture(parent,'Pylon equipment bank',side*5.36,8.431,-side*Math.PI/2);
  const span=3.24;
  slab(hardware,m.charcoal,bevelRect(3.39,.813,.097),.118,.231);
  slab(hardware,m.bronze,bevelRect(3.39,.816,.097),.244,.074);
  box(hardware,m.charcoal,0,1.283,-.276,span,2.04,.177);
  box(hardware,m.metal,0,2.391,-.03,span,.19,.629);
  box(hardware,m.charcoal,0,2.484,-.019,span+.121,.10,.703);
  box(hardware,accent,0,2.425,.339,span-.108,.035,.018);
  for(const x of [-1.52,-.51,.504,1.53]){
    box(hardware,m.charcoal,x,1.267,.026,.102,2.075,.611);
    box(hardware,m.bronze,x,1.266,.346,.057,1.927,.029);
    box(hardware,m.metal,x,1.40,.365,.035,1.45,.019);
  }
  for(const side of [-1,1]){
    const x=1.017*side;
    panelFace(hardware,m.charcoal,x,.690,.894,.755,.199,.079,.099);
    panelFace(hardware,m.metal,x,.690,.833,.699,.294,.071,.058);
    panelFace(hardware,m.rust,x,.690,.731,.601,.348,.062,.025);
    box(hardware,m.bronze,x,.705,.376,.318,.067,.014);
    for(let j=0;j<9;j++){
      const px=x+((j%3)-1)*.216,y=1.323+Math.floor(j/3)*.278;
      box(hardware,m.charcoal,px,y,.295,.175,.238,.127);
      box(hardware,j===4?m.bronze:m.metal,px,y,.369,.141,.174,.043);
      if(j%3!==0)box(hardware,j%2?m.amber:accent,px,y+.051,.394,.083,.023,.015);
      for(const yy of [y-.031,y+.013])box(hardware,m.charcoal,px,yy,.393,.081,.011,.010);
    }
  }
  panelFace(hardware,m.charcoal,0,1.598,.947,1.213,.244,.085,.092);
  panelFace(hardware,m.bronze,0,1.598,.854,1.131,.333,.067,.040);
  panelFace(hardware,m.glassDark,0,1.664,.728,.733,.376,.071,.012);
  dockDiagram(hardware,m,accent);
  for(let i=0;i<5;i++)box(hardware,i%2?m.amber:accent,(i-2)*.156,1.145,.401,.095,.060,.019);
  bounds(hardware,wall,bevelRect(3.433,.84,.076,0,.003),.023);
}

function loungeBench(parent,m,side,z,accent,cloth){
  const seat=fixture(parent,'Curved pylon seating section',side*5.237,z,-side*Math.PI/2);
  const plan=[
    [-1.10,-.283],[1.10,-.283],[1.262,-.138],[1.258,.187],
    [1.068,.376],[-1.073,.376],[-1.260,.176],[-1.262,-.129]
  ];
  layer(seat,m.charcoal,plan,.874,.064,.123);
  layer(seat,m.bronze,plan,.918,.224,.22,.016);
  layer(seat,m.metal,plan,1,.391,.139,.011);
  box(seat,m.charcoal,0,.362,.360,1.87,.082,.047);
  box(seat,accent,0,.362,.390,1.692,.027,.022);
  for(let i=-1;i<=1;i++){
    const x=i*.749;
    slab(seat,cloth,bevelRect(.709,.567,.092,x,.032),.508,.079,.026);
    const back=box(seat,m.charcoal,x,.722,-.238,.691,.431,.139);
    back.rotation.x=-.162;
    box(seat,cloth,x,.751,-.149,.609,.324,.073).rotation.x=-.162;
    box(seat,m.bronze,x,.891,-.121,.526,.025,.033).rotation.x=-.162;
    box(seat,m.charcoal,x,.791,-.104,.553,.012,.009);
  }
  for(const x of [-1.151,-.381,.381,1.151]){
    box(seat,m.bronze,x,.570,.210,.061,.328,.055);
    box(seat,m.charcoal,x,.746,.089,.096,.059,.342);
  }
  return [seat,plan];
}

function table(parent,m,wall,side,z,accent){
  const stand=fixture(parent,'Oval lounge table',side*3.816,z,side*.40);
  const shape=bevelRect(.877,1.069,.182);
  const pedestal=bevelRect(.493,.573,.117);
  slab(stand,m.charcoal,pedestal,.051,.102,.012);
  slab(stand,m.bronze,pedestal.map(([x,z])=>[x*.711,z*.711]),.282,.342,.015);
  slab(stand,m.charcoal,shape,.456,.104,.018);
  slab(stand,m.bronze,shape,.522,.042,.010);
  slab(stand,m.metal,shape.map(([x,z])=>[x*.937,z*.938]),.554,.039,.013);
  box(stand,m.charcoal,0,.585,-.198,.278,.018,.355);
  box(stand,accent,0,.596,-.327,.217,.007,.015);
  box(stand,m.trim,-.109,.589,.196,.122,.012,.183).rotation.y=.176;
  bounds(stand,wall,shape,.046);
}

function lounge(g,m,wall,side,upper,accent){
  const upholstery=new THREE.MeshStandardMaterial({
    name:upper?'Upper pylon upholstery':'Lower pylon upholstery',
    color:upper?0x61434a:0x434d55,metalness:.035,roughness:.92,side:THREE.DoubleSide
  });
  const join=fixture(g,'Built-in seat foundation',side*5.50,6.734,-side*Math.PI/2);
  const base=bevelRect(5.583,.46,.114);
  layer(join,m.charcoal,base,1,.075,.15,.013);
  layer(join,m.bronze,base,.981,.167,.056,.012);
  bounds(join,wall,base,.024);
  for(const z of [5.238,8.227]){
    const [seat,shape]=loungeBench(g,m,side,z,accent,upholstery);
    bounds(seat,wall,shape,.052);
    table(g,m,wall,side,z-.018,accent);
  }
}

export function reception(root,m,wall,upper){
  const room=group(upper?'Upper pylon reception furnishings':'Lower pylon reception furnishings');
  root.add(room);
  const deskSide=upper?-1:1;
  const accent=upper?m.teal:m.amber;
  desk(room,m,wall,deskSide,accent);
  rack(room,m,wall,deskSide,accent);
  lounge(room,m,wall,-deskSide,upper,accent);
}
