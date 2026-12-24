// Front-facing coordinates in metres. Positive u is screen-right in the
// neutral head-on view. All depths follow the cylindrical docking face.
import {primary} from './primary-plan.js';
import {deck} from './ring-layout.js';

function wrapped(u,h,d){
  return [Math.sqrt((primary.face+d)**2-u*u),deck+1.36+h,-u];
}

function oval(x,y,a,b,n){
  return Array.from({length:n},(_,i)=>{
    const t=i*Math.PI*2/n;
    return [x+a*Math.cos(t),y+b*Math.sin(t)];
  });
}

function inset(path,amount){
  const center=path.reduce((a,p)=>a.map((v,k)=>v+p[k]/path.length),[0,0]);
  return path.map(([x,y])=>{
    const dx=x-center[0],dy=y-center[1],r=Math.hypot(dx,dy);
    return [x-dx*amount/r,y-dy*amount/r];
  });
}

function rectangle(x,y,w,h,angle=0,corner=0){
  const a=w/2,b=h/2,k=corner,c=Math.cos(angle),s=Math.sin(angle);
  const base=k?[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]:
    [[-a,-b],[a,-b],[a,b],[-a,b]];
  return base.map(([u,v])=>[x+c*u-s*v,y+s*u+c*v]);
}

// Each profile is a closed casting. Recesses and rolled lips have their own
// face finishes. Shared circular stations keep the recess physically continuous.
function shell(rings){
  const n=rings[0][0].length;
  const vertices=[],triangles=[],finishes=[];
  const add=(a,b,c,finish)=>{
    triangles.push([a,b,c]);finishes.push(finish);
  };
  for(const [line,d] of rings)for(const [u,h] of line)vertices.push(wrapped(u,h,d));
  const last=(rings.length-1)*n;
  for(let i=1;i<n-1;i++){
    add(0,i+1,i,rings[0][2]);
    add(last,last+i,last+i+1,rings.at(-1)[3]??rings.at(-1)[2]);
  }
  for(let j=1;j<rings.length;j++){
    const finish=rings[j][2],p=(j-1)*n;
    for(let i=0;i<n;i++){
      const a=p+i,b=p+(i+1)%n;
      add(a,b,b+n,finish);add(a,b+n,a+n,finish);
    }
  }
  return {vertices,triangles,finishes};
}

