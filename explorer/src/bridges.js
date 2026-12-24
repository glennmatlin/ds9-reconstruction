import {BoxGeometry} from 'three';
import { group, box, slab } from './parts.js';
import { rootFairings } from './root-fairings.js';
import { buildShortLink } from './short-crossovers.js';
import {buildSaddle} from './crossover-saddle.js';
import { crossoverKeel } from './crossover-keel.js';
import {roofCenterPiece,roofTrackPiece} from './crossover-roof.js';
import {addCrossoverBelt} from './crossover-belt.js';

// Bridge half-widths at the transverse sections.
// The join under the Habitat belt, raised courses and the last 46 m under
// the docking ring are inferred. Leave the 1.6 m perimeter bevel outside.
const bridge = [
  [83,27],[151,29],[232,40],[279,44],[324,46.8],[348,48.4],[372,52.1],
  [411,57.2],[429,59.4],[455,62.4],[485,67.8],[516,75.5],[546,89.1],
  [568,103],[585,118.4],[600,136.6],[613,157.1],[620,169],[627,176],[643,179]
];

function outline(table, inset=0) {
  return [...table.map(([x,w])=>[x,w-inset]),
    ...table.slice().reverse().map(([x,w])=>[x,-w+inset])];
}

const capEnd=493;
function section(table,x){
  const k=table.findIndex(p=>p[0]>=x);
  const [a,w]=table[k-1],[b,v]=table[k];
  return w+(v-w)*(x-a)/(b-a);
}
function cutoff(table){
  return [...table.filter(([x])=>x<capEnd),[capEnd,section(table,capEnd)]];
}
function trimFlange(polygon){
  const clipped=[];
  for(const [i,[x,z]] of polygon.entries()){
    const [u,v]=polygon[(i+polygon.length-1)%polygon.length];
    if((x<capEnd)!==(u<capEnd))clipped.push([capEnd,v+(z-v)*(capEnd-u)/(x-u)]);
    if(x<capEnd)clipped.push([x,z]);
  }
  return clipped;
}

// Only the browser preview omits backs fully enclosed by the belt or the equipment tray.
function insetBox(axis,back){
  const geometry=new BoxGeometry();
  const normals=geometry.attributes.normal;
  geometry.setIndex(Array.from(geometry.index.array).filter(i=>normals.getComponent(i,axis)!==back));
  geometry.clearGroups();
  return geometry;
}

const lampHousings=[insetBox(2,1),insetBox(2,-1)];
const seatedEquipment=insetBox(1,-1);

function crossover(g,m,omitSeatedFaces,exteriorShoulder,exteriorRoof,exteriorBelt,exteriorApproachMounts) {
  // The thin dark insert is exposed at the angled perimeter.
  slab(g,m.dark,outline(bridge),0,19,1.6);
  const caps=cutoff(bridge);
  for(const sign of [-1,1]){
    slab(g,m.hull,outline(caps,1.4),sign*11.2,6.4,1.3);
    slab(g,m.bronze,outline(caps,5),sign*15.9,0.6);
    slab(g,m.hull,outline(caps,6),sign*16.2,1);
    slab(g,m.dark,outline([[110,7],[230,34],[256,34]]),sign*16.9,0.85);
    slab(g,m.light,outline([[124,7],[224,30],[239,29]]),sign*17.5,0.65);
    for(let k=-1;k<=1;k++){
      box(g,m.bronze,188,sign*18,k*5,78,0.6,1);
    }
    // Flared panels, twin side channels and a maintenance strip.
    const housing = [[282,29],[318,31],[415,39],[466,42],[513,52],[564,70],[596,84]];
    if(sign>0){
      slab(g,m.dark,outline(cutoff(housing)),16.8,1.1);
      slab(g,m.light,outline(cutoff(housing),2),17.9,1.3,0.44);
    }
    for(const side of [-1,1]){
      const flange=[[420,46],[485,56],[540,78],[579,106],[606,137],[617,154],[628,156],[620,106],[603,88],[541,63],[487,48],[441,44]];
      slab(g,m.bronze,trimFlange(flange).map(([x,z])=>[x,z*side]),sign*17.45,1.8,0.3);
      slab(g,m.hull,trimFlange([[472,50],[526,67],[580,100],[610,135],[593,91],[545,70]])
        .map(([x,z])=>[x,z*side]),sign*18.65,1.5,0.48);
      if(sign>0){
        slab(g,m.seam,trimFlange([[311,10],[357,13],[460,16],[512,24],[536,37],[510,31],[423,24],[327,22]])
          .map(([x,z])=>[x,z*side]),19,0.8);
        for(let i=0;i<23;i++){
          const x=330+7*i;
          if(exteriorRoof){
            roofTrackPiece(g,i%5===0?m.light:m.dark,side,i,omitSeatedFaces);
            continue;
          }
          const cover=box(g,i%5===0?m.light:m.dark,x,19.66,side*(17+(x-330)*0.048),4.6,0.56,6);
          // The six boxes from x=407 to x=442 overhang the tray edge.
          if(omitSeatedFaces&&(i<11||i>16))cover.geometry=seatedEquipment;
        }
      }
      if(exteriorBelt)addCrossoverBelt(g,m,sign,side);
      else for(let i=0;i<25;i++) {
        const x=300+i*8;
        const w=section(bridge,x);
        const lamp=box(g,i%4?m.lamp:m.glazing,x,sign*4,side*(w+1.3),3.4,1.5,1);
        if(omitSeatedFaces)lamp.geometry=lampHousings[side>0?1:0];
      }
    }
    if(sign>0){
      box(g,m.bronze,394,19.3,0,200,1,10);
      for(let i=0;i<6;i++){
        if(exteriorRoof&&i>0)roofCenterPiece(g,i===1?m.gold:m.hull,i,omitSeatedFaces);
        else box(g,i===1?m.gold:m.hull,310+32*i,20.1,0,31,1.2,8);
      }
      for(let i=0;i<5;i++)for(const side of [-1,1]){
        box(g,m.dark,319+41*i,19.1,side*18,0.68,0.55,24);
      }
    }
  }
  buildSaddle(g,m);
  crossoverKeel(g,m,x=>section(bridge,x));
  rootFairings(g,m,bridge,{exteriorSeams:omitSeatedFaces,exteriorShoulder,exteriorApproachMounts});
}

function narrowLink(g,m,paint){
  buildShortLink(g,m,{paint});
}

export function buildBridges(mat,{omitSeatedFaces=false,exteriorShoulder=false,exteriorRoof=false,exteriorBelt=false,paintShortLinks=false,exteriorApproachMounts=false}={}){
  const root=group('Crossovers');
  for(let i=0;i<3;i++) {
    const long=group('Crossover '+(i+1),i*120);
    const short=group('Core link '+(i+1),60+i*120);
    crossover(long,mat,omitSeatedFaces,exteriorShoulder,exteriorRoof,exteriorBelt,exteriorApproachMounts);
    narrowLink(short,mat,paintShortLinks);
    root.add(long,short);
  }
  return root;
}
