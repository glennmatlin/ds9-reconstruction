import {box,group,slab} from './parts.js';
import {face} from './promenade-parts.js';
import {locate} from './ring-layout.js';

function arch(g,m,z,depth,foot,shoulder,soffit){
  face(g,m,[[-2.03,0],[-2.03,3.31],[2.03,3.31],[2.03,0],[foot,0],[foot,2.18],
    [1.47,shoulder],[1.14,soffit],[-1.14,soffit],[-1.47,shoulder],[-foot,2.18],[-foot,0]],z,depth);
}

function grille(g,m,z){
  box(g,m.metal,0,3.264,z,1.94,.078,1.08);
  box(g,m.ink,0,3.216,z,1.76,.030,.91);
  for(let i=-3;i<=3;i++)box(g,m.charcoal,0,3.192,z+i*.123,1.67,.035,.045);
  for(const s of [-1,1])box(g,m.luminous,s*1.14,3.219,z,.185,.046,.80);
}

function wallBay(g,m,s,z,width){
  const panel=group('Recessed lining');
  panel.position.set(s*1.881,0,z);
  panel.rotation.y=-s*Math.PI/2;
  g.add(panel);
  const w=width/2;
  const shape=(a,b,t,c)=>[[-w+a,b+c],[-w+a+c,b],[w-a-c,b],[w-a,b+c],
    [w-a,t-c],[w-a-c,t],[-w+a+c,t],[-w+a,t-c]];
  face(panel,m.charcoal,shape(0,.58,2.58,.19),0,.058);
  face(panel,m.metal,shape(.082,.67,2.49,.145),.06);
  face(panel,m.wall,shape(.133,.725,2.434,.106),.062);
  box(panel,m.bronze,0,.89,.065,width-.41,.054,.024);
  box(panel,m.charcoal,0,2.245,.068,width-.43,.036,.022);
}

// Let both reveals meet the curved banks before they step into the ribs.
function shoulder(g,m,wall,pose,end,dir,r){
  const depth=(u,d)=>end+dir*d+Math.sqrt(r*r-u*u)-r;
  for(const s of [-1,1]){
    const profile=[[1.924,-.054],[1.632,.64],[1.632,.94],[1.874,1.16],[2.032,1.16],[2.032,-.054]];
    const outline=profile.map(([u,d])=>[u*s,depth(u,d)]);
    slab(g,m.bronze,outline,1.826,2.956);
    slab(g,m.metal,outline,.174,.348);
    for(let i=1;i<4;i++)wall(...locate(pose,...outline[i-1]),...locate(pose,...outline[i]),.055);
    box(g,m.ink,s*1.617,1.62,end+dir*.79,.042,.59,.201);
    box(g,m.teal,s*1.59,1.70,end+dir*.79,.022,.246,.074);
  }
  const rib=end+dir*.79;
  arch(g,m.charcoal,rib-.126,.252,1.625,2.63,2.84);
  arch(g,m.metal,rib-dir*.11-.018,.036,1.596,2.59,2.80);
  box(g,m.luminous,0,2.791,rib,.93,.036,.172);
}

export function dressCourt(g,m,wall,pose,length,innerBank,outerBank){
  shoulder(g,m,wall,pose,0,1,innerBank);
  shoulder(g,m,wall,pose,length,-1,outerBank);
  const step=(length-2.36)/4;
  for(let i=1;i<4;i++){
    const z=1.18+i*step;
    arch(g,m.charcoal,z-.145,.29,1.748,2.68,2.89);
    arch(g,m.bronze,z-.136,.046,1.716,2.63,2.85);
    arch(g,m.bronze,z+.090,.046,1.716,2.63,2.85);
    box(g,m.luminous,0,2.835,z,1.20,.052,.206);
    for(const s of [-1,1])wall(...locate(pose,s*1.716,z-.146),...locate(pose,s*1.716,z+.146),.034);
  }
  for(let i=0;i<4;i++){
    const z=1.18+(i+.5)*step;
    for(const s of [-1,1])wallBay(g,m,s,z,step-.36);
    grille(g,m,z);
  }
  for(const s of [-1,1]){
    box(g,m.brass,s*1.43,.001,length/2,.058,.009,length-.13);
    for(const z of [.71,length-.71])box(g,m.cream,s*1.43,.003,z,.142,.010,.305);
  }
}
