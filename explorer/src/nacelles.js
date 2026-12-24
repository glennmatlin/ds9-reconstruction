import * as T from 'three';
import {batch, box, group, put} from './parts.js';
import {surfaceStrip,surfaceText} from './runabout-markings.js';

// Coordinates are in metres. The p. 144 plan and profile set the visible
// outlines. The cutaway on p. 143 supports the cross-section and detail.
const engineX = 5.83;
const engineSection = [
  [-0.76,0],[0.76,0],[0.94,0.13],[1,0.25],[1,0.29],
  [0.966,0.35],[0.966,0.68],[1,0.73],[1,0.78],[0.94,0.90],
  [0.78,1],[-0.78,1],[-0.94,0.90],[-1,0.78],[-1,0.73],
  [-0.966,0.68],[-0.966,0.35],[-1,0.29],[-1,0.25],[-0.94,0.13],
];
const simpleSection = [
  [-0.74,0],[0.74,0],[0.94,0.12],[1,0.26],[1,0.74],[0.93,0.91],
  [0.76,1],[-0.76,1],[-0.93,0.91],[-1,0.74],[-1,0.26],[-0.94,0.12],
];

const cowling = [
  // z, half-width, bottom, top.
  [-11.51,0.75,0.082,0.954],[-11.40,0.793,0.044,1.02],[-11.09,0.86,0.025,1.075],
  [-10.49,0.973,0.006,1.104],[-10.00,1.02,0,1.12],[0.98,1.02,0,1.12],
  [1.26,1.00,0.024,1.09],[1.49,0.928,0.063,1.045],
];

const wing = [
  // x, leading z, trailing z, bottom, top.
  // The leading shoulder rises over the boarding aperture and retreats
  // behind it before dropping toward the nacelle. The hidden join is inferred.
  [2.9,-7.15,0.17,3.79,4.61],[3.16,-7.11,0.11,3.79,4.59],
  [3.51,-6.80,-0.03,3.78,4.48],[3.82,-6.09,-0.17,3.76,4.23],
  [4.09,-5.25,-0.29,3.72,4.02],[4.42,-5.22,-0.40,3.18,3.78],
  [4.79,-5.19,-0.51,2.54,3.39],[5.13,-5.15,-0.64,1.81,2.77],
  [5.45,-5.10,-0.75,1.10,2.11],[5.73,-5.06,-0.86,1.06,1.59],
  [5.94,-4.98,-0.94,1.09,1.25],
];

const wingSection = [
  [0,0.47],[0.038,0.16],[0.12,0],[0.89,0],[0.966,0.18],[1,0.45],
  [0.98,0.76],[0.89,1],[0.10,1],[0.033,0.77],
];

// Neutral rear photographs and the side drawing locate the rising
// fairing where the wing sweeps aft onto the nacelle casing.
const fairingBase=-.243;
const fairingRows=[
  [-9.47,5.67,5.87,-.21],[-9.20,5.58,5.92,-.03],[-8.74,5.47,5.94,.30],
  [-7.67,5.32,5.94,.71],[-6.80,5.22,5.94,.89],[-5.04,5.09,5.94,.955],
  [-4.75,5.09,5.94,1.01],
];
const fairingSection=[
  [0,0],[1,0],[1,.14],[.92,.32],[.35,.94],[.25,1],[.09,.82],[0,.26]
];

function makeMesh(g, m, name, pos, indices) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const part = put(g,geo,m);
  part.name = name;
  return part;
}

function namedBox(g,m,name,...args) {
  const part = box(g,m,...args);
  part.name=name;
  return part;
}

