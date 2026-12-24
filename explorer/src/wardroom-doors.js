import * as T from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {doorAxis,rear,rearHalf} from './wardroom-plan.js';

const height=3.78;
const doorway=1.86;
const doorHead=2.43;
const doorPositions=[-doorAxis,doorAxis];
const tangent=x=>Math.atan2(rear(x-.01)-rear(x+.01),.02);

const monitorCase=new T.MeshStandardMaterial({
  name:'Wardroom ink-blue grille',color:0x172532,roughness:.62,metalness:.26,side:T.DoubleSide,
});
const tubeBlue=new T.MeshStandardMaterial({
  name:'Wardroom blue monitor tubes',color:0x639ddd,emissive:0x257cda,emissiveIntensity:1.16,
  roughness:.61,side:T.DoubleSide,
});
const paleBlue=new T.MeshStandardMaterial({
  name:'Wardroom milky blue tube edge',color:0xb4cee9,emissive:0x69b0d3,emissiveIntensity:.42,
  roughness:.68,side:T.DoubleSide,
});

function place(g,name,x,z,angle){
  const node=group(name);
  node.position.set(x,0,z);
  node.rotation.y=angle;
  g.add(node);
  return node;
}

function octagon(w,h,c){
  const x=w/2,y=h/2;
  return [[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],
    [x,y-c],[x-c,y],[-x+c,y],[-x,y-c]];
}

function plate(g,m,polygon,x,y,z,depth,bevel=0){
  const shape=new T.Shape(polygon.map(([u,v])=>new T.Vector2(u,v)));
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
  return put(g,geo,m,x,y,z);
}

function slopeBar(g,m,a,b,z,h,d){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const line=box(g,m,(a[0]+b[0])/2,(a[1]+b[1])/2,z,Math.hypot(dx,dy),h,d);
  line.rotation.z=Math.atan2(dy,dx);
}

function segment(min,max){
  const count=Math.ceil((max-min)/.54);
  return Array.from({length:count+1},(_,i)=>min+(max-min)*i/count);
}

function shell(g,m,x0,x1,y0,y1,z0,z1){
  const xs=segment(x0,x1);
  const along=(list,z)=>list.map(x=>[x,rear(x)+z]);
  const footprint=[...along(xs,z1),...along(xs.toReversed(),z0)];
  slab(g,m,footprint,(y0+y1)/2,y1-y0);
}

function wallSection(g,m,x0,x1,wall,[monitorX,monitorWidth]){
  const recessLow=.835,recessHigh=2.706;
  const left=monitorX-monitorWidth*.45,right=monitorX+monitorWidth*.45;
  // Two skins leave a continuous void for the door tracks. The room
  // finish sits farther from the track where the curved face narrows it.
  shell(g,m.wall,x0,x1,0,recessLow,.145,.172);
  shell(g,m.wall,x0,x1,recessHigh,height,.145,.172);
  shell(g,m.wall,x0,left,recessLow,recessHigh,.145,.172);
  shell(g,m.wall,right,x1,recessLow,recessHigh,.145,.172);
  shell(g,m.charcoal,left,right,recessLow,recessHigh,.145,.157);
  for(const x of [left,right]){
    box(g,m.charcoal,x,(recessLow+recessHigh)/2,rear(x)+.161,.023,recessHigh-recessLow,.030);
  }
  shell(g,m.wall,x0,x1,0,height,-.172,-.145);
  for(const side of [-1,1]){
    const edge=(a,b)=>[Math.min(a*side,b*side),Math.max(a*side,b*side)];
    shell(g,m.charcoal,x0,x1,.012,.240,...edge(.171,.191));
    shell(g,m.bronze,x0,x1,.247,.278,...edge(.172,.196));
    shell(g,m.charcoal,x0,x1,3.380,3.610,...edge(.157,.193));
    shell(g,m.metal,x0,x1,3.513,3.560,...edge(.192,.205));
    shell(g,m.bronze,x0,x1,3.612,3.664,...edge(.171,.195));
  }
  const xs=segment(x0,x1);
  for(let i=1;i<xs.length;i++)wall(xs[i-1],rear(xs[i-1]),xs[i],rear(xs[i]),.206);
}

