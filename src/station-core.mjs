import {loft} from './loft.mjs';
import {arch,buttress,buttresses,cone,cover,drum,joint,ledge,neck,plating,port,ramp,shoulder,skirt} from './station-core-sections.mjs';

const rad = degrees => degrees*Math.PI/180;
const polar = (r,angle,z) => [r*Math.cos(rad(angle)),r*Math.sin(rad(angle)),z];

// Height and downhill slope of the skirt at a radius.
export function skirtAt(r) {
  const i = skirt.findIndex((p,k) => k && r >= p[0]);
  if (i < 1 || r > skirt[0][0]) throw new RangeError('Radius is off the skirt');
  const [[r0,z0],[r1,z1]] = [skirt[i-1],skirt[i]];
  const slope = (z1-z0)/(r1-r0);
  return {z:z0+(r-r0)*slope,slope};
}

// Revolve a closed cross-section into a ring with no end caps. Skip leaves
// quads out so that another surface can fill the same boundary.
function revolve(name, section, {steps = 180, phase = 0, skip = () => false} = {}) {
  const n = section.length;
  const vertices = Array.from({length:steps},(_,s) =>
    section.map(([r,z]) => polar(r,phase+s*360/steps,z))).flat();
  const triangles = [];
  for (let s = 0; s < steps; s++) for (let i = 0; i < n; i++) {
    if (skip(s,i)) continue;
    const a = s*n+i, b = s*n+(i+1)%n, c = (s+1)%steps*n+i, d = (s+1)%steps*n+(i+1)%n;
    triangles.push([a,c,b],[b,c,d]);
  }
  return {name,vertices,triangles};
}

// Pointed at both ends and round at the sides, as on the miniature.
const eye = t => Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**1.6;

// Cut blind window recesses into one conical band of the drum. Each recess owns
// a cell of whole columns, so its rim shares the ring's own vertices.
function pierced(name, section, band, angles) {
  const steps = 180, columns = port.pitch*steps/360, n = section.length;
  const phase = angles[0]-port.pitch/2, column = angle => Math.round((angle-phase)*steps/360);
  const cells = new Set(angles.flatMap(angle =>
    Array.from({length:columns},(_,k) => (column(angle-port.pitch/2)+k)%steps)));
  const ring = revolve(name,section,{steps,phase,skip:(s,i) => i === band && cells.has(s)});
  const {vertices,triangles} = ring, [low,high] = [section[band],section[band+1]];
  const lean = (high[0]-low[0])/(high[1]-low[1]), middle = low[0]+(port.height-low[1])*lean;
  const slant = Math.hypot(1,lean);
  for (const angle of angles) {
    const first = column(angle-port.pitch/2), at = k => (first+k)%steps*n+band;
    const outer = [...Array.from({length:columns+1},(_,k) => [k,0]),
      ...Array.from({length:columns+1},(_,k) => [columns-k,1])].map(([k,top]) => {
      const u = (k-columns/2)*rad(360/steps)*middle, v = ((top ? high : low)[1]-port.height)*slant;
      return {index:at(k)+top,turn:Math.atan2(v,u)};
    });
    const oval = (depth,base) => Array.from({length:port.steps},(_,i) => {
      const t = i*2*Math.PI/port.steps, z = port.height+port.tall*Math.sin(t)/slant;
      const r = low[0]+(z-low[1])*lean-depth;
      vertices.push(polar(r,angle+port.wide*eye(t)/middle*180/Math.PI,z));
      return {index:base+i,turn:Math.atan2(port.tall*Math.sin(t),port.wide*eye(t))};
    });
    const lip = oval(0,vertices.length), floor = oval(port.depth,vertices.length);
    const turned = loop => {
      const start = loop.reduce((best,p,i) => p.turn < loop[best].turn ? i : best,0);
      return [...loop.slice(start),...loop.slice(0,start)];
    };
    const [o,l] = [turned(outer),turned(lip)];
    for (let i = 0, j = 0; i < o.length || j < l.length;) {
      const next = (loop,k) => k < loop.length-1 ? loop[k+1].turn : loop[0].turn+2*Math.PI;
      const [a,b] = [o[i%o.length].index,l[j%l.length].index];
      if (j >= l.length || i < o.length && next(o,i) < next(l,j)) {
        triangles.push([a,o[(i+1)%o.length].index,b]);
        i++;
      } else {
        triangles.push([a,l[(j+1)%l.length].index,b]);
        j++;
      }
    }
    const center = vertices.length;
    vertices.push(polar(middle-port.depth,angle,port.height));
    lip.forEach((p,i) => {
      const q = lip[(i+1)%lip.length], f = floor[i], g = floor[(i+1)%floor.length];
      triangles.push([p.index,q.index,f.index],[q.index,g.index,f.index],[f.index,g.index,center]);
    });
  }
  return ring;
}