function loft(g,m,name,profile,section,point,reverse=false) {
  const positions=profile.flatMap(station=>section.flatMap(([u,v])=>point(station,u,v)));
  const indices=[];
  const push=(a,b,c,flip=false)=>indices.push(...(flip!==reverse?[a,c,b]:[a,b,c]));
  const n=section.length;
  for(let j=1;j<profile.length;j++) {
    for(let i=0;i<n;i++) {
      const a=(j-1)*n+i, b=(j-1)*n+(i+1)%n;
      push(a,b,a+n);
      push(b,b+n,a+n);
    }
  }
  const outline=section.map(([u,v])=>new T.Vector2(u,v));
  const caps=T.ShapeUtils.triangulateShape(outline,[]);
  for(const [j,start] of [[0,true],[profile.length-1,false]]) {
    const offset=positions.length/3;
    positions.push(...positions.slice(j*n*3,(j+1)*n*3));
    for(const [a,b,c] of caps) {
      const [p,q,r]=[outline[a],outline[b],outline[c]];
      const ccw=(q.x-p.x)*(r.y-p.y)>(q.y-p.y)*(r.x-p.x);
      push(offset+a,offset+b,offset+c,ccw===start);
    }
  }
  return makeMesh(g,m,name,positions,indices);
}

function interpolated(rows, x) {
  const j=Math.max(1,rows.findIndex(row=>row[0]>=x));
  const a=rows[j-1], b=rows[j];
  const k=(x-a[0])/(b[0]-a[0]);
  return a.map((v,i)=>T.MathUtils.lerp(v,b[i],k));
}

function engineTube(g,m,name,profile,section=simpleSection) {
  return loft(g,m,name,profile,section,([z,width,bottom,top],u,v)=>(
    [engineX+u*width,T.MathUtils.lerp(bottom,top,v),z]
  ));
}

function engineTop(g,m,name,z0,z1,u0,u1,relief) {
  const z=[z0,...cowling.map(row=>row[0]).filter(v=>v>z0&&v<z1),z1];
  const pos=z.flatMap(k=>{
    const [,span,,top]=interpolated(cowling,k);
    return [engineX+span*u0,top+relief,k,engineX+span*u1,top+relief,k];
  });
  const ind=[];
  for(let j=2;j<z.length*2;j+=2) ind.push(j-2,j,j-1,j-1,j,j+1);
  makeMesh(g,m,name,pos,ind);
}

function engine(g,m) {
  engineTube(g,m.enamel,'Warp nacelle outer casing',cowling,engineSection);
  engineTube(g,m.cool,'Stern end plate',[
    [-11.545,0.726,0.122,0.941],[-11.488,0.744,0.109,0.954],
  ]);
  engineTube(g,m.collar,'Collector interface band',[
    [1.27,0.985,0.059,1.076],[1.51,0.946,0.085,1.054],[1.59,0.884,0.109,1.018],
  ]);
  engineTube(g,m.rust,'Bussard collector insulation band',[
    [1.514,0.931,0.103,1.026],[1.595,0.912,0.109,1.015],[1.673,0.899,0.118,1.007],
  ]);
  engineTube(g,m.orange,'Rounded orange collector lens',[
    [1.612,0.867,0.126,1.002],[1.762,0.865,0.132,0.996],
    [1.918,0.798,0.167,0.959],[2.045,0.687,0.218,0.916],
    [2.135,0.527,0.259,0.872],[2.183,0.339,0.294,0.838],
  ]);
  engineTube(g,m.enamel,'Light alloy collector crown',[
    [1.38,0.79,0.716,1.106],[1.56,0.73,0.759,1.099],
    [1.66,0.61,0.803,1.077],[1.70,0.50,0.85,1.043],
  ]);

  for(const side of [-1,1]) {
    const edge=(outside)=>engineX+side*outside;
    namedBox(g,m.cool,'Field slot perimeter',edge(0.985),0.568,-3.78,0.022,0.362,9.70);
    namedBox(g,m.glassDark,'Recessed field slot',edge(1.001),0.570,-3.77,0.019,0.295,9.48);
    namedBox(g,side===1?m.rust:m.metal,'Induction grille',edge(1.007),0.569,-3.77,0.016,0.236,9.35);
    for(let j=0;j<35;j++) {
      const z=-8.33+j*0.261;
      namedBox(g,m.charcoal,'Cooling slot baffle',edge(1.010),0.568,z,0.015,0.223,0.023);
    }
    for(const [y,finish] of [[0.538,m.cool],[0.586,m.azul],[0.626,m.cool]]) {
      namedBox(g,finish,'Slotted field rail',edge(1.014),y,-3.78,0.011,0.017,9.28);
    }
    for(const z of [-9.30,-8.86,-1.92,0.93]) {
      namedBox(g,m.cool,'Upper mechanical seam',edge(0.991),0.833,z,0.022,0.117,0.025);
    }
    for(const z of [-9.20,-0.27,0.91]) {
      namedBox(g,m.brass,'Field slot calibration plate',edge(1.00),0.819,z,0.019,0.042,0.13);
    }
    namedBox(g,m.orange,'Small collector status lens',edge(0.927),0.60,1.515,0.035,0.139,0.12);
  }

  engineTop(g,m.cool,'Dorsal nacelle panel frame',-10.40,1.20,-0.64,0.67,0.003);
  engineTop(g,m.enamel,'Dorsal nacelle skin inset',-10.34,1.14,-0.607,0.63,0.0055);
  for(const z of [-10.72,-9.27,-7.82,-6.26,-4.26,-2.09,-0.28,0.70]) {
    engineTop(g,m.cool,'Machined nacelle transverse joint',z,z+0.023,-0.68,0.72,0.008);
  }
  engineTop(g,m.cool,'Nacelle long inboard seam',-10.25,0.94,-0.64,-0.604,0.009);
  engineTop(g,m.cool,'Nacelle long outboard seam',-10.25,0.94,0.631,0.663,0.009);
  for(const z of [-9.89,-9.49,-2.15,-1.76,0.02,0.47]) {
    engineTop(g,m.metal,'Maintenance panel locating pin',z,z+0.068,0.44,0.508,0.012);
  }

}

