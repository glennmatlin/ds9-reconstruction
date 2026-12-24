import {BufferGeometry,Float32BufferAttribute,Matrix4,Raycaster,Vector3} from 'three';
import {group,put} from './parts.js';
import {axis,locate} from './ring-layout.js';
import {cutApertures} from './windows.js';

export const escapeWellHalf=1.65;
export const coreEscapeBanks=[43,202].flatMap(theta=>[
  {theta,kind:'upper',join:139.90,center:26.68},
  {theta,kind:'lower',join:-.72,center:108},
]);
const stations=[-7.10,-3.55,0,3.55,7.10];
const cutHalf=escapeWellHalf+.027;
const rimHalf=1.754;
const shoulderLimit=142.9498;
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
const flatToVentral=new Matrix4().set(
  1,0,0,0,
  0,0,1,0,
  0,-1,0,0,
  0,0,0,1,
);
const ventralToFlat=flatToVentral.clone().invert();

// The local square translates across the bank without rotating each pod.
// The upper bores run radially. The lower bores leave through the underside.
function projector(bank,t){
  const pose=axis(bank.theta);
  return (a,b,d)=>{
    const radial=bank.kind==='upper',u=radial?d:bank.center+a;
    const [x,z]=locate(pose,u,t+b);
    return new Vector3(x,radial?bank.center+a:-d,z);
  };
}

function pressureCuts(skins){
  const upper=coreEscapeBanks.filter(b=>b.kind==='upper');
  const lower=coreEscapeBanks.filter(b=>b.kind==='lower');
  cutApertures({children:skins},upper.flatMap(bank=>stations.map(t=>({
    angle:axis(bank.theta).angle+Math.PI/2,
    datum:0,deck:0,depth:[bank.join-.03,143.35],
    outline:corners.map(([a,b])=>[-t+a*cutHalf,bank.center+b*cutHalf]),
  }))));
  const pressure=skins[0];
  pressure.geometry.applyMatrix4(flatToVentral);
  cutApertures({children:[pressure]},lower.flatMap(bank=>{
    const pose=axis(bank.theta);
    return stations.map(t=>({
      angle:0,datum:0,deck:0,depth:[-bank.join-.03,9],
      outline:corners.map(([a,b])=>locate(pose,bank.center+a*cutHalf,t+b*cutHalf)),
    }));
  }));
  pressure.geometry.applyMatrix4(ventralToFlat);
  for(const {geometry} of skins)geometry.deleteAttribute('uv');
}

function mesh(g,m,name,vertices,indices){
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices.flatMap(v=>v.toArray()),3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const part=put(g,geo,m);
  part.name=name;
  return part;
}

