import * as T from 'three';
import {compact,put,rad} from './parts.js';
import {habitatCladding,habitatPlateUV} from './habitat-cladding.js';

export const halfWidth=.98, halfHeight=.83;
export const skinEdge=13.2, skirtEdge=13.46;
const turn=360;
const wrap=value=>((value%turn)+turn)%turn;
const glass=new T.MeshStandardMaterial({
  name:'Habitat residential glazing',
  color:0x86cfdf,roughness:.12,side:T.DoubleSide,
  transparent:true,opacity:.15,depthWrite:false,
});

export function skinRadius(side,y){
  const rise=Math.max(0,Math.abs(y)-10);
  return side===1?289.26-6.7*rise/7:231.86+5.7*rise/7;
}

// Positive x is measured along the tangent in the direction of increasing bearing.
export function skinPoint(side,theta,x,y){
  const r=skinRadius(side,y),a=theta*rad+Math.asin(x/r);
  return [r*Math.cos(a),y,-r*Math.sin(a)];
}

export function backingRadius(side,y){
  const a=(Math.abs(y)-12)/8;
  const r=side===1?27:-27;
  const tip=side===1?(y>0?17:18):(y>0?-16:-17);
  return 260.56+r+(tip-r)*a;
}

export function bandRadius(side,y){
  return 260.56+side*(29-Math.max(0,Math.abs(y)-11)*12.5/10.95);
}

function seamAt(panes){
  const bearings=panes.map(p=>wrap(p.theta)).sort((a,b)=>a-b);
  if(!bearings.length||Math.min(bearings[0],turn-bearings.at(-1))>.35)return 0;
  let largest=0,seam=0;
  for(const [i,a] of bearings.entries()){
    const b=bearings[i+1]??bearings[0]+turn;
    if(b-a>largest){largest=b-a;seam=wrap((a+b)/2);}
  }
  if(largest<.52)throw Error('No open meridian for the Habitat skin');
  return seam;
}
// Window levels add rings across the entire belt. Remove a vertex only
// where both adjoining intervals match by bearing and form the same
// planes. Keep the original shading normals and all glazing boundaries.
function joinStraightPanels(geo,rings,rows,materials,extraAttributes=[]){
  const {position,normal}=geo.attributes;
  const point=i=>new T.Vector3().fromBufferAttribute(position,i);
  const direction=i=>new T.Vector3().fromBufferAttribute(normal,i);
  const byBearing=rings.map(ring=>new Map(ring.map(({u},i)=>[u,i])));
  const protectedRows=new Set([-11,-10,-.3,4.7,6.975,7.625,10,skinEdge]);
  const faceMaterial=new Int8Array(position.count).fill(-1);
  for(const {start,count,materialIndex} of geo.groups){
    for(let i=start;i<start+count;i++){
      const id=geo.index.getX(i),before=faceMaterial[id];
      faceMaterial[id]=(before===-1||before===materialIndex)?materialIndex:-2;
    }
  }

  const corner=rows.indexOf(11);
  function matches(row){
    const [lower,middle,upper]=rings.slice(row-1,row+2);
    const legacy=row===corner;
    if(legacy&&(lower.length!==middle.length||upper.length!==middle.length))return [];
    const edges=[];
    // The seam has two copies that must stay at the same elevation.
    for(let i=1;i<middle.length-1;i++){
      const {u,id:b}=middle[i];
      const j=legacy?i:byBearing[row-1].get(u),k=legacy?i:byBearing[row+1].get(u);
      if(!j||!k||j>=lower.length-1||k>=upper.length-1||lower[j].u!==u||upper[k].u!==u)continue;
      if([-1,1].some(n=>lower[j+n].u!==middle[i+n].u||upper[k+n].u!==middle[i+n].u))continue;
      const material=faceMaterial[b];
      if(!legacy&&(material<0||materials[material]===glass))continue;
      const a=lower[j].id,c=upper[k].id;
      const p=point(a),q=point(b),r=point(c),t=(q.y-p.y)/(r.y-p.y);
      if(q.distanceTo(p.clone().lerp(r,t))>.00004)continue;
      if(direction(a).lerp(direction(c),t).angleTo(direction(b))>.3*rad)continue;
      const planar=n=>{
        const plane=new T.Plane().setFromCoplanarPoints(p,r,point(lower[j+n].id));
        return [q,point(middle[i+n].id),point(upper[k+n].id)]
          .every(v=>Math.abs(plane.distanceToPoint(v))<.00004);
      };
      if(planar(-1)&&planar(1))edges.push([b,a]);
    }
    return edges;
  }

  const map=new Map(matches(corner));
  const reserved=new Set([corner-1,corner,corner+1]);
  const candidates=[];
  for(let row=1;row<rows.length-1;row++){
    if(reserved.has(row)||protectedRows.has(rows[row]))continue;
    const edges=matches(row);
    if(edges.length)candidates.push({row,edges});
  }
  // Keep a full ring between contractions so neither endpoint of one
  // replacement can be moved again by a neighboring replacement.
  for(const {row,edges} of candidates.sort((a,b)=>b.edges.length-a.edges.length)){
    if(reserved.has(row))continue;
    for(const [a,b] of edges)map.set(a,b);
    for(const r of [row-1,row,row+1])reserved.add(r);
  }
  if(!map.size)return;
  const ids=geo.index.array,kept=[],get=i=>map.get(ids[i])??ids[i];
  // Keep the material partitions in order. Both incident triangles on
  // a collapsed edge vanish together, so the sides share the new seam.
  for(const group of geo.groups){
    const start=kept.length;
    for(let i=group.start;i<group.start+group.count;i+=3){
      const a=get(i),b=get(i+1),c=get(i+2);
      if(a!==b&&b!==c&&a!==c)kept.push(a,b,c);
    }
    group.start=start;
    group.count=kept.length-start;
  }
  geo.setIndex(kept);
  compact(geo,extraAttributes);
}

