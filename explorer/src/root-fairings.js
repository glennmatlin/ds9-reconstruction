import {BufferGeometry,Float32BufferAttribute,MathUtils} from 'three';
import {put} from './parts.js';

const start=486,end=643;
const rise=[
  [start,0],[512,0],[531,.64],[541,2.4],[550,6.1],[558,11.9],
  [565,19.7],[571,26.7],[577,28.2],[586,27.1],[601,17.3],[622,2.5],[637,0],[end,0],
];

// A monotone Hermite curve follows the traced edge stations without overshoot.
// The fairing has its own vertical fit because the photographs only resolve
// the shape of the junction and its continuity.
function curve(points){
  const runs=points.slice(1).map(([x,y],i)=>(y-points[i][1])/(x-points[i][0]));
  const tangent=points.map((_,i)=>{
    const a=runs[i-1],b=runs[i];
    if(i===0)return b;
    if(i===runs.length)return a;
    return a*b>0?2*a*b/(a+b):0;
  });
  return x=>{
    const i=x>=points.at(-1)[0]?points.length-2:Math.max(0,points.findIndex(p=>p[0]>=x)-1);
    const [a,y]=points[i],[b,z]=points[i+1],w=b-a;
    const t=MathUtils.clamp((x-a)/w,0,1),t2=t*t,t3=t2*t;
    return (2*t3-3*t2+1)*y+(t3-2*t2+t)*w*tangent[i]
      +(-2*t3+3*t2)*z+(t3-t2)*w*tangent[i+1];
  };
}

const swell=curve(rise);
const shoulderEdge=curve([
  [start,52.1],[505,60],[527,69.3],[554,84.7],[579,103.3],[601,123.7],
  [621,145.6],[end,160.8],
]);
const plateEdge=curve([
  [start,10.7],[505,13.2],[531,17.6],[550,21.7],[570,27.4],
  [593,32.8],[616,28.4],[end,23.6],
]);

// Put more rings at the rapid approach to the blade. The flatter transition
// and ring-side panels use wider spacing. Intermediate contours are shared
// by the plating to keep its seams registered to the shell.
const sections=[
  start,493,502,512,523,531,538,544,550,555,559,563,566,569,572,575,
  578,582,586,591,596,601,608,615,622,629,636,end,
];
const right=[0,.10,.21,.34,.46,.58,.67,.76,.85,.93,1];
const tracks=[...right.slice(1).reverse().map(u=>-u),...right];
const simple=[0,1];

