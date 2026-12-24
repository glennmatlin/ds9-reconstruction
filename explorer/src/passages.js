import * as T from 'three';
import {transit as h} from './transit-plan.js';
import {ringLockLayout} from './ring-gates.js';
import {lowerProfile,dishProfile} from './reactor-shell.js';
import {serviceLines} from './service-plan.js';
import {supplyFloors} from './supply-lifts.js';
import {goodsHullCuts} from './goods-hoists.js';
import {openAnnuli} from './annular-cuts.js';
import {frame} from './transport.js';
import {familyPanes} from './family-plan.js';
import {cargoLink} from './cargo-link-plan.js';
import {returnVolumes} from './port-four-plan.js';
import {secondaryPorts} from './port-layout.js';
import {landings} from './hangar-layout.js';
import {lines} from './pylon-layout.js';
import {compact, cutTextureAttributes, group, box, batch} from './parts.js';
import {polygonArea,triangleDifference} from './triangle-cut.js';
import {deck,stations,rail,home,paneCenters,berthX,doorX,spokes} from './ring-layout.js';

// These volumes only remove skins at internal joins. Keep the load-bearing
// exterior, docking collar and the annulus surrounding each pane intact.
function envelope([l,r,b,t,f,k],basis){
  const toLocal=new T.Matrix4();
  if(basis){
    toLocal.makeRotationY(basis.angle);
    toLocal.setPosition(basis.x,deck+basis.y,basis.z);
    toLocal.invert();
  }
  const bounds=new T.Box3(new T.Vector3(l,b,f),new T.Vector3(r,t,k));
  const region=bounds.clone().applyMatrix4(toLocal.clone().invert());
  return {toLocal,bounds,region};
}
const {x,z}=stations[0].center;
const carBottom=rail+deck-0.26;
// The lock and the side gallery share the first opening. The second
// door retracts away from the gallery and needs its own narrow pocket.
// Keep the bearing relief local to the mouth. The buried mounting
// shoulder and the overlying pylon have separate cuts up to the seat.
const secondGate=h.bridge+ringLockLayout.mounts[1].x;
const gateHalf=ringLockLayout.linerHalfCut+.015;
const barrel=(a,b,r)=>[a,b,h.axis-r,h.axis+r,-r,r];
export const transferCuts={
  hall:[h.hall.left-.05,h.hall.right+.22,h.low-.22,h.high+.24,h.hall.near-.14,h.hall.far+.28],
  mouth:barrel(h.mouth-.48,h.mouth+.01,8.01),
  bore:barrel(h.mouth,h.shoulder,h.outer+.01),
  lock:[77.42,doorX+.45,-.19,3.52,-2.62,2.62],
  pocket:[secondGate-gateHalf,secondGate+gateHalf,-.2,3.52,-3.65,-2.4],
};
const volumes=[
  ...spokes.filter(s=>s.primary).flatMap(s=>Object.values(transferCuts).map(b=>envelope(b,s))),
  ...lines.flatMap(({axis,r,t})=>[
    envelope([r-2,r+2,carBottom,frame.deck+3.04,t-2,t+2],axis),
    envelope([r-2,654.07,carBottom,rail+deck+3.08,t-2,t+2],axis),
    envelope([647.68,654.07,carBottom-.6,5.18,t-2.2,t+2.2],axis)
  ]),
  ...landings.map(({pose})=>envelope([-15.061,15.061,16.87,26.3,-10.961,10.961],pose)),
  ...spokes.filter(s=>!s.primary).map(s=>envelope([77.42,274.55,-.19,3.52,-2.62,2.62],s)),
  ...spokes.filter(s=>s.primary).map(s=>envelope([berthX-11.3,berthX+11.3,-.21,3.55,-14.75,-2.1],s)),
  ...cargoLink.envelopes.map(bounds=>envelope(bounds,cargoLink.port)),
  ...returnVolumes.map(({pose,limits})=>envelope(limits,pose)),
  ...secondaryPorts.map(s=>envelope([640.35,s.end+.3,-.19,3.52,-2.62,2.62],s)),
  ...familyPanes.map(pane=>envelope([-1.315,1.315,.558,2.722,-2.34,.23],pane)),
  envelope([x-1.7,x+1.7,carBottom,deck+stations[0].center.y+3.1,z-1.7,z+1.7]),
  envelope([x-2.18,106.2,carBottom,rail+deck+3.1,1.55,z+2.18]),
  envelope([102.4,berthX+1.6,carBottom,rail+deck+3.1,2.12,5.54]),
  ...stations.slice(1).map(({x})=>envelope([x-1.62,x+1.62,carBottom,deck+3.08,2.05,5.55])),
  ...paneCenters.map(x=>envelope([x-1.315,x+1.315,0.558,2.722,12.14,14.51],home)),
  ...paneCenters.map(x=>envelope([x-0.91,x+0.91,0.86,2.42,12.25,15.27],home))
];

