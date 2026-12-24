import * as T from 'three';
import {group,put} from './parts.js';

// The photographed openings are convex in the radial direction. Slice
// every plate at the hull chord stations and every change of edge slope.
export function intersections(poly,t){
  const edges=[];
  for(const [i,[a,v]] of poly.entries()){
    const [b,w]=poly[(i+1)%poly.length];
    if((t>a)===(t>b))continue;
    edges.push(x=>T.MathUtils.lerp(v,w,(x-a)/(b-a)));
  }
  if(!edges.length)return null;
  if(edges.length!==2)throw Error('Unexpected edge count in a ring recess');
  return edges.sort((a,b)=>a(t)-b(t));
}

export function sheet(parent,material,name,upper=false){
  const vertices=[],indices=[];
  function panel(a,b,c,d){
    const i=vertices.length/3;
    vertices.push(...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray());
    if(a.distanceToSquared(b)>1e-10)indices.push(i,...(upper?[i+2,i+1]:[i+1,i+2]));
    if(c.distanceToSquared(d)>1e-10)indices.push(i,...(upper?[i+3,i+2]:[i+2,i+3]));
  }
  function finish(){
    if(!vertices.every(Number.isFinite))throw Error('Nonfinite point in '+name);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    put(parent,geometry,material).name=name;
  }
  return {panel,finish};
}

// A diagonal rib ends on the tray, even across a sloping edge.
export function casting(layer,p,offset){
  const back=p.map(q=>new T.Vector3(q.x,q.y+offset,q.z));
  layer.panel(...p);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    layer.panel(p[i],back[i],back[j],p[j]);
  }
}

export function recessField(root,m,steps,point,drop,shapes,fittings,upper=false){
  const name=upper?'Dorsal':'Ventral';
  const parent=group(name+' recesses');
  root.add(parent);
  const frame=sheet(parent,m.hull,name+' bevel skin',upper);
  const stations=Array.from({length:steps+1},(_,i)=>i/steps);
  const cuts=[...new Set([...stations,...shapes.flatMap(poly=>poly.map(p=>p[0]))])].sort((a,b)=>a-b);
  const bays=shapes.map((poly,i)=>{
    const bay=group('Open bay '+(i+1));
    parent.add(bay);
    const tray=sheet(bay,m.bronze,'Recessed service tray',upper);
    const area=poly.reduce((sum,[t,u],k)=>{
      const [s,v]=poly[(k+1)%poly.length];
      return sum+t*v-s*u;
    },0);
    const wall=sheet(bay,m.dark,'Aperture returns',upper===(area>0));
    for(const [j,[a,v]]of poly.entries()){
      const [b,w]=poly[(j+1)%poly.length];
      // At the inner and outer edges the sweep itself forms the return.
      if(v===w&&(v===0||v===1))continue;
      if(a===b){
        wall.panel(point(a,v,0),point(a,v,drop),point(b,w,drop),point(b,w,0));
        continue;
      }
      const ts=[a,...cuts.filter(t=>t>Math.min(a,b)&&t<Math.max(a,b)).sort((x,y)=>a<b?x-y:y-x),b];
      const at=(t,d)=>point(t,T.MathUtils.lerp(v,w,(t-a)/(b-a)),d);
      for(let k=1;k<ts.length;k++){
        const s=ts[k-1],e=ts[k];
        wall.panel(at(s,0),at(s,drop),at(e,drop),at(e,0));
      }
    }
    wall.finish();
    fittings(bay,m,poly,point,i);
    return {poly,tray};
  });
  for(let j=1;j<cuts.length;j++){
    const a=cuts[j-1],b=cuts[j],mid=(a+b)/2;
    function strip(layer,lo,hi,depth){
      const width=hi(mid)-lo(mid);
      if(width < -1e-8)throw Error(name+' recesses overlap');
      if(width<1e-8)return;
      layer.panel(point(a,lo(a),depth),point(a,hi(a),depth),point(b,hi(b),depth),point(b,lo(b),depth));
    }
    // One ray can cross two openings separated by the diagonal hull web.
    const spans=bays.flatMap(({poly,tray})=>{
      const pair=intersections(poly,mid);
      return pair?[{lo:pair[0],hi:pair[1],tray}]:[];
    }).sort((p,q)=>p.lo(mid)-q.lo(mid));
    let previous=()=>0;
    for(const {lo,hi,tray} of spans){
      strip(frame,previous,lo,0);
      strip(tray,lo,hi,drop-.29);
      previous=hi;
    }
    strip(frame,previous,()=>1,0);
  }
  frame.finish();
  for(const {tray} of bays)tray.finish();
}
