import {BufferGeometry,CylinderGeometry,DoubleSide,Float32BufferAttribute,MeshStandardMaterial,MathUtils} from 'three';
import {batch,box,group,put} from './parts.js';
import {face} from './promenade-parts.js';

// Printed pp. 56 and 140 show a moveable passage with inset circular
// pressure frames. Sleeve travel and the threshold fit are reconstructed.
export const boardingDimensions={sill:2.635,lip:10.95,stow:11.008,length:1.515,count:6};
const {sill,lip,stow,length,count}=boardingDimensions;
const stride=(11.266-sill-length)/(count-1);
const side=.706,wallThickness=.013,sideStep=.022;
const olive=new MeshStandardMaterial({name:'Olive pressure casing',color:0x625f4d,roughness:.64,side:DoubleSide});
const lining=new MeshStandardMaterial({name:'Olive inner lining',color:0x565840,roughness:.70,side:DoubleSide});
const cylinder=new CylinderGeometry(1,1,1,18).rotateX(Math.PI/2);

function points(w,ceiling){
  return [[-w+.061,.009],[-w,.229],[-w,2.062],[-w+.039,ceiling-.128],[-w+.195,ceiling],
    [w-.195,ceiling],[w-.039,ceiling-.128],[w,2.062],[w,.229],[w-.061,.009]];
}

function tube(g,m,profile,z,end){
  const geometry=new BufferGeometry();
  const position=[...profile.flatMap(([x,y])=>[x,y,z]),...profile.flatMap(([x,y])=>[x,y,end])];
  const ids=[],n=profile.length;
  for(let i=1;i<n;i++)ids.push(i-1,n+i-1,i,i,n+i-1,n+i);
  geometry.setAttribute('position',new Float32BufferAttribute(position,3));
  geometry.setIndex(ids);geometry.computeVertexNormals();
  put(g,geometry,m);
}

function band(g,m,outer,inner,z,depth){
  face(g,m,[...outer,...inner.toReversed()],z,depth);
}

function sleeve(m,index){
  const g=group('Nested pressure sleeve '+(index+1));
  const w=side+index*sideStep,h=2.302+index*.055;
  const inner=points(w,h),outside=points(w+wallThickness,h+.019);
  tube(g,olive,outside,0,length);
  tube(g,lining,inner.toReversed(),0,length);
  band(g,m.bronze,outside,inner,0,.036);
  const guide=points(w+.020,h+.026);
  band(g,m.charcoal,guide,inner,length-.068,.064);
  // Keep the rear guide inside the next sleeve. Details on the passage
  // faces remain inside its own outer skin as the sleeves nest.
  box(g,m.luminous,0,h-.012,length*.51,.123,.019,1.20);
  for(const s of [-1,1]){
    box(g,m.charcoal,s*(w-.006),.305,length/2,.012,.140,length-.108);
    box(g,m.brass,s*(w-.010),.396,length/2,.013,.035,length-.151);
    box(g,m.amber,s*(w-.012),1.22,.16,.016,.078,.11);
  }
  return batch(g);
}

function arc(w,shoulder,ceiling){
  const rise=ceiling-shoulder;
  const half=[[0,ceiling],[w*.41,shoulder+.913*rise],[w*.72,shoulder+.693*rise],
    [w*.916,shoulder+.397*rise],[w,shoulder],[w,.011]];
  return [...half.slice(1).toReversed().map(([x,y])=>[-x,y]),...half];
}

function mooring(m){
  const g=group('Bay pressure collar and spool housing');
  const inner=points(.857,2.629),outer=points(.963,2.744);
  const rear=12.49;
  tube(g,olive,outer,11.211,rear);
  tube(g,lining,inner.toReversed(),11.211,rear);
  band(g,m.charcoal,outer,inner,11.211,.051);
  const a=arc(1.20,1.90,3.135),b=points(.88,2.656);
  band(g,m.charcoal,a,b,rear-.057,.104);
  band(g,m.bronze,arc(1.17,1.92,3.108),b,rear+.046,.027);
  band(g,m.amber,points(.897,2.676),b,rear+.072,.014);
  box(g,m.charcoal,0,2.789,rear-.105,.55,.125,.102);
  box(g,m.luminous,0,2.756,rear-.098,.36,.045,.058);
  for(const s of [-1,1]){
    const x=s*.998,y=1.488;
    const grille=group('Circular equalization grille');
    g.add(grille);
    for(const [material,r,z,d] of [[m.charcoal,.190,rear+.070,.024],[m.rust,.160,rear+.085,.019],[m.bronze,.136,rear+.095,.011]]){
      put(grille,cylinder,material,x,y,z).scale.set(r,r,d);
    }
    for(let i=-2;i<=2;i++)box(grille,m.charcoal,x,y+i*.044,rear+.103,.250-Math.abs(i)*.024,.016,.014);
    box(g,m.metal,s*1.019,.283,11.854,.126,.566,1.204);
    box(g,m.bronze,s*1.019,.59,11.854,.145,.062,1.178);
  }
  return batch(g);
}

export function boardingTunnel(container,m,wall,hatch){
  const g=group('Retractable pressure boarding tunnel');
  g.position.x=hatch;
  container.add(g);
  g.add(mooring(m));
  for(const sign of [-1,1]){
    wall(hatch+.756*sign,2.49,hatch+.756*sign,10.984,.112);
    // The collar flares at its mouth. Keep the walkable edge inside the
    // lining at foot height, with the grille face guarding the return.
    wall(hatch+.856*sign,10.984,hatch+.856*sign,12.549,.047);
    wall(hatch+.856*sign,12.549,hatch+1.138*sign,12.549,.068);
    wall(hatch+1.138*sign,11.011,hatch+1.138*sign,12.549,.068);
  }
  const units=Array.from({length:count},(_,i)=>sleeve(m,i));
  g.add(...units);
  const belt=group('Spooling tread');
  box(belt,m.deck,0,-.021,0,1.399,.042,1);
  for(const sign of [-1,1]){
    box(belt,m.metal,sign*.682,-.013,0,.049,.026,1);
    box(belt,m.cream,sign*.579,.002,0,.026,.004,1);
  }
  g.add(belt);

  function move(f){
    for(const [i,unit] of units.entries()){
      unit.position.z=MathUtils.lerp(sill+i*stride,stow+i*.012,f);
    }
    // A continuous deck pays out beneath the telescoping pressure shells.
    // It ends flush with the hangar deck and clears the lifting pad in stow.
    const front=units[0].position.z-.003,span=lip-front;
    belt.visible=span>.001;
    if(belt.visible){
      belt.position.z=(lip+front)/2;
      belt.scale.z=span;
    }
  }
  move(0);
  return move;
}