// Clip against the six planes and triangulate the remaining surface in the
// component's coordinate system. Preserve original winding and normals.
export function carve(geometry,transform,bounds){
  const {position,normal}=geometry.attributes;
  const points=position.clone().applyMatrix4(transform);
  const ids=geometry.index.array;
  const kept=[],vertices=[],normals=[];
  const extra=cutTextureAttributes(geometry);
  const interpolated=Object.fromEntries(extra.map(key=>[key,[]]));
  const lo=bounds.min.toArray(),hi=bounds.max.toArray(),p=points.array;
  function outside(a,b,c){
    for(let i=0;i<3;i++){
      const x=p[3*a+i],y=p[3*b+i],z=p[3*c+i];
      if(Math.max(x,y,z)<lo[i]||Math.min(x,y,z)>hi[i])return true;
    }
    return false;
  }
  function get(i,u,v){
    return [p[i*3],p[i*3+1],p[i*3+2],position.getX(i),position.getY(i),position.getZ(i),
      normal.getX(i),normal.getY(i),normal.getZ(i),u,v];
  }
  function emit(polygon,faces,corners){
    const first=position.count+vertices.length/3;
    for(const v of polygon){
      vertices.push(v[3],v[4],v[5]);
      const length=Math.hypot(v[6],v[7],v[8])||1;
      normals.push(v[6]/length,v[7]/length,v[8]/length);
      // The planar clipping vertices carry the two source barycentric weights.
      const weights=[1-v[9]-v[10],v[9],v[10]];
      for(const key of extra){
        const {array,itemSize}=geometry.attributes[key];
        for(let k=0;k<itemSize;k++){
          interpolated[key].push(corners.reduce((sum,id,i)=>sum+weights[i]*array[id*itemSize+k],0));
        }
      }
    }
    if(faces){
      for(const j of faces)kept.push(first+j);
    }else{
      for(let j=2;j<polygon.length;j++)kept.push(first,first+j-1,first+j);
    }
  }
  let touched=false;
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    if(outside(a,b,c)){kept.push(a,b,c);continue;}
    const source=[get(a,0,0),get(b,1,0),get(c,0,1)];
    const pieces=[];
    let poly=source;
    for(let j=0;j<6&&poly.length>2;j++){
      const axis=j>>1,upper=j%2===1;
      const distance=v=>upper?v[axis]-hi[axis]:lo[axis]-v[axis];
      const inside=[],out=[];
      let last=poly.at(-1),d=distance(last);
      for(const v of poly){
        const e=distance(v);
        if((d>0)!==(e>0)){
          const t=d/(d-e);
          const cross=last.map((val,k)=>val+(v[k]-val)*t);
          inside.push(cross);out.push(cross);
        }
        (e>0?out:inside).push(v);last=v;d=e;
      }
      if(out.length>2)pieces.push(out);
      poly=inside;
    }
    const removed=polygonArea(poly);
    if(removed<=1e-14){kept.push(a,b,c);continue;}
    touched=true;
    const cut=triangleDifference(source,poly,removed);
    const fallbackCount=pieces.reduce((sum,piece)=>sum+piece.length-2,0);
    if(cut && cut.faces.length<3*fallbackCount)emit(cut.vertices,cut.faces,[a,b,c]);
    else for(const piece of pieces)emit(piece,null,[a,b,c]);
  }
  if(!touched)return;
  for(const [key,more] of [['position',vertices],['normal',normals],...Object.entries(interpolated)]){
    const {array:base,itemSize}=geometry.attributes[key];
    const array=new Float32Array(base.length+more.length);
    array.set(base);array.set(more,base.length);
    geometry.setAttribute(key,new T.BufferAttribute(array,itemSize));
  }
  geometry.setIndex(kept);
  compact(geometry,extra);
  geometry.computeBoundingBox();
}

