import {
  Box3, BufferGeometry, CircleGeometry, DoubleSide, Float32BufferAttribute, LatheGeometry, MeshStandardMaterial,
  SphereGeometry, Vector2,
} from 'three';
import { batch, box, group, put } from './parts.js';

const designs = {
  water: {name:'Potable water',diameter:8.2,length:12.3,tone:'teal',size:'8.2 X 12.3 M'},
  nutrient: {name:'Nutrient matrix',diameter:7.6,length:13.2,tone:'amber',size:'7.6 X 13.2 M'},
  medical: {name:'Food and medical',diameter:7,length:7,sphere:true,tone:'teal',size:'DIA 7.0 M'},
  air: {name:'Air reserve',diameter:1.2,length:3.6,compact:true,tone:'teal',size:'1.2 X 3.6 M'},
  largeAir: {name:'Air reserve',diameter:3.1,length:6.8,compact:true,tone:'teal',size:'3.1 X 6.8 M'},
};
const bodyFinish = new MeshStandardMaterial({
  name:'Polysteel vessel shell',color:0x586869,roughness:.61,metalness:.36,side:DoubleSide,
});

const textGeometry = new Map();
const bottom = .22;

function curve(g, mat, profile, steps, height, start, arc) {
  const geometry = new LatheGeometry(profile.map(p => new Vector2(...p)),steps,start,arc).rotateX(Math.PI / 2);
  return put(g,geometry,mat,0,height,0);
}

function cap(g, mat, radius, thickness, x, y, z, steps, side, sideways = false) {
  const geo = new LatheGeometry([
    new Vector2(radius,-thickness/2),new Vector2(radius,thickness/2),new Vector2(0,thickness/2),
  ],steps);
  if (sideways) geo.rotateZ(-side*Math.PI/2);
  else geo.rotateX(side*Math.PI/2);
  return put(g,geo,mat,x,y,z);
}

function badge(g, mat, radius, x, y, z, steps, side, sideways = false) {
  const geo = new CircleGeometry(radius,steps);
  geo.rotateY(sideways?side*Math.PI/2:side<0?Math.PI:0);
  put(g,geo,mat,x,y,z);
}

// Simple single-line lettering keeps the smallest reserve bottles readable.
const glyphs = {
  A:[[0,0,1,4,2,0],[.43,1.58,1.57,1.58]], B:[[0,0,0,4,1.42,4,2,3.40,1.42,2.11,0,2.11],[1.42,2.11,2,1.40,2,.58,1.45,0,0,0]],
  C:[[2,3.43,1.54,4,.48,4,0,3.48,0,.52,.48,0,1.54,0,2,.57]], D:[[0,0,0,4,1.35,4,2,3.24,2,.76,1.35,0,0,0]],
  E:[[2,4,0,4,0,0,2,0],[0,2,1.70,2]], F:[[2,4,0,4,0,0],[0,2,1.67,2]], I:[[1,4,1,0],[.3,4,1.7,4],[.3,0,1.7,0]],
  L:[[0,4,0,0,2,0]], M:[[0,0,0,4,1,1.82,2,4,2,0]], N:[[0,0,0,4,2,0,2,4]], O:[[.43,0,0,.52,0,3.48,.43,4,1.57,4,2,3.48,2,.52,1.57,0,.43,0]],
  P:[[0,0,0,4,1.50,4,2,3.40,2,2.65,1.50,2.10,0,2.10]], R:[[0,0,0,4,1.48,4,2,3.42,2,2.65,1.48,2.13,0,2.13],[1.14,2.13,2,0]],
  T:[[0,4,2,4],[1,4,1,0]], U:[[0,4,0,.58,.48,0,1.52,0,2,.58,2,4]],
  W:[[0,4,.41,0,1,2.05,1.59,0,2,4]], X:[[0,4,2,0],[2,4,0,0]],
  0:[[0,0,0,4,2,4,2,0,0,0]], 1:[[.40,3.28,1,4,1,0],[.36,0,1.74,0]], 2:[[0,3.62,.36,4,1.63,4,2,3.58,2,2.61,0,0,2,0]],
  3:[[0,4,1.72,4,2,3.59,2,.44,1.66,0,0,0],[.54,2,2,2]],
  6:[[1.80,4,.55,4,0,3.30,0,.53,.46,0,1.58,0,2,.48,2,1.66,1.57,2.08,0,2.08]],
  7:[[0,4,2,4,.58,0]], 8:[[.36,2,0,2.38,0,3.59,.38,4,1.62,4,2,3.59,2,2.38,1.62,2,.36,2,0,1.62,0,.42,.38,0,1.62,0,2,.42,2,1.62,1.62,2]],
  '.':[[1,.03,1,.22]],
};

