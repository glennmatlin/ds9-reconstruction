import {CylinderGeometry,DoubleSide,ExtrudeGeometry,MathUtils,MeshStandardMaterial,Path,Shape,Vector2} from 'three';
import {batch,box,group,put} from './parts.js';
import {face,stripe} from './promenade-parts.js';
import {locate,relative} from './ring-layout.js';

export const sectorGateSize={diameter:2.32,center:1.025,clearRadius:1.128,halfPassage:.461,dx:-1.412,dy:1.960};
const {diameter,center,clearRadius,halfPassage,dx,dy}=sectorGateSize;
const radius=diameter/2,travel=Math.hypot(dx,dy),run=dx/travel,lift=dy/travel;
const treadHalf=[.628,.156];
const olive=new MeshStandardMaterial({name:'Olive pressure armour',color:0x65634b,roughness:.65,side:DoubleSide});
const lightOlive=new MeshStandardMaterial({name:'Cast olive service panels',color:0x7b7659,roughness:.62,side:DoubleSide});
const amberGlass=new MeshStandardMaterial({name:'Amber pressure glazing',color:0xa75f26,
  emissive:0x9b3d12,emissiveIntensity:.33,roughness:.32,metalness:.27,side:DoubleSide});


// Subtract the rectangular track well while leaving each street chord and
// its original joins unaltered outside the pressure-frame footprint.
export function splitSectorFloor(polygon,pose){
  let band=polygon.map(point=>relative(pose,point));
  const kept=[];
  for(const [axis,edge,sign] of [[0,treadHalf[0],1],[0,-treadHalf[0],-1],
    [1,treadHalf[1],1],[1,-treadHalf[1],-1]]){
    if(!band.length)break;
    const inner=[],outer=[];
    let a=band.at(-1),dist=(a[axis]-edge)*sign;
    for(const b of band){
      const end=(b[axis]-edge)*sign;
      if((end>0)!==(dist>0)){
        const t=dist/(dist-end);
        const cross=a.map((value,i)=>MathUtils.lerp(value,b[i],t));
        inner.push(cross);outer.push(cross);
      }
      (end>0?outer:inner).push(b);
      a=b;dist=end;
    }
    if(outer.length>=3)kept.push(outer.map(point=>locate(pose,...point)));
    band=inner;
  }
  return kept;
}

function plate(g,m,outline,r,z,depth){
  const shape=new Shape(outline.map(([x,y])=>new Vector2(x,y)));
  if(r){
    const hole=new Path();
    hole.absarc(0,center,r,0,2*Math.PI,true);
    shape.holes.push(hole);
  }
  return put(g,new ExtrudeGeometry(shape,{steps:1,depth,bevelEnabled:false,curveSegments:24}),m,0,0,z);
}

const frame=[[-3.18,-.153],[3.18,-.153],[3.18,3.84],[2.89,4.17],[2.57,4.53],
  [-2.57,4.53],[-2.89,4.17],[-3.18,3.84]];
const facing=[[-2.97,-.171],[2.97,-.171],[2.97,3.35],[2.46,3.91],[-2.46,3.91],[-2.97,3.35]];

function housing(g,m){
  for(const s of [-1,1]){
    const skin=group('Pressure bulkhead face',s<0?180:0);
    g.add(skin);
    plate(skin,olive,frame,clearRadius,.245,.087);
    plate(skin,lightOlive,facing,1.186,.331,.023);
    for(const q of [-1,1]){
      stripe(skin,m.charcoal,q*1.11,2.16,q*1.50,3.23,.369,.106);
      stripe(skin,m.charcoal,q*1.43,2.15,q*2.18,3.24,.369,.098);
      stripe(skin,m.charcoal,q*1.73,1.99,q*2.65,2.74,.369,.082);
      box(skin,m.rust,q*2.634,1.284,.378,.482,1.63,.085);
      box(skin,m.charcoal,q*2.635,1.438,.431,.357,.676,.052);
      for(let j=0;j<4;j++)box(skin,j===2?m.teal:m.amber,q*2.636,1.58-j*.092,.46,.221-j*.027,.036,.020);
    }
    box(skin,m.bronze,0,3.523,.368,4.94,.245,.145);
    box(skin,m.amber,0,3.51,.45,4.546,.106,.042);
    for(let i=-5;i<=5;i++)box(skin,m.charcoal,i*.435,3.783,.405,.297,.054,.061);
    for(const y of [.231,.326,.421])for(const q of [-1,1]){
      box(skin,m.bronze,q*1.723,y,.365,1.22,.045,.068);
    }
  }
  for(const s of [-1,1])box(g,m.charcoal,s*3.15,1.884,0,.073,4.042,.656);
  box(g,m.bronze,0,4.348,0,5.342,.123,.579);
  for(const s of [-1,1])box(g,m.metal,0,.005,s*.221,1.312,.010,.114);
  // The rack stays tangent to the pitched wheel route. Its teeth are
  // behind the frame and sit alongside the outer flank of the moving teeth.
  const contact=radius+.041;
  const a=[-lift*contact,center+run*contact];
  const b=[a[0]+dx,a[1]+dy];
  for(const s of [-1,1]){
    stripe(g,m.charcoal,...a,...b,s*.206,.082);
    for(let i=0;i<25;i++){
      const t=(i+.5)/25;
      const tooth=box(g,m.bronze,a[0]+t*dx,a[1]+t*dy,s*.204,.055,.044,.047);
      tooth.rotation.z=Math.atan2(dy,dx);
    }
  }
}