function skin(root,mat,side,input,finish){
  const seam=seamAt(input),base=skinRadius(side,0);
  if(finish)finish.userData.plateSeams[side]=seam;
  const cut=(theta,x)=>({u:wrap(theta-seam+Math.asin(x/base)/rad),x});
  const openings=input.map(p=>{
    const lo=cut(p.theta,-halfWidth),hi=cut(p.theta,halfWidth);
    const low=p.y-halfHeight,high=p.y+halfHeight;
    if(lo.u>=hi.u||low< -skinEdge||high>skinEdge)throw Error('Viewport outside the Habitat skin');
    return {lo,hi,low,high};
  }).sort((a,b)=>a.lo.u-b.lo.u);
  const rows=[...new Set([-skirtEdge,-skinEdge,-11,-10,-.3,4.7,6.975,7.625,10,11,skinEdge,skirtEdge,
    ...openings.flatMap(({low,high})=>[low,high])])].sort((a,b)=>a-b);

  const divisions=[0,turn,...Array.from({length:240},(_,i)=>wrap(1.5*i-seam))];
  for(let theta=25;theta<turn;theta+=30){
    for(const d of [-.8,-.64,.64,.8])divisions.push(wrap(theta+d-seam));
  }
  const fixed=[...new Set(divisions)].sort((a,b)=>a-b);
  const positions=[],uv=[],buckets=new Map();
  const bandDistance=theta=>Math.abs(((theta+20)%30+30)%30-15);
  const bandMaterial=theta=>Math.round((wrap(theta)+5)/30)%2===0?mat.gold:mat.bronze;
  function row(y){
    const active=openings.filter(p=>y>=p.low&&y<=p.high);
    const edges=active.flatMap(({lo,hi})=>[lo,hi]).sort((a,b)=>a.u-b.u);
    const samples=[...edges,...fixed.filter(u=>!edges.some(edge=>Math.abs(edge.u-u)<.008)).map(u=>({u,x:0}))]
      .sort((a,b)=>a.u-b.u);
    const points=[];
    for(const {u,x} of samples){
      if(points.length&&Math.abs(u-points.at(-1).u)<1e-8)continue;
      const r=skinRadius(side,y);
      const a=seam+u+(Math.asin(x/r)-Math.asin(x/base))/rad;
      const inOpening=x!==0||active.some(p=>u>=p.lo.u&&u<=p.hi.u);
      const taper=inOpening?0:T.MathUtils.clamp((.8-bandDistance(a))/.16,0,1);
      const face=r+(bandRadius(side,y)-r)*taper;
      const skirt=T.MathUtils.clamp((Math.abs(y)-skinEdge)/(skirtEdge-skinEdge),0,1);
      const rr=T.MathUtils.lerp(face,backingRadius(side,y),skirt);
      points.push({u,id:positions.length/3});
      const xPosition=rr*Math.cos(a*rad),zPosition=-rr*Math.sin(a*rad);
      positions.push(xPosition,y,zPosition);
      if(finish)uv.push(...habitatPlateUV(xPosition,y,zPosition,a));
    }
    return points;
  }

  const rings=rows.map(row);
  for(let j=0;j<rows.length-1;j++){
    const lower=rings[j],upper=rings[j+1],y=(rows[j]+rows[j+1])/2;
    const active=openings.filter(p=>y>p.low&&y<p.high);
    let i=0,k=0,pane=0;
    const face=(a,b,c)=>{
      const u=(a.u+b.u+c.u)/3;
      while(pane<active.length&&active[pane].hi.u<u)pane++;
      const opening=active[pane], glazed=opening&&u>opening.lo.u&&u<opening.hi.u;
      const material=glazed?glass:
        Math.abs(y)>skinEdge?mat.dark:
          bandDistance(seam+u)<.8?bandMaterial(seam+u):
            y>6.975&&y<7.625?mat.bronze:
              y>-.3&&y<4.7?mat.seam:mat.hull;
      if(!buckets.has(material))buckets.set(material,[]);
      buckets.get(material).push(...(side===1?[a.id,b.id,c.id]:[a.id,c.id,b.id]));
    };
    // The adjoining strips share a ring. Step along both sorted angle lists so
    // a strip can start or end extra viewport edges without forming a T-joint.
    while(i<lower.length-1||k<upper.length-1){
      const nextLow=lower[i+1]?.u??Infinity,nextHigh=upper[k+1]?.u??Infinity;
      if(Math.abs(nextLow-nextHigh)<1e-8){
        face(lower[i],lower[i+1],upper[k]);
        face(lower[i+1],upper[k+1],upper[k]);
        i++;k++;
      }else if(nextLow<nextHigh){
        face(lower[i],lower[i+1],upper[k]);
        i++;
      }else{
        face(lower[i],upper[k+1],upper[k]);
        k++;
      }
    }
  }

  const geometry=new T.BufferGeometry(),indices=[],materials=[];
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  for(const [material,faces] of buckets){
    geometry.addGroup(indices.length,faces.length,materials.length);
    materials.push(material);
    for(const index of faces)indices.push(index);
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if(finish)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  joinStraightPanels(geometry,rings,rows,materials,finish?['uv']:[]);
  if(finish){
    // Contract the stock mesh before changing material identities.
    for(let i=0;i<materials.length;i++){
      if(materials[i]===mat.seam||materials[i]===mat.hull)materials[i]=finish;
    }
  }
  const mesh=put(root,geometry,materials);
  mesh.name=side===1?'Outer residential skin':'Inner residential skin';
}

export function residentialSkin(root,mat,panes,{finishHabitatCladding=false}={}){
  const active=panes.filter(p=>!p.old);
  const finish=finishHabitatCladding?habitatCladding(mat.hull):null;
  for(const side of [1,-1])skin(root,mat,side,active.filter(p=>p.side===side),finish);
}