function fairingSurface(carrier){
  // Both instances use the same local positive-X casting before the
  // port nacelle is reflected. Project every decal vertex onto its
  // actual triangulated outer face.
  const mesh=new T.Mesh(carrier.geometry,carrier.material),ray=new T.Raycaster();
  mesh.updateMatrixWorld(true);
  return (y,z,relief)=>{
    ray.set(new T.Vector3(6.85,z+1.35,y-.09),new T.Vector3(-1,0,0));
    const [hit]=ray.intersectObject(mesh);
    if(!hit)throw Error('Fairing marking misses its exterior seat');
    return [hit.point.x+relief,z+1.35,y-.09];
  };
}

function fairing(g,m){
  const carrier=loft(g,m.enamel,'Swept wing to nacelle fairing',fairingRows,fairingSection,
    ([y,inner,outer,crown],u,v)=>[T.MathUtils.lerp(inner,outer,u),
      T.MathUtils.lerp(fairingBase,crown,v)+1.35,y-.09]);
  const surface=fairingSurface(carrier);
  surfaceStrip(g,m.cool,'Fairing ribbed trim course',-8.72,-5.10,.014,.086,surface,42);
  for(let i=0;i<32;i++){
    const y=-8.64+i*.109;
    surfaceStrip(g,m.metal,'Cross rib on fairing',y,y+.041,.022,.078,surface);
  }
}

function fairingRegistration(g,m,direction){
  const surface=fairingSurface(g.getObjectByName('Swept wing to nacelle fairing'));
  surfaceText(g,m.registry,'Fairing registry NCC-72452','NCC-72452',2.28,.173,
    (u,v,depth)=>surface(-6.37+direction*u,.388+v,depth));
}

function wingSkin(g,m,name,bounds,raise=0.005) {
  const pos=[], indices=[];
  const stations=[];
  for(let j=1;j<bounds.length;j++) {
    const a=bounds[j-1], b=bounds[j], cuts=Math.ceil((b[0]-a[0])/0.088);
    const knots=wing.map(station=>station[0]).filter(v=>v>a[0]&&v<b[0]);
    const u=Array.from({length:cuts},(_,k)=>T.MathUtils.lerp(a[0],b[0],k/cuts));
    for(const x of [...new Set([...u,...knots])].sort((p,q)=>p-q)) {
      const t=(x-a[0])/(b[0]-a[0]);
      stations.push([x,T.MathUtils.lerp(a[1],b[1],t),T.MathUtils.lerp(a[2],b[2],t)]);
    }
  }
  stations.push(bounds.at(-1));
  for(const [x,f1,f2] of stations) {
    const [,front,back,,top]=interpolated(wing,x);
    pos.push(x,top+raise,T.MathUtils.lerp(front,back,f1),x,top+raise,T.MathUtils.lerp(front,back,f2));
  }
  for(let j=2;j<stations.length*2;j+=2) indices.push(j-2,j-1,j,j-1,j+1,j);
  makeMesh(g,m,name,pos,indices);
}

