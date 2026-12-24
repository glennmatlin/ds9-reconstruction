import * as T from 'three';
import {finAngles,finPair} from './habitat-fins.js';
import {addHabitatArmor} from './habitat-armor.js';
import { group, rad, put } from './parts.js';
import {addLifeboatWells,cutLifeboatWells,lifeboatBanks} from './lifeboat-wells.js';
import {backingRadius,bandRadius,residentialSkin,skinRadius,skirtEdge,skinEdge} from './residential-skin.js';

// Treat the ambiguous 579.12 m label as the outside of the main belt.
// The vane tips, local collar flanges and inserts can extend beyond it.
export const outer = 579.12/2;
const radius=outer-29;
// Paired dorsal widths, registered to the fixed outer Habitat radius.
const shoulderLip=222.0-radius;
// Clockwise from +X in the dorsal plan. Repeat each of the two fitted
// hatch axes every 120 degrees. Only the last letter is inferred.
export const padAngles = [0,120,240].flatMap(turn=>[327.5-turn,272.5-turn]);

function belt(g,mat,profile,degrees=360,steps=128,close=true) {
  // Follow a closed radial section around +Y. The zero meridian of LatheGeometry is +Z.
  const pts=(close?[...profile,profile[0]]:profile).map(([dr,y])=>new T.Vector2(radius+dr,y));
  const geo=new T.LatheGeometry(pts,steps,(90-degrees/2)*rad,degrees*rad);
  return put(g,geo,mat);
}

// The back of each inset is completely embedded in the plate below it.
// Drop just those triangles, retaining the original rim normals.
function expose(geo,back){
  const ids=geo.index.array,position=geo.attributes.position,kept=[];
  const onBack=i=>Math.abs(position.getY(i)-back)<1e-5;
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    if(!(onBack(a)&&onBack(b)&&onBack(c)))kept.push(a,b,c);
  }
  geo.setIndex(kept);
  return geo;
}

const buttons=[-1,1].map(s=>expose(new T.BoxGeometry(1.2,.28,3.6),-s*.14));

// Keep all five intervals through the legacy launch and lifeboat cuts.
// Three on the neighboring hatch return keep clipped inner chords within
// 0.10 m of the arc. The other panels have 0.50 m of overlap to spare.
function backingSteps(section,dir,compact){
  if(!compact)return 6;
  const near=(angle)=>Math.abs((angle-section*10+540)%360-180);
  if(dir>0){
    const offset=Math.min(...padAngles.map(near));
    if(offset<5)return 5;
    if(offset<10)return 3;
  }else if(lifeboatBanks.some(({theta})=>near(360-theta)<5))return 5;
  return 2;
}

function stripe(g,mat,r0,r1,y,h,degrees,steps=6) {
  const part=belt(g,mat,[[r1,y-h/2],[r1,y+h/2],[r0,y+h/2],[r0,y-h/2]],degrees,steps);
  expose(part.geometry,y-Math.sign(y)*h/2);
}

// Reflect a dorsal profile for the underside while keeping the same winding.
function cap(g,mat,profile,dir,degrees,steps){
  const section=dir===1?profile:profile.map(([r,y])=>[r,-y]).reverse();
  return belt(g,mat,section,degrees,steps,false);
}

export function buildHabitat(mat,panes=[],settings={}) {
  const ring=group('Habitat ring');
  const compact=settings.compactLegacyCaps===true;
  residentialSkin(ring,mat,panes,settings);
  // The inboard shelf starts above the occupied band and turns back into the skin.
  // Keep a continuous backing below the panel seams and the twelve service bands.
  const shoulder=skinEdge-.035,back=skirtEdge-.035;
  for(const dir of [-1,1]){
    cap(ring,mat.dark,[
      [backingRadius(1,dir*back)-radius,back],[dir===1?17:18,20],
      [dir===1?-16:-17,20],[shoulderLip+.22,16.05],[shoulderLip+.86,15.42],
      [shoulderLip+9.98,14.65],[backingRadius(-1,dir*back)-radius,back]
    ],dir,360,144);
  }
  for(let i=0;i<36;i++){
    const s=group('Habitat section '+(i+1),i*10);
    ring.add(s);
    for(const dir of [-1,1]){
      cap(s,mat.hull,[
        [skinRadius(1,shoulder)-radius,shoulder],[22,17],[16,20.7],[-16,20.7],
        [shoulderLip+4.20,17.70],[shoulderLip,16.05],[shoulderLip+.58,15.30],
        [shoulderLip+9.85,14.42],[skinRadius(-1,shoulder)-radius,shoulder]
      ],dir,9.84,4);
      if(!settings.rebuildHabitatCaps){
        stripe(s,mat.dark,-14.8,14.8,dir*20.8,0.4,9.48,backingSteps(i,dir,compact));
        for(let b=-1;b<=1;b++){
          const panel=group('Hull plate',b*3.1);
          s.add(panel);
          stripe(panel,(b+i)%4===0?mat.light:mat.hull,-14.3,14.3,dir*21.23,0.65,2.98,compact?2:3);
          stripe(panel,mat.dark,-10,6,dir*21.65,0.26,0.94,compact?1:2);
          for(let line=0;line<4;line++) put(panel,buttons[dir>0?1:0],mat.bronze,radius-8+line*3.7,dir*21.88,0);
        }
      }
    }
    if(i%3===0){
      const band=group('Housing band',i*10+5);
      ring.add(band);
      for(const dir of [-1,1]){
        cap(band,i%6===0?mat.gold:mat.bronze,[
          [bandRadius(1,shoulder)-radius,shoulder],[16.5,21.95],
          [-16.5,21.95],[shoulderLip+4.20,18.28],[shoulderLip-.09,16.29],
          [shoulderLip+.38,15.40],[shoulderLip+9.83,14.36],[bandRadius(-1,shoulder)-radius,shoulder]
        ],dir,1.6,3);
      }
    }
  }
  for(const angle of finAngles)ring.add(finPair(mat,angle));
  if(settings.rebuildHabitatCaps)addHabitatArmor(ring,mat);
  cutLifeboatWells(ring);
  // Fit the closure returns in the compact exterior, keeping the old
  // full-detail film intake on its sealed geometry.
  addLifeboatWells(ring,mat,{seated:compact});
  return ring;
}