function grille(g,m,x,width){
  const frame=place(g,'Wardroom blue grille monitor',x,rear(x)+.139,tangent(x));
  frame.scale.z=.14;
  const wide=width/2;
  const outline=[[-wide+.13,-.88],[wide-.135,-.88],[wide,-.749],
    [wide,.839],[wide-.154,.94],[.245,.83],[0,.728],[-.245,.83],
    [-wide+.154,.94],[-wide,.838],[-wide,-.748]];
  plate(frame,m.charcoal,outline,0,1.77,.171,.035,.006);
  const rim=outline.map(([u,v])=>[u*.972,v*.957]);
  for(let i=0;i<rim.length;i++)slopeBar(frame,m.metal,
    [rim[i][0],rim[i][1]+1.77],[rim[(i+1)%rim.length][0],rim[(i+1)%rim.length][1]+1.77],
    .214,.036,.029);
  plate(frame,monitorCase,outline.map(([u,v])=>[u*.911,v*.868]),0,1.769,.208,.010);
  const tubeWidth=width*.806;
  for(const y of [1.28,1.755,2.228]){
    box(frame,m.charcoal,0,y,.228,tubeWidth+.043,.206,.026);
    box(frame,tubeBlue,0,y,.247,tubeWidth,.081,.022);
    box(frame,paleBlue,0,y+.018,.260,tubeWidth-.032,.016,.008);
    for(const s of [-1,1])box(frame,m.bronze,s*(tubeWidth/2-.039),y,.253,.082,.119,.028);
  }
  const n=Math.ceil(tubeWidth/.091);
  for(let i=0;i<n;i++){
    const a=(i+.5-n/2)*tubeWidth/n;
    for(const y of [1.126,1.47,1.935,2.365]){
      box(frame,i%5===2?m.metal:m.charcoal,a,y,.236,.030,.094,.020);
    }
  }
}

function lightPillar(g,m,x){
  const frame=place(g,'Wardroom wall light',x,rear(x)+.139,tangent(x));
  frame.scale.z=.26;
  const shape=[[-.106,.32],[.103,.32],[.156,.586],[.145,2.883],[.096,3.095],
    [-.096,3.095],[-.145,2.853],[-.156,.587]];
  plate(frame,m.bronze,shape,0,0,.144,.058,.007);
  plate(frame,m.charcoal,shape.map(([u,y])=>[u*.76,1.70+(y-1.70)*.92]),
    0,0,.202,.019);
  for(let row=0;row<4;row++){
    const y=.664+row*.637;
    plate(frame,m.trim,octagon(.162,.492,.032),0,y,.224,.019,.005);
    plate(frame,m.luminous,octagon(.098,.405,.021),0,y,.245,.009);
  }
}

function doorLeaf(m,side,w){
  const leaf=group('Wardroom sliding leaf');
  box(leaf,m.charcoal,0,doorHead/2,0,w+.003,doorHead,.125);
  // Dark metal leaves with the mirrored raised Vs of the local drawing.
  for(const face of [-1,1]){
    const trim=face>0?m.bronze:m.metal;
    box(leaf,m.metal,0,1.216,face*.066,w-.094,2.30,.018);
    box(leaf,m.charcoal,0,1.218,face*.077,w-.162,2.202,.017);
    box(leaf,m.charcoal,side*(w/2-.065),1.215,face*.086,.03,2.21,.012);
    for(const y of [.460,.720,1.715,1.973]){
      const climb=y<1.25?.384:-.384;
      const a=[-side*(w/2-.069),y];
      const b=[side*(w/2-.094),y+climb];
      slopeBar(leaf,trim,a,b,face*.090,.031,.017);
      slopeBar(leaf,m.wall,[a[0],a[1]-.045],[b[0],b[1]-.045],face*.091,.014,.012);
    }
    slopeBar(leaf,m.bronze,[-side*(w/2-.065),1.214],[side*(w/2-.097),1.214],
      face*.093,.029,.014);
    box(leaf,m.metal,-side*(w/2-.029),1.216,face*.086,.052,2.279,.016);
  }
  return batch(leaf);
}