function impulsePanel(g,m) {
  const shell=[
    [3.47,1.30],[5.27,1.30],[5.39,1.40],[5.13,1.85],
    [4.79,2.58],[4.42,3.22],[4.09,3.76],[3.84,3.81],[3.47,3.83],
  ];
  const bezel=[
    [3.47,1.30],[5.27,1.30],[5.39,1.40],[5.13,1.85],
    [4.79,2.58],[4.41,2.87],[3.65,3.22],[3.47,3.16],
  ];
  const panes=[
    [[3.61,1.64],[4.51,2.39],[4.19,2.75],[3.66,3.04],[3.61,2.98]],
    [[3.73,1.44],[5.18,1.44],[4.90,1.88],[4.62,2.29]],
  ];
  const path=points=>points.map(([x,y])=>new T.Vector2(x,y));
  const casework=(name,material,outline,depth,offset,holes=[])=>{
    const shape=new T.Shape(path(outline));
    shape.holes=holes.map(hole=>new T.Path(path(hole)));
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
    const position=geo.attributes.position;
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i);
      const edge=interpolated(wing,x)[2];
      position.setZ(i,edge+0.065+offset+position.getZ(i));
    }
    geo.computeVertexNormals();
    put(g,geo,material).name=name;
  };

  // Two recessed cells sit under the forward arch in both unlit views.
  casework('Impulse housing',m.cool,shell,0.55,-0.64);
  casework('Impulse bezel and diagonal mullion',m.enamel,bezel,0.11,-0.11,panes);
  for(const pane of panes)casework('Recessed amber impulse diffuser',m.bronze,pane,0.085,-0.11);
}