function wheel(m){
  const wheel=group('Toothed circular pressure door');
  const toothCount=40;
  const outline=Array.from({length:toothCount},(_,i)=>[[-.5,1.136],[-.27,radius],[.18,radius],[.39,1.136]]
    .map(([t,r])=>{
      const a=(i+t)*2*Math.PI/toothCount;
      return [r*Math.cos(a),r*Math.sin(a)];
    })).flat();
  face(wheel,m.rust,outline,-.112,.224);
  for(const sign of [-1,1]){
    const f=group('Pressure wheel face',sign<0?180:0);
    wheel.add(f);
    const disc=(material,r,z,d)=>put(f,new CylinderGeometry(r,r,d,56).rotateX(Math.PI/2),material,0,0,z);
    disc(m.charcoal,1.095,.124,.035);
    disc(m.rust,1.048,.15,.028);
    for(let i=0;i<3;i++){
      const sweep=group('Glazed wheel sector');
      sweep.rotation.z=(i*120+23)*Math.PI/180;
      f.add(sweep);
      const sector=(r,a,b)=>Array.from({length:10},(_,j)=>{
        const t=(a+(b-a)*j/9)*Math.PI/180;
        return [r*Math.cos(t),r*Math.sin(t)];
      });
      face(sweep,m.charcoal,[...sector(.994,16,103),...sector(.285,103,16)],.173);
      face(sweep,amberGlass,[...sector(.945,19,100),...sector(.338,100,19)],.176);
      stripe(sweep,m.cream,.32,0,1.018,0,.18,.111);
      for(const x of [.461,.679,.917])box(sweep,m.bronze,x,0,.197,.037,.086,.034);
    }
    disc(m.bronze,.302,.178,.042);
    disc(m.charcoal,.236,.202,.040);
    disc(m.rust,.178,.223,.037);
    box(f,m.metal,0,.046,.245,.098,.294,.038);
    box(f,m.bronze,0,.157,.268,.19,.036,.036);
  }
  return batch(wheel);
}

// The panel frame has local +X toward the outer shops, +Z along the street.
export function sectorGate(portal,m,wall,moving,index){
  housing(portal,m);
  const pose={x:portal.position.x,z:portal.position.z,angle:portal.rotation.y};
  const leaf=wheel(m);
  leaf.scale.z=.79;
  const drive=group('Sector gate '+(index+1)+' rolling carrier');
  drive.position.set(pose.x,0,pose.z);
  drive.rotation.y=pose.angle;
  drive.add(leaf);
  const tread=box(drive,m.metal,0,0,0,treadHalf[0]*2,.026,treadHalf[1]*2);
  tread.name='Flush retractable threshold tread';
  moving.add(drive);
  const at=(x,z)=>locate(pose,x,z);
  for(const s of [-1,1]){
    const boundary=s*halfPassage;
    for(const z of [-.391,.391])wall(...at(boundary,z),...at(s*3.18,z),.012);
    wall(...at(boundary,-.391),...at(boundary,.391),.012);
  }
  const [x1,z1]=at(-halfPassage,0),[x2,z2]=at(halfPassage,0);
  const move=value=>{
    const f=MathUtils.clamp(value,0,1);
    leaf.position.set(dx*f,center+dy*f,0);
    leaf.rotation.z=travel*f/radius;
    tread.position.y=MathUtils.lerp(-.185,-.011,MathUtils.smoothstep(f,.33,.86));
  };
  move(0);
  return {
    name:drive.name,level:0,gap:{x1,z1,x2,z2,r:.074},move,
    near(point){
      const [x,z]=relative(pose,point);
      return Math.abs(x)<2.43&&Math.abs(z)<2.21;
    }
  };
}
