import {BufferGeometry,Float32BufferAttribute} from 'three';
import {group,box,put,batch} from './parts.js';
import {deck,home,paneCenters,ringLevel,relative,locate} from './ring-layout.js';
import {family} from './family-plan.js';
import {familyLiners} from './family-bays.js';
import {depth,locateHousing} from './housing-plan.js';

const standard={z:depth-.16,w:1.08,h:.94,y:1.64,cut:.178};
const small={...standard,centers:[-1.4,1.4]};
const large={...standard,centers:[-4.2,-1.4,1.4,4.2]};
const crew={z:12.665,w:1.307,h:1.021,y:1.64,cut:.385,centers:paneCenters};
const suite={z:-.008,w:1.307,h:1.061,y:1.648,cut:.405,centers:[0]};
const controls=(layout,x,side=Math.sign(x||1))=>[x-side*(layout.w+.171),1.394,layout.z-.091];
// A family bay has its own local axis. The plate, front lip, moving filter
// and ray hit rectangle all use that axis, even at the two end walls.
const suiteWindows=familyLiners.map((liner,i)=>{
  const [x,z]=locate(family,liner.x,liner.z);
  return {id:'Family quarters',pose:{x,z,angle:family.angle+liner.angle},layout:suite,
    y:deck,liner,controlSide:Math.sign(liner.x||1),paneNumber:i+1};
});
const crewRoom={id:'Crew quarters',pose:home,layout:crew,y:deck};
export const privacyPoint=[6.41,12.25];
const [controlX,controlY,controlZ]=controls(suite,0);
const [targetX,targetZ]=locate(familyLiners.at(-1),controlX,controlZ-.032);
export const privacyTarget=[targetX,controlY,targetZ];

function bezel(g,m,l,x,side){
  // Eight-sided inner liner. The original pressure window and outer
  // aperture stay in place behind the faceted interior trim.
  const profile=(offset,cut,z)=>{
    const u=l.w+offset,v=l.h+offset;
    return [[-u+cut,-v],[u-cut,-v],[u,-v+cut],[u,v-cut],
      [u-cut,v],[-u+cut,v],[-u,v-cut],[-u,-v+cut]].map(([a,b])=>[x+a,l.y+b,l.z+z]);
  };
  const band=(inner,outer,mat)=>{
    const coords=[];
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      coords.push(...inner[i],...inner[j],...outer[j],...inner[i],...outer[j],...outer[i]);
    }
    const geom=new BufferGeometry();
    geom.setAttribute('position',new Float32BufferAttribute(coords,3));
    geom.computeVertexNormals();
    put(g,geom,mat);
  };
  const rear=profile(.009,.014,.017),lip=profile(0,l.cut,-.036);
  const fillet=profile(.032,l.cut+.015,-.058),edge=profile(.074,l.cut+.026,-.042);
  band(rear,lip,m.metal);
  band(lip,fillet,m.brass);
  band(fillet,edge,m.bronze);
  band(edge,profile(.084,l.cut+.026,.006),m.charcoal);
  const [u,y,z]=controls(l,x,side);
  box(g,m.charcoal,u,y,z+.038,.157,.392,.084);
  box(g,m.bronze,u,y,z-.004,.133,.323,.018);
  box(g,m.teal,u,y+.073,z-.020,.079,.101,.024);
  box(g,m.metal,u,y-.069,z-.020,.079,.072,.024);
}

export function apartmentLiners(g,m,largeRoom){
  const l=largeRoom?large:small;
  for(const x of l.centers)bezel(g,m,l,x);
}

function fixedLiners(root,m,wall,room){
  const {pose,layout:l}=room;
  const g=group(room.id+' · viewport liners');
  for(const x of l.centers)bezel(g,m,l,x);
  const kit=batch(g);
  kit.position.set(pose.x,0,pose.z);kit.rotation.y=pose.angle;
  root.add(kit);
  const half=l.centers.at(-1)+l.w+.25;
  wall(...locate(pose,-half,l.z-.061),...locate(pose,half,l.z-.061),.077);
}

export function residentialWindows(root,m,wall){
  fixedLiners(root,m,wall,crewRoom);
  const trim=group('Family quarters · viewport liners');
  for(const {liner,controlSide} of suiteWindows){
    const face=group('Angled viewport');
    face.position.set(liner.x,0,liner.z);
    face.rotation.y=liner.angle;
    trim.add(face);
    bezel(face,m,suite,0,controlSide);
    const a=locate(liner,-1.53,-.069),b=locate(liner,1.53,-.069);
    wall(...locate(family,...a),...locate(family,...b),.077);
  }
  const assembly=batch(trim);
  assembly.position.set(family.x,0,family.z);
  assembly.rotation.y=family.angle;
  root.add(assembly);
  const panels=new Map();
  const templates=new Map();
  function plate(l){
    if(!templates.has(l)){
      const g=group('Polarized viewport');
      box(g,m.metal,0,0,0,2*l.w,2*l.h,.009);
      for(let i=-15;i<=15;i++)box(g,m.wall,0,i*l.h/16,-.007,2*l.w,l.h/25,.005);
      templates.set(l,batch(g));
    }
    return templates.get(l).clone();
  }
  function windowAt(room,layout,index){
    const x=layout.centers[index];
    const key=room.id+' · pane '+(room.paneNumber??index+1);
    const active=()=>panels.get(key)?.visible??false;
    const toggle=()=>{
      if(!panels.has(key)){
        const [wx,wz]=locate(room.pose,x,layout.z-.006);
        const filter=plate(layout);
        filter.name=key+' privacy filter';filter.visible=false;
        filter.rotation.y=room.pose.angle;
        filter.position.set(wx,room.y-deck+layout.y+(root.userData.elevation?.habitat??0),wz);
        panels.set(key,filter);root.add(filter);
      }
      panels.get(key).visible=!active();
    };
    const hit=point=>{
      const [cx,cy,cz]=controls(layout,x,room.controlSide);
      const [a,b]=relative(room.pose,[point.x,point.z]);
      return Math.abs(a-cx)<.147&&Math.abs(b-cz)<.058&&Math.abs(point.y-room.y-cy-(root.userData.elevation?.habitat??0))<.22;
    };
    return {key,active,toggle,hit,label:active()?'Clear window':'Shade window'};
  }
  // The covered fifth bay is a fitted interpretation of the family plan.
  windowAt(suiteWindows[4],suite,0).toggle();
  return (level,p)=>{
    if(level===ringLevel){
      const fixed=nearest(crewRoom,crew,p);
      if(fixed)return fixed;
      const [u,d]=relative(family,p);
      if(d>10&&d<14&&Math.abs(u)<8.3){
        let best=Infinity,face;
        for(const window of suiteWindows){
          const [x,z]=relative(window.liner,[u,d]),r=Math.abs(x);
          if(z<suite.z-2.50||z>suite.z||r>suite.w+.26||r>=best)continue;
          best=r;face=window;
        }
        if(face)return windowAt(face,suite,0);
      }
    }
    const plot=locateHousing(level,p);
    if(plot?.large!==undefined)return nearest(plot,plot.large?large:small,p);
  };
  function nearest(room,l,point){
    const [x,z]=relative(room.pose,point);
    if(z<l.z-2.50||z>l.z)return;
    let best=Infinity,at=-1;
    for(const [i,u] of l.centers.entries()){
      const d=Math.abs(x-u);
      if(d<best&&d<l.w+.26){best=d;at=i;}
    }
    if(at>=0)return windowAt(room,l,at);
  }
}
