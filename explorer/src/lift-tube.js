import {BufferGeometry,Float32BufferAttribute} from 'three';
import {group,put} from './parts.js';
import {relative} from './ring-layout.js';

// The cars stay upright while the guide leans and then turns towards the
// terminal. At a given height the ceiling and the base pass at different
// radii. The lining must enclose the sweep of both, including the yaw.
function sections(line){
  const local=p=>{
    const [u,t]=relative(line.tip.axis,[p.x,p.z]);
    const angle=p.angle-line.tip.axis.angle;
    const breadth=1.43*(Math.abs(Math.cos(angle))+Math.abs(Math.sin(angle)));
    return {u,t,y:p.y,breadth};
  };
  const trace=line.path.map(local).sort((a,b)=>a.y-b.y);
  const first=trace[0],last=trace.at(-1);
  const stops=line.stops.map(s=>({...local(s.center),index:s.index}));
  const base=first.y-.35,top=last.y+3.38;
  const breaks=new Set([base,top]);
  for(const {y} of stops)for(const d of [-.08,.23,.316,1.12,1.18,2.72,2.844,3.30])breaks.add(y+d);
  for(const {y} of trace){
    for(const h of [y-.25,y+2.83])if(h>base&&h<top)breaks.add(h);
  }
  function sample(h){
    if(h<first.y)return first;
    if(h>=last.y)return last;
    let a=0,b=trace.length-1;
    while(b-a>1){const m=(a+b)>>1;if(trace[m].y<=h)a=m;else b=m;}
    const p=trace[a],q=trace[b],f=(h-p.y)/(q.y-p.y);
    const mix=k=>p[k]+(q[k]-p[k])*f;
    return {u:mix('u'),t:mix('t'),breadth:mix('breadth')};
  }
  function ring(y){
    const lo=y-2.83,hi=y+.25;
    let left=Infinity,right=-Infinity,near=-6.117,far=-2.569;
    function cover({u,t,breadth}){
      const margin=Math.max(1.842,breadth+.149);
      left=Math.min(left,u-margin);right=Math.max(right,u+margin);
      near=Math.min(near,t-breadth-.133);
      far=Math.max(far,t+breadth+.2);
    }
    cover(sample(lo));cover(sample(hi));
    for(const p of trace)if(p.y>lo&&p.y<hi)cover(p);
    for(const stop of stops)if(y>=stop.y-.08&&y<=stop.y+3.30){
      left=Math.min(left,stop.u-1.852);
      right=Math.max(right,stop.u+1.852);
    }
    const turn=(y-stops[0].y)*line.tip.sign;
    const toTip=Math.max(0,Math.min(1,(turn+6)/3));
    far=Math.max(far,-2.569+.841*toTip);
    if(y>=stops[0].y-.11&&y<=stops[0].y+3.32)left=350.55;
    return {y,left,right,near,far};
  }
  // An exact planar strip needs only its end rings. Preserve the joints
  // at the working levels for the doors and horizontal bands.
  const rows=[...breaks].sort((a,b)=>a-b).map(ring);
  const keep=[];
  const required=new Set(stops.flatMap(({y})=>[-.08,.23,.316,1.12,1.18,2.72,2.844,3.30].map(d=>y+d)));
  for(const r of rows){
    const p=keep.at(-2),q=keep.at(-1);
    if(p&&!required.has(q.y)){
      const f=(q.y-p.y)/(r.y-p.y);
      if(['left','right','near','far'].every(k=>Math.abs(p[k]+(r[k]-p[k])*f-q[k])<.00004))keep.pop();
    }
    keep.push(r);
  }
  return {rows:keep,stops};
}

export function crewTube(line,m){
  const {rows,stops}=sections(line),surfaces=new Map();
  const root=group(line.name+' · shaft lining');
  root.rotation.y=line.tip.axis.angle;
  function panel(mat,a,b,c,d){
    if(!surfaces.has(mat))surfaces.set(mat,{vertices:[],index:[]});
    const {vertices:p,index}=surfaces.get(mat),i=p.length/3;
    p.push(...a,...b,...c,...d);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const at=(r,u,t)=>[typeof u==='number'?u:r[u],r.y,typeof t==='number'?t:r[t]];
  const cap=(r,reverse)=>{
    const p=[at(r,'left','near'),at(r,'left','far'),at(r,'right','far'),at(r,'right','near')];
    panel(m.charcoal,...(reverse?p.reverse():p));
  };
  cap(rows[0],false);cap(rows.at(-1),true);
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],mid=(a.y+b.y)*.5;
    const station=stops.find(s=>mid>=s.y-.08&&mid<=s.y+3.30);
    const y=station?mid-station.y:-2;
    const stripe=y>.23&&y<.316||y>2.72&&y<2.844;
    const key=y>1.12&&y<1.18;
    const mat=key?m.amber:stripe?m.bronze:station?m.metal:m.charcoal;
    function radial(u,l,h){
      const points=[at(a,u,l),at(b,u,l),at(b,u,h),at(a,u,h)];
      panel(mat,...(u==='right'?points.reverse():points));
    }
    function side(t,l,h){
      const points=[at(a,l,t),at(a,h,t),at(b,h,t),at(b,l,t)];
      panel(t==='near'?mat:stripe?m.metal:m.charcoal,...(t==='far'?points.reverse():points));
    }
    if(station?.index===0){
      radial('left','near',station.t-1.747);
      radial('left',station.t+1.747,'far');
    }else radial('left','near','far');
    radial('right','near','far');
    if(station?.index){
      side('near','left',station.u-1.747);
      side('near',station.u+1.747,'right');
    }else side('near','left','right');
    side('far','left','right');
  }
  for(const [material,{vertices,index}] of surfaces){
    const skin=new BufferGeometry();
    skin.setAttribute('position',new Float32BufferAttribute(vertices,3));
    skin.setIndex(index);skin.computeVertexNormals();
    put(root,skin,material).name='Lift shaft · '+material.name;
  }
  return root;
}
