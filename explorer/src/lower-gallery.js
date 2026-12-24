import {airRoute,airStore} from './air-store.js';
import {barrel} from './annuli.js';
import {jambCuts} from './court-doors.js';
import {place} from './express.js';
import {letters} from './fronts.js';
import {batch,box,group,rad} from './parts.js';
import {processorRoute,processorSupport} from './processor-support.js';
import {arc,atRing,half,locate,relative} from './ring-layout.js';
import {supplyRoom,supplyRoute} from './supply-rooms.js';

const radius=34.50,inner=radius-half,outer=radius+half;
const mouth=12,doorHalf=1.80,front=37.45,roomHalf=7.60,roomDepth=17.60;
const segments=96,step=360/segments;
const axes=[0,180];
const bank=(i,d)=>arc(i*step,radius+d);

// Both radial mouths end against the first polygonal chord on each side
// of the X axis. The same jamb planes pass through the ring's cutouts.
const innerEnd=inner-doorHalf*Math.tan(step*rad/2);
const roomNames={pump:'Fluid mixing',diagnostics:'Plant diagnostics',sorting:'Materials dispatch'};
const workshopKinds=['pump','diagnostics','pump','sorting'];
function makePlan(n){
  const air=n===23;
  const name=air?'Lower air reserve gallery':'Lower plant service gallery';
  const counts={pump:0,diagnostics:0,sorting:0};
  const rooms=Array.from({length:12},(_,i)=>{
    const theta=15+30*i,kind=air?'air':workshopKinds[i%workshopKinds.length];
    const id=air?'Air reserve '+(7+i):roomNames[kind]+' '+(++counts[kind]);
    const route=air?airRoute():kind==='diagnostics'?processorRoute(kind):supplyRoute(kind);
    return {id,theta,pose:atRing(theta,front),kind,...route};
  });
  return {n,name,radius,rooms};
}
const plans={23:makePlan(23),26:makePlan(26)};
export const galleryPlan=n=>plans[n];

export function galleryName(n,[x,z]){
  const plan=galleryPlan(n);
  if(!plan||(Math.abs(x)<=mouth&&Math.abs(z)<=doorHalf))return null;
  for(const {id,pose} of plan.rooms){
    const [u,d]=relative(pose,[x,z]);
    if(Math.abs(u)<=roomHalf&&d>=-.045&&d<=roomDepth)return id;
  }
  const r=Math.hypot(x,z);
  if(r>=inner-.075&&r<=outer+.08||Math.abs(z)<=doorHalf&&Math.abs(x)<=innerEnd+.05)return plan.name;
  for(const {pose} of plan.rooms){
    const [u,d]=relative(pose,[x,z]);
    if(Math.abs(u)<doorHalf&&d<0&&d>=outer-front-.07)return plan.name;
  }
  return null;
}

function threshold(root,m,wall,pose,start,end){
  const g=place(group('Gallery passage'),pose),mid=(start+end)*.5,length=end-start;
  root.add(g);
  // Set the top 2 mm below the adjoining slabs where their edges overlap.
  box(g,m.deck,0,-.077,mid,2*doorHalf+.04,.15,length);
  box(g,m.charcoal,0,3.37,mid,2*doorHalf+.14,.14,length);
  for(const side of [-1,1]){
    const x=side*doorHalf;
    box(g,m.wall,x,1.65,mid,.14,3.30,length);
    box(g,m.bronze,x-side*.061,.28,mid,.092,.16,length);
    box(g,m.metal,x-side*.071,2.71,mid,.075,.13,length);
    const a=locate(pose,x,start),b=locate(pose,x,end);
    wall(...a,...b,.118);
  }
  return g;
}

function radialPassage(root,m,wall,theta,name){
  const depth=innerEnd-mouth;
  const g=threshold(root,m,wall,atRing(theta,mouth),-.006,depth+.023);
  g.name=(theta===0?'East':'West')+' plant passage';
  for(const d of [3,8,13,18]){
    box(g,m.charcoal,0,3.237,d,3.50,.125,.23);
    box(g,m.luminous,0,3.165,d,1.83,.036,.15);
    for(const side of [-1,1])box(g,m.bronze,side*1.745,1.65,d,.101,3.29,.19);
  }
  const marker=group('Plant passage signs');
  marker.position.z=depth-2.26;g.add(marker);
  box(marker,m.charcoal,0,2.97,0,3.46,.29,.15);
  letters(marker,name.toUpperCase(),m.trim,3.16,2.952,.13,.089);
  const back=group('Spine direction');
  back.rotation.y=Math.PI;marker.add(back);
  letters(back,'CENTRAL SPINE',m.trim,2.74,2.952,.13,.089);
}

function serviceDoor(root,m,wall,{pose,id}){
  const g=threshold(root,m,wall,pose,outer-front-.09,.025);
  g.name=id+' threshold';
  const sign=group('Room address');
  sign.rotation.y=Math.PI;g.add(sign);
  sign.position.z=outer-front-.047;
  box(sign,m.charcoal,0,2.96,.035,3.49,.31,.14);
  letters(sign,id.toUpperCase(),m.trim,3.04,2.947,.149,.11);
}

export function buildGallery(root,m,wall,n){
  const plan=galleryPlan(n);
  if(!plan)throw new RangeError('Unknown lower gallery level '+n);
  const g=group(plan.name),corridor=group('Level '+n+' / plant ring'),entries=group('Gallery passages');
  root.add(g);g.add(corridor);
  const cuts=jambCuts([
    ...axes.map(theta=>({theta,side:-1,half:doorHalf})),
    ...plan.rooms.map(({theta})=>({theta,side:1,half:doorHalf})),
  ],radius);
  barrel(corridor,m,wall,{r:radius,count:segments,bank,cuts});
  for(const theta of axes)radialPassage(entries,m,wall,theta,plan.name);

  const templates=new Map();
  for(const site of plan.rooms){
    const {kind,id,pose}=site;
    if(!templates.has(kind)){
      const kit=kind==='air'?airStore(m):kind==='diagnostics'?processorSupport(m,kind):supplyRoom(m,kind);
      templates.set(kind,{mesh:kind==='air'?batch(kit.mesh):kit.mesh,walls:kit.walls});
    }
    const {mesh,walls}=templates.get(kind);
    const room=place(mesh.clone(),pose);
    room.name=id;g.add(room);
    for(const [x,z,u,d,r] of walls)wall(...locate(pose,x,z),...locate(pose,u,d),r);
    serviceDoor(entries,m,wall,site);
  }
  g.add(batch(entries));
  return g;
}