export function gateCastings(compact=false){
  const groups=[];
  for(const sign of [-1,1]){
    const side=sign<0?'left':'right';
    let parts;
    function mount(label,...stock){
      parts=[];
      groups.push({label:side+' '+label,side,stock,parts});
    }
    function add(name,parent,rings){
      const faces=rings.map(([path,...rest])=>[
        sign<0?path.map(([u,h])=>[-u,h]).reverse():path,...rest
      ]);
      parts.push({name,parent,...shell(faces)});
    }
    function plate(name,parent,path,lo,hi,color='hull',chamfer=.12,crown=color){
      const layers=[[path,lo,color]];
      if(!compact&&chamfer>0)layers.push([path,hi-chamfer,color]);
      layers.push([compact?path:inset(path,chamfer),hi,color,crown]);
      add(name,parent,layers);
    }
    function cap(name,parent,x,y,r,base,rise,finish='hull',center='seam',ratio=1){
      const ring=k=>oval(x,y,r*k,r*k*ratio,compact?8:r>.7?20:10);
      const top=base+rise;
      const layers=[[ring(1),base-.06,finish],[ring(1),top-rise*.24,finish]];
      if(!compact)layers.push([ring(.88),top,finish],[ring(.54),top,finish]);
      layers.push([ring(.48),top-rise*.28,'dark',center]);
      add(name,parent,layers);
    }
    function bolt(name,parent,x,y,r,base){
      if(!compact)cap(name,parent,x,y,r,base,.18,'light','dark');
    }
    function box(x,y,w,h,theta=0,k=.12){
      return rectangle(x,y,w,h,theta,compact?0:k);
    }

    // The paired lower boxes, beveled end doors, pins and port rows are
    // legible in both auction views 8 and 9. Concealed depths are estimates.
    mount('lower hinge','Lower gate hinge plate');
    plate('tapered saddle',null,[[32.28,-16.82],[36.43,-16.82],[36.43,-11.93],[32.28,-13.02]],
      1.30,3.36,'hull',.22);
    plate('cast door','tapered saddle',[[32.52,-16.54],[36.21,-16.54],[36.21,-12.38],[32.52,-13.33]],
      3.28,3.68,'hull',.14);
    plate('buckle','cast door',box(33.5,-15.30,.93,1.88,0,.14),3.60,4.31,'dark',.15,'hull');
    bolt('buckle stop','buckle',33.5,-15.14,.29,4.31);
    if(!compact)for(let i=0;i<4;i++){
      plate('door flute '+i,'cast door',box(34.50+i*.39,-14.68,.17,2.24+i*.14,0,0),3.62,3.82,'dark',.035,'hull');
    }
    mount('lower controls','Lower gate control case');
    const slope=Math.atan(.268);
    plate('splayed case',null,box(15.94,-14.64,8.04,3.08,slope,.33),1.25,3.02,'dark',.21,'hull');
    plate('cast switch panel','splayed case',box(14.72,-14.96,4.35,2.55,slope,.13),2.95,3.57,'hull',.11);
    plate('outer coupling','splayed case',box(18.27,-14.01,2.37,2.51,slope,.18),2.94,3.69,'hull',.14,'dark');
    cap('hose joint','outer coupling',18.27,-14.01,.90,3.69,.52,'hull','dark');
    if(!compact)for(const row of [-1,1])for(let i=0;i<4;i++){
      const u=14.72+(i-1.5)*.97-row*.145;
      cap('switch '+row+' '+i,'cast switch panel',u,-14.96+(u-14.72)*.268+row*.55,.37,3.57,.27,'hull','seam');
    }

    // Each lower barrel uses the two existing open hydraulic collars.
    mount('hydraulic return','Lower hydraulic collar','Lower hydraulic collar');
    plate('manifold',null,box(23.405,-14.01,2.74,1.78,0,.27),1.69,2.56,'dark',.13);
    cap('piston','manifold',23.405,-14.01,.80,2.56,1.31,'hull','dark',.88);
    if(!compact)for(const [i,v] of [-.815,.815].entries()){
      plate('return band '+i,'manifold',box(23.405,-14.01+v,1.94,.126,0,.022),2.45,3.13,'hull',.035);
    }

    mount('upper cam','Cam button');
    cap('eccentric bearing',null,34.08,11.94,1.91,2.193,.78,'hull','dark');
    cap('drive hub','eccentric bearing',34.08,11.94,.86,2.754,.54,'dark','hull');
    bolt('drive bolt','drive hub',34.08,11.94,.32,3.14);

    mount('control frame','Upper maintenance access');
    const theta=.371;
    function onCover(u,v){
      return [23.85+u*Math.cos(theta)-v*Math.sin(theta),
        12.92+u*Math.sin(theta)+v*Math.cos(theta)];
    }
    // The rim return crosses the inner edge. Use the exposed outer stile
    // and top lip where the original door has uninterrupted metal.
    plate('outer frame',null,box(...onCover(2.82,0),.65,4.62,theta,.09),1.96,2.82,'hull',.09);
    plate('upper frame',null,box(...onCover(1.80,2.92),2.45,.54,theta,.07),1.96,2.82,'hull',.09);
    for(const [j,t] of [-1.80,1.80].entries()){
      bolt('rail pin '+j,'outer frame',...onCover(2.82,t),.22,2.82);
    }
    bolt('lip pin','upper frame',...onCover(1.02,2.92),.19,2.82);

    for(const up of [-1,1]){
      mount(up>0?'upper throat web':'lower throat web',
        up>0?'Throat bracing plate':'Throat lower bracing plate');
      const path=[[5.79,7.70],[8.41,5.96],[9.33,5.96],[9.33,8.40]];
      const shape=up>0?path:path.map(([u,h])=>[u,-h]).reverse();
      plate('web',null,shape,2.18,4.73,'dark',.135,'hull');
      plate('clevis','web',box(8.55,up*7.48,.97,1.18,0,.13),4.62,5.18,'hull',.10);
      bolt('pin','clevis',8.55,up*7.48,.33,5.18);
      mount(up>0?'upper keeper':'lower keeper','Split gate latch');
      const v=up*17.10;
      plate('keeper plate',null,box(4.36,v,3.39,.84,0,.12),1.30,2.00,'hull',.12);
      for(const [i,x] of [3.24,5.46].entries()){
        cap('keeper pin '+i,'keeper plate',x,v,.30,2,.22,'dark','light');
      }
    }
  }
  return groups;
}