// Extrude a radial outline sideways. Ear clipping keeps the concave side open.
function plate(name, outline, angle, width) {
  const n = outline.length, [cos,sin] = [Math.cos(rad(angle)),Math.sin(rad(angle))];
  const vertices = [-1,1].flatMap(side => outline.map(([r,z]) =>
    [r*cos-side*width/2*sin,r*sin+side*width/2*cos,z]));
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const area = outline.reduce((sum,p,i) => sum+cross([0,0],p,outline[(i+1)%n]),0);
  const turn = Math.sign(area), left = outline.map((_,i) => i), triangles = [];
  while (left.length > 2) {
    const k = left.findIndex((_,i) => {
      const ear = [-1,0,1].map(d => left[(i+d+left.length)%left.length]);
      const [a,b,c] = ear.map(j => outline[j]);
      return turn*cross(a,b,c) > 1e-9 && left.every(j => ear.includes(j) ||
        [[a,b],[b,c],[c,a]].some(([p,q]) => turn*cross(p,q,outline[j]) < 0));
    });
    if (k < 0) throw new RangeError('Expected a simple outline');
    const ear = [-1,0,1].map(d => left[(k+d+left.length)%left.length]);
    const [a,b,c] = turn > 0 ? ear : ear.toReversed();
    triangles.push([a,b,c],[a+n,c+n,b+n]);
    left.splice(k,1);
  }
  for (let i = 0; i < n; i++) {
    const [a,b] = turn > 0 ? [i,(i+1)%n] : [(i+1)%n,i];
    triangles.push([a,a+n,b],[b,a+n,b+n]);
  }
  return {name,vertices,triangles};
}

// A strip laid up the skirt. Edges and heights are functions of radius, in
// metres sideways from the angle and upwards from the skirt.
function strip(name, angle, from, to, left, right, low, high) {
  const radii = [from,...skirt.map(p => p[0]).filter(r => r < from-.01 && r > to+.01),to];
  const [x,y] = polar(1,angle,0);
  return loft(name,radii.map(r => {
    const {z} = skirtAt(r);
    return [[left(r),low],[right(r),low],[right(r),high],[left(r),high]].map(([side,up]) =>
      [r*x-side*y,r*y+side*x,z+up]);
  }),true);
}

export const rampHalf = r => ramp.foot+(ramp.top-ramp.foot)*(ramp.from-r)/(ramp.from-ramp.to);
function slattedWay(name, angle) {
  const {from,to,bed,slats,slat,rail,edge} = ramp, inner = r => rampHalf(r)-edge;
  const pitch = (from-to-2)/slats;
  return [
    strip(name+'_bed',angle,from-.2,to+.2,r => -inner(r)-.1,r => inner(r)+.1,-1,bed),
    ...[-1,1].map(side => strip(`${name}_rail_${side < 0 ? 'left' : 'right'}`,angle,from,to,
      r => side < 0 ? -rampHalf(r) : inner(r),r => side < 0 ? -inner(r) : rampHalf(r),-1,rail)),
    ...Array.from({length:slats},(_,i) => strip(`${name}_slat_${i}`,angle,
      from-1-i*pitch,from-1-(i+.74)*pitch,r => -inner(r)-.05,r => inner(r)+.05,-.6,slat))
  ];
}

// Outer plating thins to nothing above the covers, as it does on the miniature.
export const plateRise = r => plating.rise*(r-plating.to)/(plating.from-plating.to);
// Its columns match the shoulder's, so the two surfaces meet along one line.
function sector(name, angle, pitch, gap, radii, heights) {
  return loft(name,radii.map((r,i) => {
    const half = pitch/2-gap/2/r*180/Math.PI, [low,high] = heights(r,i);
    const inside = Array.from({length:pitch+1},(_,k) => Math.ceil(angle-pitch/2)+k)
      .filter(t => t%2 === 0 && Math.abs(t-angle) < half-.1);
    const arc = [angle-half,...inside,angle+half];
    return [...arc.map(t => polar(r,t,low)),...arc.map(t => polar(r,t,high)).reverse()];
  }),true);
}
function skirtPlate(name, angle) {
  const {from,to,gap} = plating;
  const radii = [from,...skirt.map(p => p[0]).filter(r => r < from && r > to),to];
  return sector(name,angle,cover.pitch,gap,radii,r => {
    const {z} = skirtAt(r);
    return [z-1.2,z+plateRise(r)-.02];
  });
}

// A low dome or disc on a sloping surface. Tilt is the surface slope dz/dr.
function boss(name, r, angle, z, slope, rings, steps) {
  const [x,y] = polar(1,angle,0), size = Math.hypot(1,slope);
  const along = [x/size,y/size,slope/size], out = [-slope*x/size,-slope*y/size,1/size];
  if (out[0]*x+out[1]*y < 0) out.forEach((v,i) => { out[i] = -v; });
  const side = [-y,x,0];
  const flip = (side[1]*along[2]-side[2]*along[1])*out[0]+(side[2]*along[0]-side[0]*along[2])*out[1]+
    (side[0]*along[1]-side[1]*along[0])*out[2] < 0;
  return loft(name,rings.map(([wide,tall,rise]) => Array.from({length:steps},(_,i) => {
    const t = i*2*Math.PI/steps, u = wide*Math.cos(t), v = tall*Math.sin(t);
    return [r*x,r*y,z].map((p,k) => p+u*side[k]+v*along[k]+rise*out[k]);
  })),flip);
}

