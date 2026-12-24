import * as T from 'three';
import {surfaceStrip} from './runabout-markings.js';
import {group,put} from './parts.js';
import {cheekX,expanded,foreSideGlazing,inspectionPlate,molded,rectangle,rounded} from './runabout-glazing.js';

// Z increases aft. Probe stations on the fitted pressure shoulders and the
// upper crease in the two front-quarter photos. Width is measured to the
// side wall, before the return rolls over to the windscreen.
const stations=[
  // z, top, horizontal radius, drop, optional half beam at the tip
  [-11.55,-.033,.110,.064,1.832],
  [-11.50,.026,.156,.080,2.026],
  [-11.33,.175,.230,.129,2.288],
  [-11.11,.368,.302,.165,2.488],
  [-10.84,.603,.356,.219,2.665],
  [-10.60,.817,.392,.266],
  [-10.32,1.065,.407,.311],
  [-10.10,1.26,.423,.365],
  [-9.68,1.644,.446,.423],
  [-9.34,1.937,.471,.448],
  [-9.08,2.131,.470,.453],
  [-8.84,2.266,.452,.417],
  [-8.51,2.383,.409,.351],
  [-8.20,2.436,.388,.344],
  [-7.82,2.500,.370,.337],
  [-7.26,2.581,.352,.330],
  [-6.95,2.635,.336,.328]
];

const station=([z,h,r,d,w=cheekX(z)])=>({z,h,r,d,w});
const sections=stations.map(station);
const linear=(a,b,t)=>Object.fromEntries(Object.keys(a).map(key=>[key,T.MathUtils.lerp(a[key],b[key],t)]));
const label=side=>side<0?'Port':'Starboard';

export function cockpitGlass(){
  const pane=new T.MeshStandardMaterial({
    name:'Runabout flight glass',color:0x151520,roughness:.23,metalness:.16,
    transparent:true,opacity:.80,depthWrite:false,side:T.DoubleSide
  });
  // Exposure adapts as the eye enters the pressure cabin. With two surfaces,
  // 0.16 per surface gives the old pilot's 70% transmission straight ahead.
  const eye=new T.Vector3();
  pane.onBeforeRender=(_renderer,_scene,camera,_geometry,batch)=>{
    batch.worldToLocal(camera.getWorldPosition(eye));
    const outside=Math.max(Math.abs(eye.x)-2.50,eye.y-2.00,-eye.y,-eye.z-9.01,eye.z-10);
    pane.opacity=T.MathUtils.lerp(.16,.80,T.MathUtils.smoothstep(outside,0,.47));
  };
  return pane;
}