// These two cuts only affect the ring caps buried inside a blade root.
// The descending cabin is lower than the mirrored ascending cabin.
const rootClearance=lines.flatMap(({axis})=>[
  envelope([645.12,650.71,19.00,26.4,7.54,11.53],axis),
  envelope([643.11,650.41,-26.27,-17.43,7.36,11.5],axis)
]);
// Cut only the two internal horizontal closure disks at the bottom of
// the core neck. The vertical lines stay within the sealed central trunk.
const risers=serviceLines.map(({stops})=>{
  const {x,z}=stops[1].center;
  const bottom=lowerProfile[0][1],roof=dishProfile.at(-1)[1];
  return envelope([x-1.64,x+1.64,bottom-.36,roof+.35,z-1.64,z+1.64]);
});
// Make the final cut on the buried shoulder alone. The swing panel and
// the closed outer seal are separate meshes on its outboard face.
export function openTransferSeat(geometry,angle){
  const transform=new T.Matrix4().makeRotationY(angle);
  transform.setPosition(0,-deck-h.axis,0);
  const r=h.outer+.01;
  carve(geometry,transform,new T.Box3(new T.Vector3(h.shoulder-.01,-r,-r),new T.Vector3(h.seat,r,r)));
}
// The tapered blade continues past the support. Stop shy of the seal
// and apply this relief to the pylons alone to preserve the swing panel.
const pylonSeats=spokes.filter(s=>s.primary).map(s=>
  envelope(barrel(h.shoulder-.01,h.seat,h.outer+.01),s));

// At the three major spoke roots the internal end skin enters Level 11.
// The entire passage here lies inside the Core pressure hull.
const suppliesY=supplyFloors.at(-1).y-deck;
const supplyCuts=spokes.filter(s=>s.primary).map(p=>
  envelope([75,88,suppliesY-.16,suppliesY+3.50,-39,39],p));
const goodsCuts=goodsHullCuts.map(({bounds,axis})=>envelope(bounds,axis));
export function openPassages(part){
  const cuts=part.name==='Docking ring'?[...volumes,...rootClearance]:
    part.name==='Pylons'?[...volumes,...pylonSeats]:
    part.name==='Core'?[...volumes,risers[0],...goodsCuts]:
    part.name==='Crossovers'?[...volumes,...goodsCuts,...supplyCuts]:volumes;
  part.updateWorldMatrix(true,true);
  part.traverse(o=>{
    if(!o.isMesh)return;
    const geo=o.geometry;
    if(!geo.boundingBox)geo.computeBoundingBox();
    const world=geo.boundingBox.clone().applyMatrix4(o.matrixWorld);
    for(const {region,bounds,toLocal} of cuts){
      if(!region.intersectsBox(world))continue;
      const transform=toLocal.clone().multiply(o.matrixWorld);
      if(bounds.intersectsBox(geo.boundingBox.clone().applyMatrix4(transform)))carve(geo,transform,bounds);
    }
  });
  openAnnuli(part,envelope,carve);
}

export function observationGlass(){
  const g=group('Habitat viewports');
  const lens=new T.MeshStandardMaterial({name:'Habitat pressure glass',side:T.DoubleSide,
    color:0x86cfdf,transparent:true,opacity:0.115,roughness:0.12,depthWrite:false});
  for(const x of paneCenters)box(g,lens,x,1.64,15.025,1.88,1.6,0.044);
  const windows=group('Habitat pressure windows');
  g.rotation.y=home.angle;
  g.position.set(home.x,deck,home.z);
  windows.add(g);
  const metal=new T.MeshStandardMaterial({name:'Window casings',color:0x71584b,metalness:.28,roughness:.54});
  for(const p of familyPanes){
    const port=group('Residential aperture');
    port.position.set(p.x,2.2,p.z);
    port.rotation.y=p.angle;
    windows.add(port);
    box(port,lens,0,0,.172,1.892,1.611,.044);
    for(const s of [-1,1]){
      box(port,metal,1.203*s,0,-.013,.334,2.26,.39);
      box(port,metal,0,.992*s,-.013,2.088,.277,.39);
    }
  }
  return batch(windows);
}
