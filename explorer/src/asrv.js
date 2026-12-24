import {BufferGeometry,DoubleSide,Float32BufferAttribute,MeshStandardMaterial} from 'three';
import {batch,box,group,put,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {letters} from './fronts.js';

const outer=1.5,inner=1.398,deckBottom=-.57,roofTop=2.43,headroom=2.244;
const hatchWidth=.560,hatchShoulder=2.105,hatchTop=2.173;
const shellPaint=new MeshStandardMaterial({name:'ASRV ceramic grey',color:0xb3b6ae,
  side:DoubleSide,metalness:.29,roughness:.56});
const upholstery=new MeshStandardMaterial({name:'ASRV slate-blue upholstery',color:0x495e72,
  side:DoubleSide,roughness:.88});

function corners(r,cut){
  const a=r-cut;
  return [[-a,-r],[a,-r],[r,-a],[r,a],[a,r],[-a,r],[-r,a],[-r,-a]];
}

function skin(g,m,low,high,bottom,top){
  const vertices=[],indices=[];
  for(const [i,[x,z]] of low.entries()){
    const j=(i+1)%low.length,k=vertices.length/3;
    vertices.push(x,bottom,z,...[high[i][0],top,high[i][1]],
      ...[high[j][0],top,high[j][1]],low[j][0],bottom,low[j][1]);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  put(g,geometry,m);
}

function hatchProfile(w,h,cut,bodyWidth,base,top){
  return [[-bodyWidth,base],[-w,base],[-w,h-cut],[-w+cut,h],[w-cut,h],
    [w,h-cut],[w,base],[bodyWidth,base],[bodyWidth,top],[-bodyWidth,top]];
}

function hatch(g,m,angle,open){
  const wall=group(open?'Open boarding hatch':'Sealed docking hatch');
  wall.position.set(Math.sin(angle)*outer,0,Math.cos(angle)*outer);
  wall.rotation.y=angle;
  g.add(wall);
  const main=hatchProfile(hatchWidth+.031,hatchTop+.045,.069,1.060,-.138,headroom);
  face(wall,shellPaint,main,-.102,.102);
  const socket=hatchProfile(hatchWidth,hatchTop,hatchTop-hatchShoulder,.649,-.105,2.237);
  face(wall,m.charcoal,socket,-.081,.070);
  const interior=hatchProfile(hatchWidth+.003,hatchTop+.006,.065,.673,-.091,2.231);
  face(wall,m.metal,interior,-.125,.022);
  if(!open){
    box(wall,m.charcoal,0,1.098,-.059,1.157,2.227,.118);
    for(const sign of [-1,1]){
      const detail=group('Sealed hatch face',sign===1?0:180);
      detail.position.z=sign===1?-.041:-.132;
      wall.add(detail);
      const panel=[[-.491,.023],[.491,.023],[.491,1.978],[.407,2.094],
        [-.407,2.094],[-.491,1.978]];
      face(detail,m.rust,panel,0,.011);
      box(detail,m.charcoal,0,1.07,.020,.630,.046,.012);
      box(detail,m.metal,0,1.07,.030,.231,.026,.018);
      for(const q of [-1,1])box(detail,m.metal,q*.409,.322,.019,.061,.425,.017);
    }
  }
  for(const sign of [-1,1]){
    box(wall,m.metal,sign*.668,1.041,-.034,.102,1.771,.038);
    box(wall,open?m.luminous:m.amber,sign*.609,1.684,-.110,.028,.542,.021);
    box(wall,m.amber,sign*.648,.161,-.017,.100,.047,.026);
    box(wall,m.charcoal,sign*.875,.533,-.018,.247,.115,.021);
  }
  if(open){
    // Visitor-facing labels remain flush with the fitted three-metre skin.
    letters(wall,'ASRV',m.charcoal,.341,2.209,.050,-.017);
    const exit=group('Cabin exit label',180);
    exit.position.z=-.127;wall.add(exit);
    letters(exit,'EXIT',m.luminous,.257,2.205,.045,.004);
  }
}

function seats(g,m,edges){
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const seat=group('Acceleration seat');
    const x=.855*sx,z=.855*sz,angle=Math.atan2(-sx,-sz);
    seat.position.set(x,0,z);
    seat.rotation.y=angle;
    g.add(seat);

    const base=[[-.220,-.249],[.220,-.249],[.246,-.174],[.246,.176],
      [.193,.238],[-.193,.238],[-.246,.176],[-.246,-.174]];
    slab(seat,m.charcoal,base,.089,.167);
    box(seat,m.metal,0,.245,-.043,.255,.287,.312);
    slab(seat,m.charcoal,base,.427,.089,.018);
    slab(seat,upholstery,base.map(([u,v])=>[u*.893,v*.947+.021]),.489,.062,.021);
    const back=group('Contoured seat back');
    back.position.set(0,.471,-.177);
    back.rotation.x=-.131;
    seat.add(back);
    face(back,m.charcoal,[[-.231,.014],[.231,.014],[.229,.592],[.173,.715],
      [-.173,.715],[-.229,.592]],-.093,.106);
    face(back,upholstery,[[-.183,.082],[.183,.082],[.183,.548],[.126,.651],
      [-.126,.651],[-.183,.548]],.012,.055);
    box(back,upholstery,0,.677,.054,.239,.158,.078);
    for(const s of [-1,1]){
      box(seat,m.metal,s*.238,.542,-.058,.042,.170,.217);
      box(seat,m.charcoal,s*.243,.639,.016,.072,.047,.319);
      const harness=box(back,m.metal,s*.148,.401,.076,.034,.382,.021);
      harness.rotation.z=s*.186;
    }
    const rear=group('Recessed survival stowage');
    rear.position.set(0,0,-.324);
    seat.add(rear);
    box(rear,m.trim,0,1.641,0,.469,.468,.151);
    box(rear,m.metal,0,1.621,.085,.420,.367,.022);
    box(rear,m.charcoal,0,1.708,.100,.185,.043,.026);
    const c=Math.cos(angle),s=Math.sin(angle);
    const project=([u,d])=>[x+c*u+s*d,z-s*u+c*d];
    const hull=[[-.282,-.428],[.282,-.428],[.282,.259],[-.282,.259]];
    for(let i=0;i<hull.length;i++){
      edges.push([...project(hull[i]),...project(hull[(i+1)%hull.length]),.012]);
    }
  }
}

function shell(g,m,edges){
  const outline=corners(outer,.44),lining=corners(inner,.398),
    bottom=corners(1.229,.425),top=corners(1.310,.392);
  slab(g,m.charcoal,bottom,deckBottom+.049,.098);
  skin(g,m.metal,bottom,outline,deckBottom,-.318);
  skin(g,shellPaint,outline,outline,-.318,-.098);
  skin(g,shellPaint,outline,top,headroom,roofTop);
  slab(g,shellPaint,top,roofTop-.035,.070);
  slab(g,m.deck,outline,-.069,.138);
  slab(g,m.trim,outline,headroom+.028,.056);
  for(const [i,a] of outline.entries()){
    const j=(i+1)%outline.length,b=outline[j];
    if(a[0]!==b[0]&&a[1]!==b[1]){
      slab(g,m.metal,[a,b,lining[j],lining[i]],headroom/2,headroom);
    }
    if(a[0]!==outer||b[0]!==outer)edges.push([...lining[i],...lining[j],.028]);
  }
  for(const sign of [-1,1]){
    edges.push([inner,sign*.581,inner,sign*1.0,.018]);
    edges.push([1.366,sign*.581,outer,sign*.581,.018]);
    box(g,m.cream,1.278,.002,sign*.405,.367,.003,.027);
    box(g,m.luminous,0,2.220,sign*.354,1.391,.025,.121);
    box(g,m.metal,0,2.231,sign*.447,1.466,.024,.050);
  }
}

// Section 16.4 gives the three-metre outside dimensions, four docking
// positions and a four-person standard load. The interior arrangement and
// boarding clearance are fitted for the walkthrough.
export function buildAsrv(m){
  const craft=group('Starfleet ASRV'),edges=[];
  shell(craft,m,edges);
  for(let i=0;i<4;i++)hatch(craft,m,i*Math.PI/2,i===1);
  seats(craft,m,edges);
  return {mesh:batch(craft),edges};
}