function control(g,m,x){
  for(const side of [-1,1]){
    const fixture=place(g,'Wardroom sliding door call panel',x,0,side<0?Math.PI:0);
    plate(fixture,m.charcoal,octagon(.216,.454,.046),0,1.391,.150,.037);
    plate(fixture,m.glassDark,octagon(.158,.211,.026),0,1.439,.184,.010);
    for(let i=0;i<3;i++)box(fixture,i===0?m.teal:m.amber,0,1.488-i*.037,.194,
      i===1?.055:.082,.012,.009);
    box(fixture,m.metal,0,1.267,.187,.073,.049,.025);
  }
}

function doorwayAt(g,dynamic,m,x,doors){
  const h=doorway/2;
  const a=[x-h,rear(x-h)],b=[x+h,rear(x+h)];
  const rotation=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  const c=Math.cos(rotation),s=Math.sin(rotation);
  const z=(a[1]+b[1])/2;
  const staticFrame=place(g,'Wardroom door jambs',x,z,rotation);
  const moving=place(dynamic,'Wardroom sliding door assembly',x,z,rotation);
  const r=Math.hypot(b[0]-a[0],b[1]-a[1])/2;
  box(staticFrame,m.charcoal,0,(height+doorHead)/2,0,(r+.053)*2,height-doorHead,.341);
  for(const face of [-1,1]){
    box(staticFrame,m.bronze,0,2.501,face*.153,2*r+.128,.139,.084);
    box(staticFrame,m.metal,0,2.584,face*.190,2*r+.118,.061,.026);
    box(staticFrame,m.charcoal,0,2.686,face*.181,1.02,.127,.039);
    box(staticFrame,m.amber,0,2.686,face*.198,.59,.025,.010);
    box(staticFrame,m.brass,0,-.014,face*.147,2*r,.028,.055);
  }
  for(const side of [-1,1]){
    const jamb=side*(r+.048);
    for(const face of [-1,1]){
      box(staticFrame,m.bronze,jamb,1.222,face*.144,.097,2.444,.072);
      box(staticFrame,m.charcoal,side*(r+.062),1.238,face*.168,.123,2.399,.054);
      box(staticFrame,m.metal,side*(r+.087),1.236,face*.191,.071,2.389,.025);
    }
    // Separate cheek plates straddle the moving leaf, with a stop behind it.
    box(staticFrame,m.charcoal,side*(2*r+.108),doorHead/2,0,.048,doorHead,.304);
  }
  control(staticFrame,m,r+.348);
  const leaves=[doorLeaf(m,-1,r),doorLeaf(m,1,r)];
  moving.add(...leaves);
  function move(t){
    const fraction=T.MathUtils.clamp(t,0,1);
    leaves.forEach((leaf,i)=>{leaf.position.x=(2*i-1)*(r/2+(r+.036)*fraction);});
  }
  move(0);
  doors.push({
    level:11,
    near:([u,v])=>Math.abs((u-x)*c-(v-z)*s)<r+.55&&Math.abs((u-x)*s+(v-z)*c)<1.94,
    move,
    gap:{x1:a[0],z1:a[1],x2:b[0],z2:b[1],r:.075},
  });
}

// The Stage 4 plan places the wardroom behind the Ops set. The recovered
// schematic supplies the three grille fields and mirrored door bracing.
export function wardroomRear(g,m,wall,doors){
  const dynamic=group('Wardroom sliding doors');
  let left=-rearHalf;
  const grilles=[[-5.87,2.08],[0,3.60],[5.87,2.08]];
  for(const [index,x] of doorPositions.entries()){
    wallSection(g,m,left,x-doorway/2,wall,grilles[index]);
    doorwayAt(g,dynamic,m,x,doors);
    left=x+doorway/2;
  }
  wallSection(g,m,left,rearHalf,wall,grilles.at(-1));
  for(const [x,width] of grilles)grille(g,m,x,width);
  for(const x of [-7.09,-4.54,-2.018,2.018,4.54,7.09])lightPillar(g,m,x);
  return dynamic;
}