// A thin joint laid along one straight run of a revolved section.
function jointLine(name, angle, [r0,z0], [r1,z1]) {
  const size = Math.hypot(r1-r0,z1-z0), out = [(z1-z0)/size,(r0-r1)/size], [x,y] = polar(1,angle,0);
  return loft(name,[[r0,z0],[r1,z1]].map(([r,z]) => [[-1,-joint.sink],[1,-joint.sink],[1,joint.rise],[-1,joint.rise]].map(([side,up]) => {
    const q = r+up*out[0], w = side*joint.wide/2;
    return [q*x-w*y,q*y+w*x,z+up*out[1]];
  })),true);
}

// Raised work on the foot band, bent round the drum. Points are metres
// sideways and up from the foot of the arch.
const band = (angle,u,v,up) => {
  const [[r0,z0],[r1,z1]] = drum, z = arch.base+v, r = r0+(z-z0)*(r1-r0)/(z1-z0)+up;
  return polar(r,angle+u/r*180/Math.PI,z);
};
function archway(name, angle) {
  const {half,tall,edge,rise,steps} = arch;
  return loft(name,Array.from({length:steps+1},(_,i) => {
    const t = Math.PI*i/steps, c = Math.cos(t), s = Math.sin(t);
    const [inner,outer] = [[(half-edge)*c,(tall-edge)*s],[half*c,tall*s]];
    return [band(angle,...inner,-.5),band(angle,...outer,-.5),band(angle,...outer,rise),band(angle,...inner,rise)];
  }),true);
}
function archEye(name, angle) {
  const [wide,tall] = arch.eye, ring = (scale,up) => Array.from({length:20},(_,i) => {
    const t = i*Math.PI/10;
    return band(angle,scale*wide*Math.cos(t),1.25+scale*tall*Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**1.5,up);
  });
  return loft(name,[ring(1,-.5),ring(1,.12),ring(.6,.42)]);
}

const bays = Array.from({length:buttresses.count},(_,i) => buttresses.offset+i*360/buttresses.count);
const ports = bays.flatMap(angle => Array.from({length:port.perBay},(_,i) => angle+(i+1)*port.pitch));
const covers = Array.from({length:360/cover.pitch},(_,i) => i*cover.pitch+ramp.offset)
  .filter(angle => (angle-ramp.offset)%(360/ramp.count));

export const solids = [
  revolve('shoulder',shoulder),
  pierced('drum',drum,4,ports),
  revolve('neck',neck,{steps:72}),
  revolve('cone',cone,{steps:72}),
  ...bays.flatMap((angle,i) => joint.wall.map((step,k) => jointLine(`joint_wall_${i}_${k}`,angle+step,drum[3],drum[6]))),
  ...Array.from({length:joint.roof},(_,i) => jointLine('joint_roof_'+i,buttresses.offset+(i+.5)*360/joint.roof,drum[10],drum[11])),
  ...ports.flatMap((angle,i) => [archway('arch_'+i,angle),archEye('eye_'+i,angle)]),
  ...bays.map((angle,i) => plate('buttress_'+i,buttress,angle,buttresses.width)),
  ...Array.from({length:ramp.count},(_,i) => slattedWay('ramp_'+i,ramp.offset+i*360/ramp.count)).flat(),
  ...covers.map((angle,i) => skirtPlate('plate_'+i,angle)),
  ...Array.from({length:ledge.count},(_,i) => sector('ledge_'+i,i*360/ledge.count,360/ledge.count,ledge.gap,
    [ledge.from,ledge.to],() => [ledge.height-.8,ledge.height+ledge.rise])),
  ...covers.flatMap((angle,i) => {
    const {z,slope} = skirtAt(cover.radius), {size,rise,socket} = cover, base = z+plateRise(cover.radius);
    return [
      boss('socket_'+i,cover.radius,angle,base,slope,[[socket,socket,-.8],[socket,socket,.12]],32),
      boss('cover_'+i,cover.radius,angle,base,slope,
        [[size,size,-.6],[size,size,.35],[size*.92,size*.92,rise*.5],[size*.7,size*.7,rise*.8],[size*.36,size*.36,rise]],32)
    ];
  })
];

export function stationCoreOBJ() {
  const lines = ['# Station upper core study. Metres, Z up. See LICENSE.md.'];
  let base = 1;
  for (const {name,vertices,triangles} of solids) {
    lines.push('o '+name);
    for (const p of vertices) lines.push('v '+p.map(x => x.toFixed(4)).join(' '));
    for (const t of triangles) lines.push('f '+t.map(i => i+base).join(' '));
    base += vertices.length;
  }
  return lines.join('\n')+'\n';
}