// Loft a closed wall from a set of outer and inner profiles. Keep hard
// end faces and a continuous highlight around the rolled outside corner.
function loft(g,m,name,rows,smooth=false){
  const positions=rows.flat(2),stride=rows[0].length,n=stride/2;
  const faces=[];
  function quad(a,b,c,d){faces.push(a,b,c,a,c,d);}
  for(let k=1;k<rows.length;k++){
    const start=(k-1)*stride;
    for(let j=0;j<stride;j++){
      const a=start+j,b=start+(j+1)%stride;
      quad(a,b,b+stride,a+stride);
    }
  }
  const last=(rows.length-1)*stride;
  for(let i=0;i<n-1;i++){
    const a=i,b=i+1,c=stride-2-i,d=stride-1-i;
    quad(a,d,c,b);
    quad(last+a,last+b,last+c,last+d);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(faces);
  const hard=geo.toNonIndexed();
  hard.computeVertexNormals();
  if(smooth){
    geo.computeVertexNormals();
    const normal=geo.attributes.normal;
    for(let i=0;i<last*6;i++){
      const id=faces[i],k=id%stride;
      if(k>0&&k<n-1&&id>stride&&id<last){
        hard.attributes.normal.setXYZ(i,normal.getX(id),normal.getY(id),normal.getZ(id));
      }
    }
  }
  const part=put(g,hard,m);
  part.name=name;
  return part;
}

function crown(side,row,depth=0){
  const {z,w,h,r,d}=row;
  const arc=[[side*1.565,h-depth,z],[side*(w-r-.08),h-depth,z]];
  for(let i=0;i<=7;i++){
    const a=i*Math.PI/14;
    arc.push([side*(w-r+(r-depth)*Math.sin(a)),h-d+(d-depth)*Math.cos(a),z]);
  }
  arc.push([side*(w-depth),h-d-.024,z]);
  return arc;
}

function shoulders(g,m,side){
  const name=label(side);
  const rows=sections.map(row=>[...crown(side,row),...crown(side,row,.039).reverse()]);
  loft(g,m.enamel,name+' rolled shoulder',rows,true);
  // The narrow joints follow the roll, then meet the side panel breaks.
  for(const k of [5,8,10,12,15]){
    const row=sections[k];
    const rails=[-1,1].map(s=>{
      const adjacent=sections[k+s];
      const stop=linear(row,adjacent,.008/Math.abs(adjacent.z-row.z));
      return [...crown(side,stop,-.003),...crown(side,stop,.008).reverse()];
    });
    loft(g,m.metal,name+' transverse shoulder joint',rails);
  }
  const lower=sections.slice(0,14).map(({z,h,w,d})=>{
    const high=Math.min(.813,h-d-.010);
    const low=Math.min(-.106,high-.050);
    return [[side*w,high,z],[side*w,low,z],[side*(w-.020),low,z],[side*(w-.020),high,z]];
  });
  const end=-7.015,x=cheekX(end);
  lower.push([[side*x,.813,end],[side*x,-.106,end],[side*(x-.020),-.106,end],[side*(x-.020),.813,end]]);
  loft(g,m.enamel,name+' lower cockpit skin',lower);
  const high=sections.slice(6,13);
  const returnRows=high.map(({z,h,w,d})=>{
    const low=Math.min(.790,h-d-.043),top=h-d-.006;
    return [[side*(w-.001),top,z],[side*(w-.001),low,z],[side*(w-.062),low,z],[side*(w-.062),top,z]];
  });
  loft(g,m.enamel,name+' fore cheek frame',returnRows);
  // Retain the jamb face. The lip ends at -7.067 and the deck at x=2.977.
  const foot=[[2.876,.003],[2.985,.003],[2.985,-.017],[3.094,-.017],[3.094,2.397],[2.876,2.397]];
  molded(g,m.enamel,name+' front pillar',foot,[],(x,y,z)=>[side*x,y,z],-7.050,-6.9185);
  foreSideGlazing(g,m,side);
  inspectionPlate(g,m,side);
  panelJoints(g,m,side);
}

function panelJoints(g,m,side){
  const name=label(side);
  const map=(z,y,d)=>[side*(cheekX(z)+d),y,z];
  const joint=(a,b,start,end)=>surfaceStrip(g,m.metal,name+' cheek seam',a,b,start,end,map);
  for(const i of [5,8,10,12,15]){
    const {z,h,d}=sections[i];
    if(i===15){
      joint(z-.006,z+.006,1.839,h-d-.007);
      joint(z-.006,z+.006,.408,.453);
    }else{
      joint(z-.006,z+.006,.405,h-d-.008);
    }
    joint(z-.006,z+.006,-.101,.167);
  }
  for(const [a,b,y] of [[-10.6,-9.68,.501],[-9.68,-9.08,.914],[-9.08,-8.51,1.210],
    [-8.51,-7.26,1.840],[-8.51,-7.26,.852]]){
    joint(a,b,y-.005,y+.005);
  }
  for(const [a,b,top] of [[-9.645,-9.118,1.104],[-9.041,-8.546,1.565]]){
    // Shallow stepped alloy hatches on the blank cheek.
    const outline=[[a,.51],[b,.51],[b,top],[a+.053,top-.18],[a,top-.29]];
    molded(g,m.enamel,name+' cheek inset',outline,[],map,-.008,.012);
  }
  const y=.295,z=-10.396;
  const medallion=Array.from({length:16},(_,k)=>{
    const a=k*Math.PI/8;
    return [z+.113*Math.cos(a),y+.113*Math.sin(a)];
  });
  molded(g,m.pennant,name+' insignia roundel',medallion,[],map,-.005,.006);
  const delta=[[-.134,-.056],[.018,-.033],[.119,-.084],[.018,.088]].map(([u,v])=>[u+z,v+y]);
  molded(g,m.enamel,name+' delta',delta,[],map,.003,.011);
}

const screenZ=y=>-10.612+1.166*(y-.861);
const screen=(x,y,d)=>[x,y,screenZ(y)+d];
const offset=(x,y,d)=>screen(x,y,d+.077*(Math.abs(x)-.757));

function windscreen(g,m){
  const casting=group('Paired recessed windshield');
  g.add(casting);
  const panes=[-1,1].map(s=>rounded(rectangle(s*.765-.565,s*.765+.565,1.133,2.091),.107));
  // The broad common well flares toward the nose. The base reaches
  // the apron and the side returns overlap both rolled shoulders.
  const mouth=[[-1.614,.786],[1.614,.786],[1.660,2.264],[-1.660,2.264]];
  const bevel=[[-1.456,.827],[1.456,.827],[1.503,2.237],[-1.503,2.237]];
  const seat=rectangle(-1.411,1.411,1.056,2.16);
  molded(casting,m.faceplate,'Outer windshield surround',mouth,[bevel],screen,-.033,.107);
  for(let i=0;i<4;i++){
    const corners=[i,(i+1)%4];
    const rows=corners.map(k=>{
      const [x,y]=bevel[k],[u,v]=seat[k];
      return [screen(x*1.009,y-.011,-.034),screen(u,v,.052),screen(u,v,.097),screen(x*1.012,y-.011,.021)];
    });
    loft(casting,i===0?m.metal:m.alloy,'Window well return '+i,rows);
  }
  molded(casting,m.alloy,'Through-cut pressure skin',rectangle(-1.434,1.434,1.028,2.191),
    panes.map(p=>expanded(p,.058)),screen,.050,.138);
  for(const [i,loop] of panes.entries()){
    const frame=group('Window '+(i+1));
    casting.add(frame);
    const edge=(r,d,map=screen)=>expanded(loop,r).map(([x,y])=>map(x,y,d));
    const rings=[edge(.073,.080),edge(.073,.046),edge(.057,.036),edge(.041,.038),
      edge(.021,.093,offset),edge(.016,.154,offset),edge(.046,.154,offset),edge(.067,.107)];
    const points=rings.flat(2),faces=[],n=loop.length;
    for(let k=0;k<rings.length;k++){
      const l=(k+1)%rings.length;
      for(let j=0;j<n;j++){
        const a=k*n+j,b=k*n+(j+1)%n;
        const c=l*n+(j+1)%n,d=l*n+j;
        faces.push(a,b,c,a,c,d);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setIndex(faces);
    const hard=geo.toNonIndexed();hard.computeVertexNormals();
    put(frame,hard,m.alloy).name='Window lip';
    molded(frame,m.charcoal,'Window gasket',expanded(loop,.026),[loop],offset,.095,.150);
    molded(frame,m.glass,'Seated glass',expanded(loop,.008),[],offset,.111,.134);
  }
}

function apron(g,m,belt){
  const height=z=>.864+.905*(z+10.6);
  // The registration is seated on this face. Two return flanges bring
  // the thinner casting back to the walls of the raised housing.
  const map=(x,z,d)=>[x,height(z)+d,z];
  const tip=[[-1.591,-11.306],[1.591,-11.306],[1.655,-10.592],[-1.655,-10.592]];
  molded(g,m.faceplate,'Inclined registry casting',tip,[],map,-.092,0);
  const panel=[[-1.38,-11.243],[1.38,-11.243],[1.443,-10.699],[-1.443,-10.699]];
  molded(g,m.alloy,'Registry insert',panel,[],map,-.013,.011);
  for(const side of [-1,1]){
    const x=side*1.216;
    molded(g,m.pennant,'Bow registration index',rectangle(x-.119,x+.119,-10.774,-10.737),[],map,.005,.016);
  }
  belt(g,m.enamel,[
    [-11.55,1.715,-.136,-.032,.032],[-11.48,1.905,-.141,.033,.045],
    [-11.32,1.881,-.148,.174,.023],[-11.28,1.73,-.149,.201,.026],
    // The fixed deck starts at -10.72. Rebate the heel over its leading edge.
    [-10.756,1.717,-.179,.678,.042],[-10.730,1.716,.006,.701,.043],
    [-10.63,1.714,.006,.792,.046],[-10.541,1.676,.006,.823,.042]
  ]).name='Nose foundation';
}

export function bow(g,m,belt){
  // Match the underside to the full beam at the side wall. A symmetric
  // bevel here leaves visible daylight beneath the lower cockpit panels.
  const bottom=[-.163,-.199,-.272,-.364,-.451,-.541,-.642,-.721,-.863,-.944,
    -.997,-1.041,-1.090,-1.137,-1.16,-1.18,-1.19];
  const keel=sections.map(({z,w},i)=>{
    const low=bottom[i],top=-.031-.20*Math.max(0,-11.265-z);
    const x=w-.007,r=Math.min(.34,(top-low)*.71);
    const left=[[x,top],[x,low+r],[x-r*.22,low+r*.29],[x-r*.68,low+r*.06],[x-r*1.34,low]];
    return [...left,...left.slice().reverse().map(([a,b])=>[-a,b])].map(([a,b])=>[a,b,z]);
  });
  loft(g,m.enamel,'Rising fore keel',keel);
  apron(g,m,belt);
  windscreen(g,m);
  for(const side of [-1,1])shoulders(g,m,side);
}