function stamp(g, mat, text, y, width, height, z) {
  if (!textGeometry.has(text)) {
    const positions=[],indices=[];
    const length=2.68*text.length-.68;
    for (const [i,char] of [...text].entries()) for (const path of glyphs[char] ?? []) {
      for (let j=0;j+3<path.length;j+=2) {
        const [u,v,a,b]=path.slice(j,j+4);
        const x=u+i*2.68-length/2,c=a+i*2.68-length/2;
        const dy=b-v,dx=a-u,L=Math.hypot(dx,dy);
        const d=.163*dy/L,e=.163*dx/L,base=positions.length/3;
        positions.push(x+d,v-e-2,0,c+d,b-e-2,0,c-d,b+e-2,0,x-d,v+e-2,0);
        indices.push(base,base+1,base+2,base,base+2,base+3);
      }
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    textGeometry.set(text,{geometry,length});
  }
  const {geometry,length}=textGeometry.get(text);
  const scale=Math.min(width/length,height/4);
  put(g,geometry,mat,0,y,z).scale.set(scale,scale,1);
}

function plate(g, m, design, r, height) {
  const width = design.compact ? Math.min(1.35,r*1.8) : 2.35;
  const tall = design.compact ? Math.min(.40,r*.50) : .605;
  for (const side of design.compact ? [1] : [-1,1]) {
    const plate = group('Vessel identification plate');
    plate.rotation.y = side*Math.PI/2;
    plate.position.set(side*(r+.033),height,0);
    g.add(plate);
    box(plate,m.charcoal,0,0,-.051,width,tall,.164);
    if (!design.compact) {
      for (const s of [-1,1]) box(plate,m.bronze,s*(width/2-.052),0,.034,.094,tall-.079,.024);
      box(plate,m[design.tone],0,-tall*.38,.038,width-.32,.020,.021);
    }
    stamp(plate,m.trim,design.compact?'AIR':design.name.toUpperCase(),tall*.180,width*.80,tall*.22,.036);
    stamp(plate,m.trim,design.size,-tall*.113,width*.77,tall*.158,.036);
  }
}

function horizontalBody(g, r, halfLength, height, steps, compact) {
  const cap = r*(compact?.59:.57), rings = compact?2:4;
  const end = [[r,halfLength-cap]];
  for (let i=1;i<rings;i++) {
    const angle = i*Math.PI/2/rings;
    end.push([r*Math.cos(angle),halfLength-cap+cap*Math.sin(angle)]);
  }
  end.push([0,halfLength]);
  curve(g,bodyFinish,[...end.toReversed().map(([r,z])=>[r,-z]),...end],steps,height);
}

function cradles(g, m, r, halfLength, height, compact) {
  for (const s of [-1,1]) {
    const z = s*halfLength*.515;
    const width = r*(compact?1.26:1.31);
    const d = compact?.26:.57;
    const seat = compact?.241:.131;
    box(g,m.charcoal,0,seat/2,z,width+.10,seat,d+.095);
    if (!compact) {
      for (const q of [-1,1]) {
        const h = bottom+r*.125;
        box(g,m.bronze,q*r*.407,(h+seat)/2,z,r*.306,h-seat,d);
      }
    }
    const a=z-d/2,b=z+d/2;
    curve(g,m.bronze,[[r+.034,a],[r+.048,b]],compact?4:10,height,-.89,1.78);
  }
}

function horizontalDetails(g,m,design,r,l,height,steps) {
  cradles(g,m,r,l,height,design.compact);
  const bandAt = design.compact ? [0] : [-l*.465,l*.465];
  for (const z of bandAt) {
    const w = design.compact?.060:.104;
    curve(g,m.cream,[[r+.046,z-w],[r+.046,z+w]],steps,height);
  }
  for (const s of [-1,1]) {
    const inset=design.compact?.064:.114;
    const tip=l+.017;
    cap(g,m.bronze,r*(design.compact?.221:.143),inset*2,0,height,s*(tip-inset),8,s);
    if (!design.compact) {
      badge(g,m.charcoal,r*.111,0,height,s*(tip+.001),8,s);
      badge(g,m[design.tone],r*.055,0,height,s*(tip+.003),6,s);
    }
  }
  if (!design.compact) {
    const z=l*.315, rr=r*.121;
    for (const s of [-1,1]) {
      cap(g,m.bronze,rr,.162,s*(r+.036),height,z,10,s,true);
      badge(g,m.metal,rr*.745,s*(r+.118),height,z,10,s,true);
      for (const off of [-1,1]) {
        box(g,m.brass,s*(r+.106),height+off*rr*.769,z,.029,.045,.070);
      }
    }
  }
}

function spherical(g,m,r,height) {
  put(g,new SphereGeometry(r,24,12),bodyFinish,0,height,0);
  const join = new LatheGeometry([-.067,.067].map(y=>new Vector2(Math.sqrt(r*r-y*y)+.042,y)),24);
  put(g,join,m.cream,0,height,0);
  for (const z of [-r*.294,r*.294]) {
    box(g,m.charcoal,0,.070,z,r*1.213,.140,.523);
    for (const s of [-1,1]) {
      const x = s*r*.434, y = height-Math.sqrt(r*r-x*x-z*z);
      box(g,m.bronze,x,y/2+.019,z,r*.272,y+.038,.472);
      box(g,m.metal,x,y+.018,z,r*.292,.071,.531);
    }
  }
  for (const s of [-1,1]) {
    cap(g,m.bronze,.43,.170,0,height,s*(r+.031),12,s);
    badge(g,m.metal,.295,0,height,s*(r+.117),10,s);
    box(g,m.charcoal,0,height,s*(r+.119),.395,.060,.023);
  }
}

function collisionOutline(mesh) {
  const positions = [];
  mesh.traverse(part => {
    if (!part.isMesh) return;
    const a = part.geometry.attributes.position;
    for (let i=0;i<a.count;i++) positions.push([a.getX(i),a.getZ(i)]);
  });
  positions.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const chain = points => {
    const result = [];
    for (const p of points) {
      while (result.length>1&&cross(result.at(-2),result.at(-1),p)<=1e-6) result.pop();
      result.push(p);
    }
    return result.slice(0,-1);
  };
  const outline = [...chain(positions),...chain(positions.reverse())];
  return outline.map((p,i)=>[...p,...outline[(i+1)%outline.length],.021]);
}

export function vessel(m,kind) {
  const design=designs[kind];
  const r=design.diameter/2,l=design.length/2,height=bottom+r;
  const g=group(design.name+' vessel');
  if (design.sphere) spherical(g,m,r,height);
  else {
    const steps=design.compact?(kind==='air'?12:16):24;
    horizontalBody(g,r,l,height,steps,design.compact);
    horizontalDetails(g,m,design,r,l,height,steps);
  }
  plate(g,m,design,r,height);
  const mesh=batch(g);
  return {mesh,walls:collisionOutline(mesh),bounds:new Box3().setFromObject(mesh)};
}