function rimBand(g,m,name,from,to,radial,center){
  const vertices=[],indices=[];
  const steps=[0,.5,1];
  const creases=radial?[26,26.2286,26.3943,27].map(y=>(y-center)/escapeWellHalf):[];
  for(let i=0;i<corners.length;i++){
    const a=corners[i],b=corners[(i+1)%corners.length];
    const samples=steps.slice();
    if(a[0]!==b[0])for(const f of creases){
      // Check both rows against the trim shoulders. A 2 cm reveal covers
      // the small residual variation at the original lathe facet joins.
      const t=(f-a[0])/(b[0]-a[0]);
      if(t>.001&&t<.999)samples.push(t);
    }
    const start=vertices.length;
    for(const f of samples.sort((p,q)=>p-q)){
      const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f;
      vertices.push(from(x,y),to(x,y));
      const k=vertices.length-2;
      if(k>start)indices.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  return mesh(g,m,name,vertices,indices);
}

function bevel(g,m,name,project,at,a,b,w,h,cut,raised){
  const u=w/2,v=h/2;
  const outline=[
    [-u+cut,-v],[u-cut,-v],[u,-v+cut],[u,v-cut],
    [u-cut,v],[-u+cut,v],[-u,v-cut],[-u,-v+cut],
  ];
  const vertices=[],indices=[];
  const profiles=[[1,0],[.966,raised]];
  for(const [f,d] of profiles)for(const [x,y] of outline){
    const s=a+x*f,t=b+y*f;
    vertices.push(project(s,t,at(s,t)+d));
  }
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    indices.push(i,j,8+i,j,8+j,8+i);
    if(i>=1&&i<7)indices.push(8,8+i,9+i);
  }
  return mesh(g,m,name,vertices,indices);
}

function plate(g,m,name,project,at,a,b,w,h,d){
  const vertices=corners.map(([s,t])=>{
    const u=a+s*w/2,v=b+t*h/2;
    return project(u,v,at(u,v)+d);
  });
  return mesh(g,m,name,vertices,[0,1,2,0,2,3]);
}

function fitWell(g,m,bank,t,skins){
  const radial=bank.kind==='upper';
  const project=projector(bank,t);
  const ray=new Raycaster();
  const from=radial?144.70:10.0;
  const dir=project(0,0,from-1).sub(project(0,0,from)).normalize();
  const target=radial?skins:[skins[0]];
  const skin=(a,b)=>{
    ray.set(project(a,b,from),dir);
    const hit=ray.intersectObjects(target,false)[0];
    if(!hit)throw Error('Escape pod coaming misses the Core skin at '+bank.theta+'°');
    return from-hit.distance;
  };
  const half=escapeWellHalf;
  const edge=(a,b)=>(x,y)=>project(x*a,y*a,b(x*a,y*a));
  const near=edge(half,()=>radial?bank.join:-bank.join);
  const raised=(a,b,relief)=>{
    const depth=skin(a,b)+relief;
    return radial?Math.min(depth,Math.sqrt(shoulderLimit**2-(t+b)**2)):depth;
  };
  const far=edge(half,(a,b)=>raised(a,b,.052));
  const outer=edge(rimHalf,(a,b)=>raised(a,b,.047));
  const bury=edge(rimHalf,(a,b)=>skin(a,b)-.070);
  rimBand(g,m.dark,'Escape well four-sided liner',near,far,radial,bank.center);
  rimBand(g,m.light,'Escape well chamfered outer lip',far,outer,radial,bank.center);
  rimBand(g,m.hull,'Escape well lip return',outer,bury,radial,bank.center);

  // The ventral covers are planar rectangles fitted to the sloping
  // underside rather than flat plates suspended below its inboard edge.
  const slopeA=radial?0:skin(.6,0)-skin(-.6,0);
  const slopeB=radial?0:skin(0,.6)-skin(0,-.6);
  const depth=radial?141.975:skin(0,0)-.508;
  const seal=(a,b)=>depth+(a*slopeA+b*slopeB)/1.2;
  plate(g,m.seam,'Escape well inboard pressure seal',project,seal,0,0,3.316,3.316,0);
  for(const s of [-1,1]){
    bevel(g,m.hull,'Escape well recessed pressure plate',project,seal,0,s*.746,2.994,1.44,.162,.067);
    plate(g,m.dark,'Escape well recessed plate seam',project,seal,s*1.227,0,.088,2.879,.070);
    plate(g,m.red,'Escape well pressure plate key',project,seal,s*.89,0,.169,.233,.071);
  }
  for(const a of [-1.39,1.39]){
    plate(g,m.bronze,'Escape well hinge inset',project,seal,a,0,.189,1.08,.073);
    plate(g,m.gold,'Escape well latch datum',project,seal,a,.27,.102,.187,.076);
  }
}

export function buildCoreEscape(core,m,skins){
  const root=group('Core exterior escape banks');
  core.add(root);
  for(const skin of skins)skin.updateWorldMatrix(true,false);
  for(const bank of coreEscapeBanks){
    const name=bank.kind==='upper'?'Radial pod covers':'Ventral pod covers';
    const row=group(name+' · '+bank.theta+'°');
    root.add(row);
    for(const [i,t] of stations.entries()){
      const well=group(name+' · '+bank.theta+'° · '+(i+1));
      row.add(well);
      fitWell(well,m,bank,t,skins);
    }
  }
  pressureCuts(skins);
  return root;
}
