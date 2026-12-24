import relief from './rack-offsets.json' with {type:'json'};
import * as T from 'three';
import {pocketCasting} from './pylon-pocket-cast.js';
import physical from './physical-pylon-root.json' with {type:'json'};

// The pressure blade fits the side elevation. In miniature view 9 the
// cast feet spread much farther across the ring. The last two stations
// tuck into the blade. The inboard face is inferred from the elevation.
export const rootStations=[
  // Start above the ore crossovers, which reach 18.4 m on the upper side.
  [20,115],[23,114],[27,110.75],[32,104.8],[41,93],[53,80.9],
  [66,69.2],[78,59.8],[91,51.45],[104,43.6],[119,36],[137,29.25],
  [154,24.41],[169,20.87],[181,18.5]
];

function edges(y,w,sample){
  const [inside,edge,depth]=sample(y);
  const low=.43*depth;
  // Stay within the measured 60 degree side silhouette. Seat the
  // splayed toe on solid metal, inboard of the ring machinery.
  const outer=Math.min(edge-.63*(w-low)-.45,Math.sqrt(662**2-w**2),inside+.68*(edge-inside));
  const heel=Math.min(outer-4,Math.max(outer-(y<40?10:17),inside+.62*(w-low)+.8));
  // Fold inboard before the first equipment recess on each side.
  const u=.34,mid=T.MathUtils.lerp(low,w,u);
  const x=T.MathUtils.lerp(edge-.48,outer,u);
  const inset=Math.max(0,x-Math.sqrt(656**2-mid**2));
  const waist=x-inset*(1-T.MathUtils.smoothstep(y,32,64));
  // Return close to the bevel. A straight chord to mid-blade passes
  // through the working decks even though it is inside the skin.
  // Below the first floor the same face has to sweep inside the
  // machine trays at heights 23-28.5 m on the lower casting.
  const returnEdge=y<=32?[inside+.54*(edge-inside),depth*.59]:
    [edge-.12*(edge-inside),Math.min(depth*.9,w-.42)];
  return [returnEdge,[edge-.48,low],[waist,mid],[outer,w],[heel,w]];
}

// The seven section landmarks come from the saved 1A physical shoulder:
// inner attachment, back of return, two return stations, outer lip,
// midpoint and inner end of the side face. Keep the original 20m toe datum.
// Retain the earlier calibrated elevation span alongside the new
// photographed shoulder. The 60-degree projection is radial*cos(30°)
// plus half the transverse width.
function sideEnvelope(y,z,margin=0){
  const rows=physical.sideEnvelope;
  const station=T.MathUtils.clamp((y-rows[0][0])*2,0,rows.length-1);
  const i=Math.min(rows.length-2,Math.floor(station));
  const bound=T.MathUtils.lerp(rows[i][1],rows[i+1][1],station-i);
  return (bound-.5*Math.abs(z)-margin)/(Math.sqrt(3)/2);
}

function mappedFoot(y){
  const rows=physical.contour;
  if(y<rows[0][0])y=rows[0][0];
  if(y>rows.at(-1)[0])y=rows.at(-1)[0];
  const k=Math.max(1,rows.findIndex(row=>row[0]>=y));
  const [a,first]=rows[k-1],[b,second]=rows[k];
  const t=(y-a)/(b-a);
  const section=first.map((p,i)=>p.map((v,j)=>T.MathUtils.lerp(v,second[i][j],t)));
  // The rear return shares the wall of the occupied working decks.
  // Keep its established 18.32 m lateral seat; only the exterior contour
  // follows the miniature here.
  section[1][1]=Math.max(section[1][1],18.32);
  return section.map(([x,z])=>[Math.min(x,sideEnvelope(y,z,1.5)),z]);
}

function plateFace(panel,y,z){
  const rows=physical.front[panel];
  const k=Math.max(1,rows.findIndex(row=>row[0]>=y));
  const [a,alo,ahi,av]=rows[k-1],[b,blo,bhi,bv]=rows[k];
  const t=T.MathUtils.clamp((y-a)/(b-a),0,1);
  const low=T.MathUtils.lerp(alo,blo,t),high=T.MathUtils.lerp(ahi,bhi,t);
  const f=4*T.MathUtils.clamp((z-low)/(high-low),0,1);
  const j=Math.min(3,Math.floor(f)),q=f-j;
  return T.MathUtils.lerp(T.MathUtils.lerp(av[j],av[j+1],q),
    T.MathUtils.lerp(bv[j],bv[j+1],q),t);
}

