import {batch,box,group,slab} from './parts.js';
import {galleryGlazing} from './gallery-glazing.js';
import {galleryRail} from './gallery-railing.js';
import {placard,strut} from './promenade-parts.js';
import {frame,galleryHeight} from './transport.js';
import {bayHalf,bridgeDeck as y,bridgeHead,fanGalleries,innerSill,passageHalf as half,tangent} from './gallery-layout.js';

function sign(g,m,title,d,reverse=false){
  const plate=group('Bridge destination');
  plate.rotation.y=reverse?Math.PI:0;
  plate.position.z=d;
  placard(plate,m,title,2.36,bridgeHead+.195,0,m.teal);
  g.add(plate);
}

// Only the span over the double-height street is open to the sides.
// Both landings are part of the Level 6 plan, with no level transition.
function approach(g,m,wall,bay){
  const a=100.12-frame.radius,b=107.89-frame.radius;
  const width=2*half+.136;
  box(g,m.deck,0,y-.065,innerSill/2-.05,width,.13,-innerSill+.10);
  box(g,m.tile,0,y+.003,innerSill/2,1.58,.006,-innerSill);
  box(g,m.metal,0,y+.006,0,half*2,.012,.152);
  for(const s of [-1,1])box(g,m.brass,s*.829,y+.005,innerSill/2,.054,.009,-innerSill);
  for(const [start,end] of [[innerSill,a],[b,0]]){
    const d=(start+end)/2,span=end-start;
    box(g,m.charcoal,0,6.751,d,width,.16,span);
    for(const s of [-1,1]){
      box(g,m.wall,s*(half+.064),5.077,d,.128,3.20,span+.03);
      box(g,m.bronze,s*(half-.043),3.718,d,.122,.416,span);
      box(g,m.brass,s*(half-.088),3.948,d,.087,.058,span);
      const n=Math.max(1,Math.round(span/2.52));
      for(let k=0;k<n;k++){
        const p=start+(k+.5)*span/n;
        box(g,m.bronze,s*(half-.06),5.094,p,.122,3.17,.213);
        box(g,m.metal,s*(half-.17),6.326,p,.182,.802,.188).rotation.z=s*.737;
        box(g,m.teal,s*(half-.123),5.41,p,.018,.508,.067);
        if(s===1){
          box(g,m.metal,0,6.555,p,width,.217,.403);
          box(g,m.luminous,0,6.441,p,1.16,.038,.186);
        }
      }
    }
  }
  for(const s of [-1,1]){
    wall(s*half,innerSill-.066,s*half,a,.142);
    wall(s*half,b,s*half,0,.142);
    const railing=group('Street overlook');g.add(railing);
    railing.position.y=y-galleryHeight;
    const edge=[[s*half,a],[s*half,b]];
    galleryRail(railing,m,s===1?edge:edge.toReversed(),wall);
    for(const d of [a,b,innerSill,0]){
      box(g,m.bronze,s*half,4.97,d,.179,2.99,.217);
      box(g,m.brass,s*(half-.102),4.94,d,.037,2.86,.165);
    }
  }
  for(const d of [innerSill,a,b,0]){
    box(g,m.charcoal,0,6.425,d,width+.074,.51,.26);
    box(g,m.brass,0,6.172,d,width,.042,.267);
  }
  sign(g,m,bay.name.toUpperCase(),innerSill-.14,true);
  sign(g,m,'LEVEL 6',.143);
}

function bench(g,m,wall,x){
  wall(x-1.027,.51,x+1.027,.51,.355);
  box(g,m.bronze,x,3.706,.51,2.14,.412,.616);
  box(g,m.brass,x,3.908,.51,2.31,.049,.709);
  for(const i of [-1,0,1]){
    box(g,m.rust,x+i*.746,3.971,.51,.72,.124,.657);
    box(g,m.charcoal,x+i*.746,4.19,.189,.72,.562,.104).rotation.x=-.143;
  }
  for(const s of [-1,1])box(g,m.metal,x+s*1.104,3.83,.50,.073,.66,.68);
}