function support(g,m) {
  loft(g,m.enamel,'Down-curving nacelle support',wing,wingSection,([x,a,b,low,high],u,v)=>(
    [x,T.MathUtils.lerp(low,high,v),T.MathUtils.lerp(a,b,u)]
  ),true);
  impulsePanel(g,m);
  const paint=(name,bounds,mat,offset)=>wingSkin(g,mat,name,bounds,offset);
  paint('Dark channel along leading shoulder',[
    [2.92,0.121,0.208],[3.56,0.127,0.197],[4.11,0.136,0.222],
    [4.66,0.138,0.228],[5.77,0.129,0.218],[5.93,0.149,0.217],
  ],m.cool,0.003);
  paint('Light leading shoulder closure',[
    [2.92,0.142,0.168],[3.56,0.145,0.170],[4.11,0.155,0.181],
    [4.66,0.158,0.181],[5.77,0.149,0.172],[5.93,0.161,0.181],
  ],m.metal,0.006);
  paint('Glazed power-transfer trunk',[
    [2.94,0.62,0.755],[3.28,0.612,0.787],[4.42,0.613,0.783],
    [5.30,0.604,0.790],[5.78,0.612,0.768],
  ],m.cool,0.004);
  paint('Darker power-transfer trunk glazing',[
    [2.98,0.653,0.726],[3.27,0.634,0.769],[4.42,0.639,0.756],
    [5.30,0.638,0.766],[5.72,0.639,0.746],
  ],m.glassDark,0.007);
  paint('Cool inner field in power-transfer trunk',[
    [3.11,0.668,0.702],[3.33,0.658,0.720],[4.72,0.659,0.724],[5.64,0.656,0.708],
  ],m.cool,0.009);
  for(const x of [3.06,3.365,3.705,4.005,4.348,4.66,4.995,5.324,5.635]) {
    paint('Crossmember on power-transfer channel',[[x,0.628,0.788],[x+0.028,0.628,0.788]],
      m.metal,0.012);
  }

  for(const [a,b,finish] of [[2.96,3.50,m.cool],[3.565,4.06,m.metal],[4.165,4.865,m.cool],[4.963,5.60,m.metal]]) {
    paint('Recessed service panel frame',[
      [a,0.33,0.521],[a+0.08,0.303,0.555],[b-0.078,0.303,0.555],[b,0.33,0.521],
    ],m.charcoal,0.004);
    paint('Beveled service panel skin',[
      [a+0.027,0.339,0.51],[a+0.09,0.319,0.539],[b-0.09,0.319,0.539],[b-0.03,0.339,0.51],
    ],finish,0.007);
    for(const f of [0.365,0.407,0.456]) {
      paint('Service panel vent slot',[[a+0.115,f,f+0.016],[b-0.112,f,f+0.016]],m.charcoal,0.010);
    }
  }
  paint('Leading margin bond line',[[2.94,0.837,0.851],[5.77,0.842,0.855],[5.93,0.833,0.849]],
    m.cool,0.004);

  // Keep the small layered inserts on the arched face above the two cells.
  const corner = (x,v,relief) => {
    const [,front,behind,low,high]=interpolated(wing,x);
    const k=v<=0.45?T.MathUtils.lerp(0.966,1,(v-0.18)/0.27):T.MathUtils.lerp(1,0.98,(v-0.45)/0.31);
    return [x,T.MathUtils.lerp(low,high,v),T.MathUtils.lerp(front,behind,k)+relief];
  };
  const archSkin=(material,name,x1,x2,min,max,relief)=>{
    const x=[x1,...wing.map(row=>row[0]).filter(v=>v>x1&&v<x2),x2];
    const dividers=[min,0.45,max];
    const pos=x.flatMap(u=>dividers.flatMap(v=>corner(u,v,relief)));
    const indices=[];
    for(let i=3;i<pos.length/3;i+=3) {
      for(let j=0;j<2;j++) {
        const a=i+j-3, b=i+j;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
    makeMesh(g,material,name,pos,indices);
  };
  for(const [x1,x2] of [[3.38,3.81],[3.84,4.08],[4.37,4.70],[4.73,5.02],[5.03,5.31]]) {
    archSkin(m.cool,'Arch shoulder insert',x1,x2,0.24,0.70,0.005);
    archSkin(m.bronze,'Amber-tinted arch shoulder panel',x1+0.018,x2-0.018,0.29,0.65,0.015);
  }
}

// The original nacelle loft runs aft to bow. Register its two swept
// roots against the cabin once, before the browser and film share the mesh.
function seatOnHull(geometry) {
  const {position,normal}=geometry.attributes;
  const indices=geometry.index.array;
  const n=new T.Vector3();
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),z=-position.getZ(i)-0.09;
    const side=Math.sign(x);
    const span=0.17+0.106*T.MathUtils.clamp(z,0,7.5);
    const t=T.MathUtils.clamp((4.35-Math.abs(x))/1.45,0,1);
    const blend=t*t*(3-2*t);
    position.setXYZ(i,x-side*blend*span,position.getY(i),z);

    // Carry the original shading over the taper with its inverse transpose.
    n.fromBufferAttribute(normal,i);
    n.x/=1+6*t*(1-t)*span/1.45;
    n.z=(z>0&&z<7.5?side*blend*0.106*n.x:0)-n.z;
    n.normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  for(let i=0;i<indices.length;i+=3) {
    [indices[i],indices[i+2]]=[indices[i+2],indices[i]];
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

export function nacelleHalf(m){
  const right = group('Starboard nacelle and pylons');
  engine(right,m);
  support(right,m);
  fairing(right,m);
  return right;
}

export function nacelles(m) {
  const root = group('Danube-class warp nacelles');
  const right=nacelleHalf(m);
  const left=right.clone();
  left.scale.x=-1;
  left.name='Port nacelle and pylons';
  fairingRegistration(right,m,1);
  fairingRegistration(left,m,-1);
  root.add(right,left);
  const engines=batch(root);
  for(const mesh of engines.children)seatOnHull(mesh.geometry);
  engines.userData.nacelleLayout='bow-collectors-v1';
  return engines;
}
