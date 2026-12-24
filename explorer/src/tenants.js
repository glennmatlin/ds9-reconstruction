import {group,box,batch,slab} from './parts.js';
import {wallAt} from './rings.js';
import {locate,relative} from './ring-layout.js';
import {furnishShop} from './market-rooms.js';
import {rooms} from './promenade-plan.js';
import {panel,placard,stripe,face} from './promenade-parts.js';
import {furnishSchool} from './school.js';
import {furnishClothier} from './clothier.js';

function doorway(root,g,m,p,wall){
  const r=.97,w=p.width/2,z=-p.neck;
  const surface=group(p.name+' entrance');surface.position.z=z;surface.rotation.y=Math.PI;g.add(surface);
  box(surface,m.charcoal,0,2.913,0,p.width,.872,.188);
  placard(surface,m,p.sign,3.746,2.96,.212,p.id==='school'?m.teal:m.amber);
  const rails=group(p.name+' track');rails.position.set(p.x,0,p.z);rails.rotation.y=p.angle;
  root.add(rails);
  const leaves=[];
  for(const s of [-1,1]){
    const x=s*(w+r)/2,b=w-r;
    box(surface,m.wall,x,1.245,0,b,2.51,.185);
    box(surface,m.bronze,x,1.44,.118,b-.18,2.415,.078);
    box(surface,m.glassDark,x,1.49,.17,b-.27,2.097,.048);
    box(surface,m.wall,x,2.589,.112,b-.4,.066,.047);
    for(const q of [-1,1]){
      box(surface,m.metal,x+q*b*.423,1.464,.22,.074,2.091,.061);
      stripe(surface,m.brass,x+q*b*.42,1.85,x+q*b*.228,2.535,.216,.075);
      stripe(surface,m.bronze,x+q*b*.42,1.34,x+q*b*.306,.413,.221,.094);
    }
    // Split the jamb around the sliding leaf. The inside liner hides the
    // retracted face while keeping the full opening clear from either side.
    box(surface,m.bronze,s*(r+.123),1.33,.092,.243,2.66,.324);
    box(g,m.wall,s*(r+.612),1.245,z+.375,1.224,2.51,.143);
    box(g,m.bronze,s*(r+.122),1.33,z+.387,.244,2.66,.164);
    box(surface,m.luminous,s*(r+.045),1.29,.261,.045,2.40,.031);
    for(let i=0;i<4;i++)box(surface,i?m.teal:m.amber,s*(r+.322),1.44-.085*i,.239,.131,.052,.034);
    const leaf=group(p.name+' door');
    const school=p.id==='school';
    box(leaf,m.ink,0,1.252,0,r+.004,2.51,.068);
    for(const side of [-1,1]){
      const board=group('Door relief');leaf.add(board);board.rotation.y=side<0?Math.PI:0;
      const q=s*side;
      box(board,school?m.cream:m.rust,0,1.253,.036,r-.10,2.368,.032);
      for(let i=0;i<3;i++)stripe(board,m.charcoal,q*.293,.57+.39*i,-q*.323,.806+.39*i,.066,.076);
      stripe(board,m.ink,-q*.263,2.27,q*.316,1.612,.073,.119);
      stripe(board,m.bronze,q*.35,2.25,q*.35,.224,.074,.092);
    }
    const mesh=batch(leaf);mesh.position.set(s*r/2,0,z+.194);rails.add(mesh);leaves.push(mesh);
    wall(s*r,z,s*w,z,.224);
    wall(s*1.222,z,s*1.222,0,.142);
    const run=p.neck-.304;
    box(g,m.bronze,s*1.222,1.56,-run/2,.184,3.14,run);
    for(const y of [.36,2.55])box(g,m.brass,s*1.222,y,-run/2,.212,.047,run);
    const edge=p.outline[1][0];
    wall(s*1.222,0,s*edge,0,.155);
    const front=p.number!==undefined?3.20:3.14;
    box(g,m.wall,s*(edge+1.222)/2,front/2-.01,0,edge-1.222,front,.206);
    box(g,m.bronze,s*1.234,1.55,0,.245,3.104,.222);
    for(const d of [.113,-.413])stripe(surface,m.metal,s*.89,2.21,s*.64,2.529,d,.12);
  }
  box(g,m.charcoal,0,2.89,z+.24,p.width,.713,.48);
  box(g,m.charcoal,0,2.87,0,2.42,.54,.22);
  box(g,m.metal,0,0,z/2,2.45,.028,p.neck+.038);
  box(g,m.ink,0,2.773,z/2,2.45,.35,p.neck+.14);
  box(g,m.luminous,0,2.563,z/2,1.77,.059,.29);
  const [x1,z1]=locate(p,-r,z+.194),[x2,z2]=locate(p,r,z+.194);
  return {
    gap:{x1,z1,x2,z2,r:.053},
    near(point){const [u,v]=relative(p,point);return Math.abs(u)<r+.51&&Math.abs(v-z-.194)<2.24;},
    move(t){leaves.forEach((mesh,i)=>mesh.position.x=(i?1:-1)*(r/2+t*(r+.096)));}
  };
}
function lining(g,m,wall,room){
  const school=room.id==='school';
  slab(g,m.deck,room.outline,-.083,.166);
  const shop=room.number!==undefined;
  const ceiling=shop?3.18:3.108;
  slab(g,m.charcoal,room.outline,ceiling+.061,.122);
  for(let i=1;i<room.outline.length;i++){
    const a=room.outline[i],b=room.outline[(i+1)%room.outline.length];
    wall(...a,...b,school?.223:.165);
    const [bay,w]=panel(g,'Partition',a,b);
    box(bay,m.wall,0,(ceiling+.032)/2,0,w+.07,ceiling+.032,.157);
    box(bay,m.charcoal,0,.143,.082,w,.285,.106);
    if(!school&&!shop){
      box(bay,m.bronze,0,2.813,.109,w,.481,.116);
      box(bay,m.amber,0,2.68,.171,w,.045,.025);
      const count=Math.max(1,Math.round(w/1.12));
      for(let j=0;j<count;j++){
        const v=w/count;
        const u=(j+.5)*v-w/2;
        face(bay,m.bronze,[[u-v*.46,2.6],[u-v*.315,2.16],[u+v*.315,2.16],[u+v*.46,2.6]],.085,.037);
        box(bay,m.metal,u+v/2,1.41,.105,.093,2.56,.057);
      }
    }
  }
  if(shop)return;
  for(const x of [-1.8,1.8])for(const z of [room.depth*.236,room.depth*.714]){
    box(g,m.bronze,x,3.058,z,2.59,.14,1.01);
    box(g,m.luminous,x,2.97,z,2.336,.049,.74);
    for(let j=-5;j<=5;j++)box(g,m.metal,x+j*.211,2.942,z,.038,.052,.808);
  }
}
export function tenantLights(){
  const lights=[];
  for(const p of rooms){
    const hue=p.id==='school'?0xfff6de:0xffd5a4;
    for(const x of [-1.8,1.8])for(const z of [p.depth*.236,p.depth*.714]){
      const [u,v]=locate(p,x,z);
      lights.push([u,2.665,v,hue,20,5.84]);
    }
  }
  return lights;
}
export function tenants(root,m,wall){
  return rooms.map(p=>{
    const g=group(p.name),local=wallAt(p,wall);
    lining(g,m,local,p);
    const door=doorway(root,g,m,p,local);
    if(p.id==='school')furnishSchool(g,m,local,p);
    else if(p.id==='tailor')furnishClothier(g,m,local);
    else furnishShop(p,g,local);
    const part=batch(g);part.position.set(p.x,0,p.z);part.rotation.y=p.angle;
    root.add(part);return door;
  });
}