function bayShell(m,bay,wall){
  const g=group('Gallery bay '+(bay.slot+1));
  const w=bayHalf(0),sill=6.29,top=7.16,limit=4.84;
  const floor=[[-w,0],[w,0],[bayHalf(sill),sill],[-bayHalf(sill),sill]];
  slab(g,m.deck,floor,y-.073,.146);
  // Each joint follows a ray from the common station origin. The upper
  // edge of the window wall is narrower than its foot on the sloped hull.
  const cap=4.32;
  slab(g,m.charcoal,[[-w,0],[w,0],[bayHalf(cap),cap],[-bayHalf(cap),cap]],top+.065,.13);
  galleryGlazing(g,m,[0],bayHalf(sill),tangent);
  wall(-bayHalf(limit),limit,bayHalf(limit),limit,.103);
  box(g,m.bronze,0,3.652,5.306,2*bayHalf(5.306),.304,.58);
  box(g,m.brass,0,3.82,5.308,2*bayHalf(5.308),.043,.624);
  for(const d of [1.34,3.30]){
    box(g,m.ink,0,y+.003,d,2*bayHalf(d),.006,.052);
    box(g,m.bronze,0,6.99,d,2*bayHalf(d),.33,.491);
    for(const s of [-1,1]){
      box(g,m.trim,s*2.29,6.821,d,3.56,.021,.268);
      for(let i=0;i<9;i++)box(g,m.metal,s*(.61+i*.42),6.793,d,.051,.045,.33);
    }
  }
  for(const s of [-1,1]){
    const start=bay.entry?half:0,dx=w-start,cx=s*(w+start)/2;
    box(g,m.wall,cx,5.33,-.081,dx+.009,3.68,.162);
    box(g,m.bronze,cx,4.968,.025,dx-.12,2.697,.071);
    box(g,m.charcoal,cx,4.99,.069,dx-.32,2.409,.04);
    box(g,m.rust,cx,4.99,.101,dx-.48,2.213,.044);
    for(const d of [-.49,0,.49])
      box(g,m.metal,cx+d,5.13,.137,.118,1.616,.038).rotation.z=s*.277;
    box(g,m.brass,cx,6.48,.008,dx,.083,.189);
    wall(s*start,0,s*w,0,.167);
    if(!bay.entry)bench(g,m,wall,s*2.48);
  }
  if(bay.entry){
    box(g,m.wall,0,6.91,-.06,2*half,.532,.17);
    approach(g,m,wall,bay);
  }
  for(const side of [-1,1]){
    const p=[side*w,0],q=[side*bayHalf(sill),sill];
    if((side===1&&bay.index===-2)||(side===-1&&bay.index===2)){
      strut(g,m.wall,p,q,5.33,3.68,.188);
      strut(g,m.bronze,p,q,5.04,2.42,.21);
      wall(...p,...q,.168);
    }
    if(side===1||bay.index===2){
      strut(g,m.bronze,p,q,6.97,.395,.42);
      strut(g,m.metal,p,q,6.768,.049,.227);
      box(g,m.bronze,side*bayHalf(4.58),5.335,4.58,.415,3.68,.401);
      box(g,m.cream,side*(bayHalf(4.58)-.218),5.32,4.58,.025,2.52,.231);
      wall(side*bayHalf(4.58),4.58,side*bayHalf(4.58),4.58,.308);
    }
  }
  return g;
}

export function ringGalleries(m,add){
  const root=group('Level 6 ring galleries');
  for(const gallery of fanGalleries){
    const g=group(gallery.name);
    for(const bay of gallery.bays){
      const wall=(u,d,x,z,r)=>add(...bay.point(u,d),...bay.point(x,z),r);
      const part=bayShell(m,bay,wall);
      part.position.set(bay.pose.x,0,bay.pose.z);
      part.rotation.y=bay.pose.angle;
      g.add(part);
    }
    root.add(batch(g));
  }
  return root;
}