function shell(rows,sign,material,name){
  const vertices=[],indices=[];
  const add=v=>vertices.push(...v);
  const triangle=(a,b,c)=>{
    const k=vertices.length/3;
    add(a);add(b);add(c);
    if(sign>0)indices.push(k,k+1,k+2);
    else indices.push(k,k+2,k+1);
  };
  for(let j=1;j<rows.length;j++){
    const lo=rows[j-1],hi=rows[j];
    for(let i=0;i<lo.length;i++){
      const k=(i+1)%lo.length;
      triangle(lo[i],hi[i],hi[k]);triangle(lo[i],hi[k],lo[k]);
    }
  }
  const bottom=rows[0],top=rows.at(-1);
  for(let i=1;i<bottom.length-1;i++){
    triangle(bottom[0],bottom[i],bottom[i+1]);
    triangle(top[0],top[i+1],top[i]);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const mesh=new T.Mesh(geom,material);
  mesh.name=name;return mesh;
}

export const rack={start:46.5,count:60,pitch:1.66};

// Two continuous rows flank the dark slot. Alternating crowns and
// valleys keep the divisions legible even with a single metal finish.
function rackGeometry(sample,sign,m,pressure,fitPressure){
  const positions=[],faces=[];
  const ray=new T.Raycaster(),inward=new T.Vector3(-1,0,0);
  for(let i=0;i<=rack.count*2;i++){
    const t=(i%2===0?i/2:(i-1)/2+.77);
    const y=rack.start+t*rack.pitch;
    const [a,b,d]=sample(y),v=positions.length/3;
    const h=(b-a)*.017;
    const outer=Math.min(2.72,.098*d);
    const z=T.MathUtils.clamp((outer/d-.055)/.033,0,1);
    let x=b+relief.crest;
    if(i%2===0){
      // Seat the valleys below the triangulated skin where the root turns.
      ray.set(new T.Vector3(740,y,sign*outer),inward);
      const surface=ray.intersectObject(pressure,false)[0];
      if(!surface)throw Error('Unsupported pylon rack at '+y);
      x=Math.min(b-h*(1-z),surface.point.x)+relief.valley;
    }
    if(fitPressure){
      const seat=z=>{
        ray.set(new T.Vector3(740,y,sign*z),inward);
        const hit=ray.intersectObject(pressure,false)[0];
        if(!hit)throw Error('Missing fitted rack seat at '+[y,z]);
        return hit.point.x+(i%2===0?relief.valley:relief.crest);
      };
      positions.push(seat(.61),y,sign*.61,seat(outer),y,sign*outer);
    }else positions.push(x-.18,y,sign*.61,x,y,sign*outer);
    if(v>0){
      faces.push(v-2,v,v-1,v-1,v,v+1);
      if(i<rack.count*2)positions.push(...positions.slice(-6));
    }
  }
  if(sign<0)faces.reverse();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const rib=new T.Mesh(geo,m.light);
  rib.name='Paired pylon rack';return rib;
}


// The four plates have a continuous angled face. Their returns seat on
// the actual skin, which turns sharply under the lowest pair.
export const rootPanels=[
  [[29,22,25],[38,22,43],[45,22,56],[50,21,58],[58,20,54],[68,19,48],[74,18,45]],
  [[76,18,44],[84,17,41],[96,16,36],[100,16,34.5]],
  [[102,15.5,34],[116,14,29.5],[127,13.2,26.8]],
  [[129,13,26],[146,12,22],[160,11,19],[166,11,15]]
];

// Registered inner and outer endpoints of the three narrow lid gaps. The
// pressure-side casting stays fixed; only the adjacent lid rims taper.
const lidGaps=[
  {lateral:[18.5,43.5],below:[74.05,73.0],above:[74.35,76.4]},
  {lateral:[16.5,30],below:[100.05,99.25],above:[100.35,101.65]},
  {lateral:[16,23],below:[127.05,126.70],above:[127.35,127.85]}
];
function gapHeight(panel,edge,z){
  if(edge===rootPanels[panel][0][0]&&panel>0){
    const gap=lidGaps[panel-1],t=T.MathUtils.inverseLerp(...gap.lateral,z);
    return T.MathUtils.lerp(...gap.above,T.MathUtils.clamp(t,0,1))-edge;
  }
  if(edge===rootPanels[panel].at(-1)[0]&&panel<3){
    const gap=lidGaps[panel],t=T.MathUtils.inverseLerp(...gap.lateral,z);
    return T.MathUtils.lerp(...gap.below,T.MathUtils.clamp(t,0,1))-edge;
  }
  return 0;
}

// Registered end widening and shallow stand-off on the two small lids.
function lidEndFit(panel,height,z){
  if(panel<2)return [0,z];
  const ramp=(v,a,b)=>T.MathUtils.clamp((b-v)/(b-a),0,1);
  const flare=(start,end)=>{
    const t=ramp(height,start,end);
    return t*t*(2-t);
  };
  let dx=0,dy=0;
  if(height>100.2&&height<114.8){
    const f=flare(101.58,114.8)*ramp(z,26.5,18.35);
    dy=3.10*f;dx=.37*f;
  }
  if(height>116.2&&height<127.2)dx=.31*ramp(height,123.3,116.2)*ramp(height,125.1,126.33)*ramp(z,16.8,18.2);
  if(height>127.2&&height<143.7){
    dy=2.15*flare(127.8,143.7)*ramp(z,20,16.2);
    dx=.34*ramp(height,135,142)*ramp(height,129.15,128.2)*ramp(z,15.95,17.5);
  }
  if(height>146.2&&height<154)dx=.085*ramp(height,149.2,146.2)*ramp(height,151,154)*ramp(z,18.5,17.5);
  return [dx,z+dy];
}

function accessPanels(parent,foot,sign,m,sample,physicalFit=false){
  const skin=[foot,parent.getObjectByName('Tapered curved hull')];
  const ray=new T.Raycaster();
  const positions=new Map();
  const face=(material,a,b,c)=>{
    if(!positions.has(material))positions.set(material,[]);
    positions.get(material).push(...a,...(sign>0?b:c),...(sign>0?c:b));
  };
  const quad=(material,a,b,c,d)=>{
    face(material,a,b,c);face(material,a,c,d);
  };
  function row([y,lo,hi],inset,rise,panel,boundary){
    const [inner,edge,d]=sample(y);
    const limits=[lo+inset,hi-inset];
    if(physicalFit){
      const height=z=>y+gapHeight(panel,boundary,z);
      const adjusted=z=>lidEndFit(panel,height(z),z);
      const seat=z=>{
        ray.set(new T.Vector3(740,height(z),adjusted(z)[1]*sign),new T.Vector3(-1,0,0));
        const hit=ray.intersectObjects(skin,false)[0];
        if(!hit)throw Error('Unsupported fitted pylon plate at '+[y,z]);
        return hit.point.x;
      };
      if(rise===null)return limits.map(z=>[seat(z)-1.8,height(z),adjusted(z)[1]*sign]);
      const ends=limits.map(z=>plateFace(panel,height(z),z)+adjusted(z)[0]);
      let lift=0;
      for(const f of [0,.125,.25,.50,.75,.875,1]){
        const z=T.MathUtils.lerp(...limits,f),x=T.MathUtils.lerp(...ends,f);
        lift=Math.max(lift,seat(z)+1.30-x);
      }
      return limits.map((z,i)=>[Math.min(ends[i]+lift+rise,sideEnvelope(height(z),adjusted(z)[1],-.25)),height(z),adjusted(z)[1]*sign]);
    }
    return limits.map(z=>{
      // A tangent to the pressure blade seen at 60 degrees limits
      // projection beyond the measured side outline.
      const slope=1/Math.sqrt(3);
      // At the upper pair the guide reaches the .96 bevel. Include
      // its 1.30 m relief so it stays under the cover.
      const rail=1.30*T.MathUtils.smoothstep(y,80,116);
      const reach=Math.max(.45*d*slope,(.77*d+rail)*slope-.04*(edge-inner));
      const margin=1.07*(1-T.MathUtils.smoothstep(y,45,71));
      const x=edge+reach-z*slope+.08+margin;
      if(rise!==null)return [x+rise,y,z*sign];
      ray.set(new T.Vector3(730,y,z*sign),new T.Vector3(-1,0,0));
      const support=ray.intersectObjects(skin,false)[0];
      if(!support)throw Error('Unsupported pylon plate at '+[y,z]);
      return [support.point.x-1.8,y,z*sign];
    });
  }
  const rim=rows=>rows.map(r=>r[0]).concat(rows.map(r=>r[1]).reverse());
  const join=(outer,inner,material)=>{
    for(let i=0;i<outer.length;i++){
      const j=(i+1)%outer.length;
      quad(material,inner[i],inner[j],outer[j],outer[i]);
    }
  };
  for(const [index,panel] of rootPanels.entries()){
    const layer=(margin,rise)=>panel.map(([y,lo,hi],i)=>{
      let inset=Math.min(margin,.24*(hi-lo));
      const edge=y;
      if(i===0||i===panel.length-1){
        const [y2,lo2,hi2]=panel[i===0?1:i-1];
        const t=Math.min(.44,margin/Math.abs(y2-y));
        y+=(y2-y)*t;lo+=(lo2-lo)*t;hi+=(hi2-hi)*t;
        inset=Math.min(margin,.24*(hi-lo));
      }
      return row([y,lo,hi],inset,rise,index,edge);
    });
    const rear=layer(0,null),outer=layer(0,0),lip=layer(.57,.21),front=layer(2.9,.31);
    join(rim(outer),rim(rear),m.dark);
    join(rim(lip),rim(outer),m.seam);
    join(rim(front),rim(lip),m.hull);
    for(let i=1;i<panel.length;i++){
      quad(m.light,front[i-1][0],front[i][0],front[i][1],front[i-1][1]);
      quad(m.dark,rear[i-1][0],rear[i-1][1],rear[i][1],rear[i][0]);
    }
  }
  for(const [material,vertices] of positions){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);
    mesh.name='Stepped pylon root plates';parent.add(mesh);
  }
}