function skinPatch(g,material,name,rows,columns,sample,side,normalsAt){
  const vertices=[],indices=[],normals=[],n=columns.length;
  for(const [j,x] of rows.entries()){
    for(const [k,t] of columns.entries()){
      const point=sample(x,t);
      vertices.push(...point);
      if(normalsAt)normals.push(...normalsAt(...point));
      if(j===0||k===0)continue;
      const b=j*n+k,d=b-n;
      if(side>0)indices.push(d-1,d,b-1,d,b,b-1);
      else indices.push(d-1,b-1,d,d,b-1,b);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  if(normalsAt)geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  else geometry.computeVertexNormals();
  const mesh=put(g,geometry,material);
  mesh.name=name;
  return mesh;
}

// Intersect the triangulated shell at the requested X and Z. Strip ends
// can fall between loft stations, so using the ideal curve again would
// let their faces drift into the coarse mesh.
function shellLevel(span,height,x,z){
  const i=Math.max(1,sections.findIndex(u=>u>=x));
  const a=sections[i-1],b=sections[i];
  const t=(x-a)/(b-a),w=span(a)*(1-t)+span(b)*t;
  const k=Math.max(1,tracks.findIndex(f=>f>=z/w-1e-8));
  const l=tracks[k-1],r=tracks[k];
  const al=l*span(a),ar=r*span(a),bl=l*span(b),br=r*span(b);
  const across=MathUtils.lerp(ar,bl,t);
  const y=MathUtils.lerp(height(a,ar),height(b,bl),t);
  if(z<across){
    const edge=w*l,lower=MathUtils.lerp(height(a,al),height(b,bl),t);
    return edge===across?y:MathUtils.lerp(lower,y,(z-edge)/(across-edge));
  }
  const edge=w*r,higher=MathUtils.lerp(height(a,ar),height(b,br),t);
  return edge===across?y:MathUtils.lerp(y,higher,(z-across)/(edge-across));
}

// One folded end segment seats each existing approach plate while keeping
// all original outward triangles. The complete returns are native geometry.
function approachMount(g,m,plate,sign,direction){
  const p=plate.geometry.attributes.position,vertices=[];
  // The outward half of the far radial end clears the center guide
  // and the original cap that overlaps the first plate entry.
  const end=p.count-2;
  for(const [i,depth] of [[end,0],[end+1,0],[end+1,.62],[end,.62]])
    vertices.push(p.getX(i),p.getY(i)-sign*depth,p.getZ(i));
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setIndex(sign*direction>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]);
  geometry.computeVertexNormals();
  put(g,geometry,m.light).name=plate.name+' folded end';
}

export function rootFairings(g,m,table,{exteriorShoulder=false,exteriorSeams=false,exteriorApproachMounts=false}={}){
  const width=curve(table);
  const span=x=>width(x)-1.42;
  const baseHeight=(x,z)=>{
    const f=Math.abs(z)/span(x);
    const roll=.233+.767*MathUtils.smoothstep(x,497,543);
    const shoulder=roll*MathUtils.smoothstep(f,.61,1)*7.45;
    const reach=Math.min(85,span(x)*.835);
    const cove=1-MathUtils.smoothstep(Math.abs(z),10,reach);
    return 16.63+.39*MathUtils.smoothstep(x,487,532)-shoulder+swell(x)*cove;
  };

  for(const sign of [-1,1]){
    const height=(x,z)=>{
      const original=baseHeight(x,z);
      if(sign>0||!exteriorShoulder)return original;
      const f=Math.abs(z)/span(x),radius=Math.hypot(x,z);
      const taper=MathUtils.smoothstep(x,531,555);
      // The roll merges through the existing dark perimeter slab, whose
      // underside is at 11.1 m, leaving a narrow contact at the outer edge.
      const rim=1.45*taper*MathUtils.smoothstep(f,.61,1);
      const crest=10.6*MathUtils.smoothstep(x,536,610)*(1-MathUtils.smoothstep(x,620,638));
      const skirt=MathUtils.smoothstep(f,.42,.83)*(1-MathUtils.smoothstep(f,.92,1));
      return original+(rim+crest*skirt)*MathUtils.smoothstep(x,586,599)*(1-MathUtils.smoothstep(radius,616,630));
    };
    const skin=sign>0?'Dorsal':'Ventral';
    function normal(x,y,z){
      const dx=(height(x-.2,z)-height(x+.2,z))/.4;
      const dz=(height(x,z-.2)-height(x,z+.2))/.4;
      const d=Math.hypot(dx,1,dz);
      return [dx/d,Math.sign(y)/d,dz/d];
    }
    skinPatch(g,m.hull,skin+' crossover root fairing',sections,tracks,(x,t)=>{
      const z=t*span(x);
      return [x,sign*height(x,z),z];
    },sign,normal);
    // The original equatorial shell covers the return beyond this station.
    for(const direction of [-1,1]){
      skinPatch(g,m.hull,skin+' fairing return',sections.slice(0,7),simple,(x,t)=>{
        const z=direction*span(x);
        return [x,sign*MathUtils.lerp(8.82,height(x,z),t),z];
      },-direction*sign);
    }

    function strip(name,material,a,b,from,to,relief,columns=simple){
      const direction=Math.sign(to(a)-from(a));
      const rows=[a,...sections.filter(x=>x>a&&x<b),b];
      return skinPatch(g,material,skin+' '+name,rows,columns,(x,t)=>{
        let z=MathUtils.lerp(from(x),to(x),t);
        if(exteriorSeams&&sign<0&&direction>0&&name==='flange transverse seam'&&(a===552||a===577)){
          const i=Math.max(1,sections.findIndex(u=>u>=x));
          const lo=sections[i-1],hi=sections[i];
          const edge=MathUtils.lerp(span(lo),span(hi),(x-lo)/(hi-lo))-.02;
          z=Math.min(z,edge);
          // These two sheets cross two and one carrier facets, respectively.
          // Millimetre seating keeps both sheets in direct triangle contact.
          const seat=a===552?.002:.001*(1-2*t);
          return [x,-shellLevel(span,baseHeight,x,z)+seat,z];
        }
        if(sign<0&&exteriorShoulder&&name==='flange transverse seam'){
          if(a===596)return [x,-shellLevel(span,height,x,z)+.001*(1-2*t),z];
          return [x,-(shellLevel(span,baseHeight,x,z)+relief),z];
        }
        return [x,sign*(shellLevel(span,height,x,z)+relief),z];
      },sign*direction);
    }
    // These guides disappear into the existing root skin near the crest.
    strip('longitudinal center seam',m.dark,start,577,()=>-3.35,()=>3.35,.26,[0,.5,1]);
    for(const side of [-1,1]){
      const offset=(fn,n)=>x=>side*(fn(x)+n);
      const center=()=>6.25;
      strip('center guide flange',m.bronze,start,578,offset(center,-2.10),offset(center,2.10),.36);
      strip('center guide face',m.light,start,578,offset(center,-1.61),offset(center,.87),.54);
      strip('flared edge channel',m.dark,start,end,offset(shoulderEdge,-2.45),
        offset(shoulderEdge,2.82),.28);
      strip('flared edge rolled course',m.bronze,start,end,offset(shoulderEdge,-1.49),
        offset(shoulderEdge,1.14),.46);
      for(const [a,b] of [[489,513],[514.6,535],[536.6,554],[555.6,572],[573.6,586]]){
        const from=x=>side*Math.max(8,plateEdge(x)-7);
        const to=x=>side*(plateEdge(x)+1.2*Math.sin(Math.PI*(x-a)/(b-a)));
        const plate=strip('pylon approach armor',m.light,a,b,from,to,.47,[0,.5,1]);
        if(exteriorApproachMounts)approachMount(g,m,plate,sign,side);
      }
      for(const x of [509,531,552,577,596,616,636]){
        strip('flange transverse seam',m.seam,x,x+.57,offset(shoulderEdge,3.18),
          offset(shoulderEdge,8.72),.34);
      }
    }
  }
}