// The oblique underside view shows a web between the inner bevel and
// the flared toe. Keep its section outside the pressure wall. Taper the
// return into the blade before the sensor pallets start.
function innerWeb(parent,m,sign,sample,pocketDetail){
  const rows=[],ribs=[],trim=[];
  for(const [y,w] of rootStations.slice(0,-1)){
    const [near,far,d]=sample(y),chord=far-near;
    const [, , , ,[heel]]=edges(y,w,sample);
    const inside=near+.051*chord;
    const span=w-.82;
    const z0=.686*d;
    const x1=near+(span-.46*d)/Math.sqrt(3)-1.5;
    const x2=Math.max(heel+.51,x1+1.21);
    const rise=1-T.MathUtils.smoothstep(y,110,169);
    const a=T.MathUtils.lerp(near+.096*chord,x1,rise);
    const face=(u,inset=0)=>{
      const z=T.MathUtils.lerp(z0,span,u);
      const x=T.MathUtils.lerp(inside,a,u)+inset;
      return [x,y,z*sign];
    };
    const shoulder=T.MathUtils.lerp(near+.20*chord,x2,rise);
    rows.push([face(0),face(1),[shoulder,y,span*sign],
      [near+.26*chord,y,(d-.32)*sign],[near+.14*chord,y,.91*d*sign]]);
    const ridge=(lo,hi,h)=>[face(lo,.23),face(lo,-h),face(hi,-h),face(hi,.23)];
    ribs.push(ridge(.64,.83,.92));
    trim.push(ridge(.53,.565,.055));
  }
  // The inner web runs from the pressure wall out to the toe, opposite
  // the outer casting's section order. Its exposed face points inboard.
  const web=shell(rows,-sign,m.hull,'Inboard root web');
  parent.add(web);
  if(pocketDetail)return {web,rows};
  parent.add(shell(ribs,sign,m.hull,'Arched root rib'));
  // The reveal is a line on the inset face. Only the raised rib
  // has exposed flanks, so the reveal carries just its front strip.
  const points=[],faces=[];
  for(const row of trim){
    const k=points.length/3;
    points.push(...row[1],...row[2]);
    if(k)faces.push(k-2,k,k+1,k-2,k+1,k-1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(sign>0?faces:faces.reverse());
  geo.computeVertexNormals();
  const detail=new T.Mesh(geo,m.dark);
  detail.name='Root reveal';
  parent.add(detail);
  return {web,rows};
}

export function rootCastings(parent,m,sample,pocketDetail,physicalFit=false,fitPressure=false){
  const pressure=parent.getObjectByName('Tapered curved hull');
  for(const sign of [-1,1]){
    const rows=rootStations.map(([y,width])=>(physicalFit?mappedFoot(y):edges(y,width,sample)).map(([x,z])=>[x,y,z*sign]));
    const foot=shell(rows,sign,m.hull,'Flared pylon foot');
    parent.add(foot);
    const {web,rows:guides}=innerWeb(parent,m,sign,sample,pocketDetail);
    if(pocketDetail)pocketCasting(parent,sign,m,[pressure,foot,web],pocketDetail,physicalFit?guides:null);
    accessPanels(parent,foot,sign,m,sample,physicalFit);
    parent.add(rackGeometry(sample,sign,m,pressure,fitPressure));
  }
}
