import * as THREE from 'three';
import {openTransferSeat} from './passages.js';
import {deck,doorX} from './ring-layout.js';
import {secondaryPorts,socketFront} from './port-layout.js';
import {primaryCollar,collarMount} from './docking-collar.js';
import {primary as mainPort} from './primary-plan.js';
import {cargoFourSite} from './freight-plan.js';
import {flare,outerBed,outerPockets} from './rim-bevel.js';
import {dorsalBed,dorsalCrown,dorsalLouvres,dorsalPockets} from './rim-dorsal.js';
import {rimHousings} from './rim-housings.js';
import {auxiliaryHardware} from './auxiliary-berths.js';
import {smallSocket} from './dock-sockets.js';
import {ventralSites} from './ventral-plan.js';
import {crossesEscapeBank,fitDockingEscape} from './docking-escape.js';

// The radial sections and local modules are adjustable reconstructions.
const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const PRIMARY_ANGLES = [0, 120, 240];
const PHOTO_RECESS_SECTOR = 2;
const PHOTO_DORSAL_DEPTH = .57;
// The exterior uses atan2(z,x). The walking poses rotate local +X about
// +Y, so a positive interior angle points toward negative world Z.
const sockets=secondaryPorts.map(({theta,end})=>[(360-theta)%360,end]);
const lockHeight=deck+1.36;

const BOX = new THREE.BoxGeometry();
// Each inset ends inside its backing plate. Retain the exposed front
// and all four returns. The angle of a block makes local X radial.
function insetBox(hiddenNormal){
  const geo=new THREE.BoxGeometry();
  const index=geo.index.array,n=geo.attributes.normal;
  geo.setIndex(Array.from(index).filter(i=>n.getX(i)!==hiddenNormal));
  geo.clearGroups();
  return geo;
}
const innerBlock=insetBox(1),outerBlock=insetBox(-1);
const AXIS_Y = new THREE.Vector3(0, 1, 0);

function polar(angle, radius, y) {
  return new THREE.Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle));
}

// The shoulder inside the primary stops stays in place. Farther along
// each sector the belt widens to the armour edge on the registered plan.
// Leave all three machinery beds and the inner pressure surface unchanged.
function rimRadius(parent,angle,r,projection=9.25){
  if(!parent.userData.rim||r<=704.5)return r;
  const step=TAU/3,distance=Math.abs(angle-Math.round(angle/step)*step);
  const clear=THREE.MathUtils.smoothstep(distance,6.6*DEG,9.2*DEG);
  return r+projection*clear*THREE.MathUtils.smoothstep(r,704.5,709.5);
}

function subgroup(parent, name) {
  const group = new THREE.Group();
  group.name = name;
  parent.add(group);
  return group;
}

function surface(parent, vertices, indices, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(
    vertices.flatMap(point => point.toArray()),
    3,
  ));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// A counterclockwise section in radial/vertical coordinates. Each strip
// has its own normals so the alloy changes plane at each bevel.
function sweep(parent, start, end, profile, material, steps, closed = false, buried = []) {
  const vertices = [];
  const triangles = [];
  const sectionAt=(row,angle)=>{
    const [r,y,projection]=typeof row==='function'?row(angle):row;
    return [rimRadius(parent,angle,r,projection),y];
  };
  const point=(angle,row)=>polar(angle,...sectionAt(row,angle));
  for (let side = 0; side < profile.length; side += 1) {
    const partial=typeof buried==='function';
    if(!partial&&buried.includes(side))continue;
    const a = profile[side];
    const b = profile[(side + 1) % profile.length];
    const strip = vertices.length;
    for (let i = 0; i <= steps; i += 1) {
      const angle = start + (end - start) * i / steps;
      vertices.push(point(angle,a),point(angle,b));
      if (i < steps && !(partial && buried(side,i))) {
        const v = strip + i * 2;
        triangles.push(v, v + 1, v + 3, v, v + 3, v + 2);
      }
    }
  }
  if (!closed) {
    for (const [angle, entry] of [[start, true], [end, false]]) {
      const section=profile.map(row=>new THREE.Vector2(...sectionAt(row,angle)));
      const capTriangles=THREE.ShapeUtils.triangulateShape(section,[]);
      const base = vertices.length;
      vertices.push(...profile.map(p=>point(angle,p)));
      for (const [a, b, c] of capTriangles) {
        triangles.push(base + a, base + (entry ? c : b), base + (entry ? b : c));
      }
    }
  }
  return surface(parent, vertices, triangles, material);
}

function channel(parent, start, end, inner, outer, bottom, top, material, steps, buried=[]) {
  return sweep(parent, start, end, [[inner, bottom], [outer, bottom], [outer, top], [inner, top]],
    material, steps, false, buried);
}

function block(parent, angle, radius, y, depth, height, width, material, tangential = 0) {
  const mesh = new THREE.Mesh(radius<640?innerBlock:outerBlock, material);
  mesh.position.copy(polar(angle,rimRadius(parent,angle,radius),y));
  mesh.position.add(new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(tangential));
  mesh.rotation.y = -angle;
  mesh.scale.set(depth, height, width);
  parent.add(mesh);
  return mesh;
}

function strut(parent, from, to, width, material) {
  const delta = to.clone().sub(from);
  const mesh = new THREE.Mesh(BOX, material);
  mesh.position.copy(from).addScaledVector(delta, 0.5);
  mesh.quaternion.setFromUnitVectors(AXIS_Y, delta.clone().normalize());
  mesh.scale.set(width, delta.length(), width);
  parent.add(mesh);
}

function addDockingConnection(parent, materials, degrees, end, primary, ringSections, previewArches=false, hingeOptions={}) {
  const angle=degrees*DEG;
  const name=primary?'Primary docking port':'Auxiliary docking port';
  const dock=subgroup(parent,name+' '+degrees+'°');
  const faceRadius=primary?mainPort.face:socketFront;
  dock.userData.connection={
    bearingDegrees:degrees,faceRadiusMetres:faceRadius,elevationMetres:lockHeight,
    evidence:primary?'recessed quay fitted to the dorsal and ventral plans':'registered recess with fitted return castings',
  };
  const span=primary?.035:.024;
  const base=primary?654.65:655;
  const nose=end+(primary?.53:.49);
  const shoulder=[
    [base,-15],[nose-11,-16],[nose-1.2,-10],[nose,-4.8],
    [nose,6.5],[nose-5,13],[nose-13,17],[base,19],
  ];
  const support=sweep(dock,angle-span,angle+span,shoulder,materials.hull,8);
  if(primary)openTransferSeat(support.geometry,angle);
  for(const offset of [-span*.81,span*.81]){
    sweep(dock,angle+offset-.004,angle+offset+.004,[
      [base+1,-18],[nose-6,-16],[nose-4,-11],
      [nose-4,11],[nose-8,15],[base+1,23],
    ],materials.light,3);
  }
  if(primary){
    primaryCollar(dock,materials,angle,faceRadius,lockHeight,previewArches);
    collarMount(dock,materials,angle,faceRadius,lockHeight,ringSections,hingeOptions);
  }else smallSocket(dock,materials,angle,end,lockHeight);
}

// The dorsal and ventral machinery beds are part of the continuous hull.
// The two mouth edges use the same chords as sweep(), including points
// between stations, so a sloping return never floats above the skin.
const steps = 24, low = .082, high = .918;
// The long tapered opening sits apart from the broader gold pockets on the outer bevel.
// Keep this shallower course on the existing R664–680 pressure surface.
const ventralShoulder = r => -28+(r-664)*2.2/16;
const innerVentral = [665.6,ventralShoulder(665.6),678.35,ventralShoulder(678.35),3.05];
function bed(upper) {
  const drop=upper?2.23:4.18,edge=upper?.978:high;
  const slope=upper?dorsalBed:outerBed;
  const row=(u,d=0)=>angle=>slope(angle,u,d);
  const profile=[row(0),row(low),row(low,drop),row(edge,drop),row(edge),row(1)];
  if(upper)profile.reverse();
  return {profile,drop,edge,slope};
}

function machines(parent,m,theta,index,upper,fitRecesses) {
  const {drop,edge,slope}=bed(upper);
  const photographed=fitRecesses&&index===PHOTO_RECESS_SECTOR;
  const depthScale=photographed&&upper?PHOTO_DORSAL_DEPTH:1;
  function point(t,v,d){
    const step=Math.min(steps-1,Math.floor(t*steps)),u=low+(edge-low)*v;
    const at=k=>{
      const angle=theta(k/steps);
      return polar(angle,...slope(angle,u,d*depthScale));
    };
    return at(step).lerp(at(step+1),t*steps-step);
  }
  const cut=upper?dorsalPockets:outerPockets;
  // Keep the slot span and both adjoining hull courses. Only the local casting
  // pattern and the dorsal cavity depth are supported by this photograph.
  cut(parent,m,photographed?index-1:index,steps,point,drop);
}

const [x0,y0,x1,y1,recess]=innerVentral;
const innerPoint=(u,d=0)=>[x0+(x1-x0)*u,y0+(y1-y0)*u+d];
const innerProfile=[innerPoint(0),innerPoint(low),innerPoint(low,recess),
  innerPoint(high,recess),innerPoint(high),innerPoint(1)];
function innerMachines(parent,m,theta,bays,index) {
  const face=-1,drop=recess;
  const section=subgroup(parent,'Inboard ventral recesses');
  function at(t,u,d=0) {
    const a = Math.floor(t*steps)/steps, p = innerPoint(u,d);
    return polar(theta(a),...p).lerp(polar(theta(a+1/steps),...p),(t-a)*steps);
  }
  function ribbon(root,fn,gn,n,mat,normal=face) {
    const vertices=[],indices=[];
    for(let i=0;i<=n;i++) {
      vertices.push(fn(i/n),gn(i/n));
      const j=i*2;
      if(i<n) indices.push(...(normal>0
        ? [j,j+2,j+3,j,j+3,j+1] : [j,j+3,j+2,j,j+1,j+3]));
    }
    return surface(root,vertices,indices,mat);
  }
  function band(root,l,r,inner,outer,d,material,divisions) {
    return ribbon(root,t=>at(l[0]+t*(r[0]-l[0]),inner,d),
      t=>at(l[1]+t*(r[1]-l[1]),outer,d),divisions,material);
  }
  function cover(l,r) {
    // A triangle fan that walks each edge separately preserves every
    // original chord even when a diagonal jamb changes the interval count.
    const vertices=[],indices=[];
    for(const k of [0,1]){
      const end=r[k],start=l[k];
      const points=[start];
      for(let j=Math.floor(start*steps)+1;j<end*steps;j++)points.push(j/steps);
      points.push(end);
      for(let i=0;i<points.length;i++){
        const u=i/(points.length-1);
        vertices.push({v:at(points[i],k===0?low:high),u,k});
      }
    }
    const offset=vertices.findIndex(q=>q.k===1);
    let i=0,j=offset;
    while(i<offset-1||j<vertices.length-1) {
      const advance=j===vertices.length-1||(i<offset-1&&vertices[i+1].u<=vertices[j+1].u);
      const next=advance?i+1:j+1;
      indices.push(...(face>0?[i,next,j]:[i,j,next]));
      if(advance)i++;else j++;
    }
    surface(section,vertices.map(v=>v.v),indices,m.hull);
  }
  let last=[0,0];
  for(const [i,[start,end]] of bays.entries()){
    const direction=(i+index)%2===0?face:-face;
    const width=end-start;
    const left=[start,start+width*(direction>0?.49:.065)];
    const right=[end,end-width*(direction>0?.065:.49)];
    const g=subgroup(section,'Open bay '+(i+1));
    cover(last,left);
    last=right;
    const a=u=>THREE.MathUtils.lerp(...left,(u-low)/(high-low));
    const b=u=>THREE.MathUtils.lerp(...right,(u-low)/(high-low));
    const pos=(t,u,lift=0)=>at(a(u)+t*(b(u)-a(u)),u,drop-lift);
    for(const [edge,sign] of [[a,1],[b,-1]]){
      const wall=t=>low+(high-low)*t;
      const corner = at(edge(low),low),far=at(edge(high),high);
      ribbon(g,t=>corner.clone().lerp(far,t),t=>at(edge(wall(t)),wall(t),drop),3,m.dark,-sign*face);
      strut(g,at(edge(low),low,-.15),at(edge(high),high,-.15),.87,m.light);
    }
    const n=Math.ceil(width*steps)+1;
    const u0=low+.016,u1=high-.016;
    band(g,[a(u0),a(u1)],[b(u0),b(u1)],u0,u1,drop-.29,m.bronze,n).name=
      'Inboard machinery tray';
    const count=Math.max(3,Math.round(width*14));
    for(let j=0;j<count;j++){
      const p=(j+.10)/count,q=(j+.92)/count;
      strut(g,pos(p,.155,1.68),pos(p,.845,1.68),.72,m.dark);
      strut(g,pos(p,.19,1.05),pos(q,.802,1.05),.66,m.gold);
      const center=.41+(j%3)*.14;
      ribbon(g,t=>pos(p+(q-p)*t,center-.075,.61),t=>pos(p+(q-p)*t,center+.075,.61),2,m.gold);
      for(const u of [.205,.255,.305]){
        ribbon(g,t=>pos(p+(.19+.34*t)*(q-p),u,.62),
          t=>pos(p+(.19+.34*t)*(q-p),u+.025,.62),1,m.dark);
      }
    }
  }
  cover(last,[1,1]);
}

// These bands reserve the actual pod transfer trunks and the pylon-root
// shoulder at the three major junctions. Keep the angular interruptions as
// solid pressure-shell plating rather than filling the slots with covers.
const lowerKeepouts = [
  ...ventralSites.map(({theta})=>[(360-theta)%360,1.4]),
  ...[...PRIMARY_ANGLES,360].map(theta=>[theta,5.35]),
];
function inboardBays(a,b) {
  const width=b-a;
  let spans=[[.092,.582],[.659,.911]];
  for(const [bearing,half] of lowerKeepouts){
    const lo=((bearing-half)*DEG-a)/width,hi=((bearing+half)*DEG-a)/width;
    spans=spans.flatMap(([l,r])=>hi<=l||lo>=r?[[l,r]]:[[l,lo],[hi,r]].filter(([x,y])=>y>x));
  }
  return spans.filter(([l,r])=>(r-l)*width>=2.6*DEG);
}

// Draw the material around the quay into the base of the recessed port.
// Both sides of every mesh chord use the same radial displacement, so
// the edges of the vents and the surrounding plates stay joined.
function recessQuay(shell){
  shell.updateWorldMatrix(true,true);
  const vertex=new THREE.Vector3();
  shell.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry,matrixWorld}=mesh,coords=geometry.attributes.position;
    const inverse=matrixWorld.clone().invert();
    const mapped=[];
    for(let i=0;i<coords.count;i++){
      vertex.fromBufferAttribute(coords,i).applyMatrix4(matrixWorld);
      const distance=Math.hypot(vertex.x,vertex.z);
      if(distance<=666)continue;
      const angle=Math.atan2(vertex.z,vertex.x),step=TAU/3;
      const fromAxis=Math.abs(angle-Math.round(angle/step)*step);
      const run=THREE.MathUtils.smoothstep(fromAxis,4.45*DEG,6.77*DEG);
      if(run>=1)continue;
      // The recessed quay ends above the lower equipment trays and below
      // the ventilation sill. Keep both shelves on their original skin.
      const lower=THREE.MathUtils.smoothstep(vertex.y,-23,-18);
      const upper=1-THREE.MathUtils.smoothstep(vertex.y,20.8,26);
      const weight=(1-run)*lower*upper;
      if(weight<=0)continue;
      const fitted=distance-.854*(distance-666)*weight;
      vertex.x*=fitted/distance;
      vertex.z*=fitted/distance;
      mapped.push([i,...vertex.applyMatrix4(inverse).toArray()]);
    }
    if(!mapped.length)return;
    const fitted=geometry.clone(),points=fitted.attributes.position;
    for(const [i,x,y,z] of mapped)points.setXYZ(i,x,y,z);
    fitted.boundingBox=null;
    fitted.boundingSphere=null;
    fitted.computeVertexNormals();
    mesh.geometry=fitted;
  });
}

function addHullModule(parent, materials, index, a, b, fitRecesses, fitCrown, previewGrilles, mirrorLids) {
  const crest=fitCrown?dorsalCrown:(_,height)=>height;
  const shell = subgroup(parent, 'Docking ring hull section ' + (index + 1));
  shell.userData.rim=true;
  const span = b - a;
  const theta = fraction => a + fraction * span;
  sweep(shell, a, b, [
    [636, -14], [644, -23], [664, -28], ...innerProfile, ...bed(false).profile,
    // Set the vertical belt behind the projecting grille castings.
    angle=>[709.5,-10+5.8*flare(angle),5.5], [710, 9.45, 5.45], ...bed(true).profile,
    angle=>[658,crest(angle,32)],angle=>[642,crest(angle,28.7)], [636, 19],
  ], materials.hull, steps);

  // The first bead enters solid hull along its bottom and outer faces.
  // The narrow underside bead ends inside the wider dark one.
  for (const [p1, p2, r1, r2, y1, y2, material, buried] of [
    [0.05, 0.95, 639, 643.4, 18, 26.8, materials.light, [0,1]],
    [0.03, 0.97, 651, 665.2, -29.2, -26, materials.dark],
    [0.06, 0.94, 660, 663.8, -29.7, -28.1, materials.light, [2]],
  ]) {
    // Trim chords stay within 0.08 m of their fitted arcs. The pressure
    // shell and cavity mouths retain the original, finer chord stations.
    if(y2>23.4){
      const top=r=>angle=>[r,crest(angle,y2)];
      sweep(shell,theta(p1),theta(p2),[[r1,y1],[r2,y1],top(r2),top(r1)],
        material,16,false,buried);
    }else channel(shell, theta(p1), theta(p2), r1, r2, y1, y2, material, 16, buried);
  }

  dorsalLouvres(shell,materials,index,a,b,sweep,fitCrown);
  machines(shell,materials,theta,index,true,fitRecesses);
  machines(shell,materials,theta,index,false,fitRecesses);
  innerMachines(shell,materials,theta,inboardBays(a,b),index);

  // Keep a local raised seat for the four existing cargo windows.
  // Their interior glazing datum stays fixed behind the sloping skin.
  const windows=(360-cargoFourSite.theta)*DEG;
  if(windows>a&&windows<b){
    sweep(shell,windows-.974*DEG,windows+.974*DEG,[
      [702.1,4.61],[708.42,4.61],[710.7,5.93],[710.7,10.17],
      [708.52,11.51],[702.1,11.51],
    ],materials.hull,6);
  }
  rimHousings(shell,materials,index,a,b,previewGrilles,mirrorLids);

  // Keep the finer panel divisions on the underside.
  for (let j = 0; j < 12; j += 1) {
    const t = 0.048 + j * 0.0821;
    const width = 0.074 - ((index + j) % 5) * 0.0033;
    channel(shell, theta(t - width / 2), theta(t + width / 2), 656, 665.35,
      -29.7, -27.2, j % 2 === 1 ? materials.hull : materials.dark, 2);
  }

  for (let j = 0; j < 27; j += 1) {
    const t = 0.04 + j * 0.0355;
    block(shell, theta(t), 635.9, 14.3, 0.8, 3.1, 3.9, j % 8 === 0 ? materials.lamp : materials.dark);
    block(shell, theta(t), 636, -9.6, 0.85, 2.1, 3.3, materials.dark);
  }

  for (const t of [0.017, 0.61, 0.976]) {
    const edge = theta(t);
    // The lower rib meets the heel plate before the inboard openings.
    strut(shell, polar(edge, 644.6, -22.93), polar(edge, 662, -28.56), 2, materials.light);
  }
  if(index%4===0||index%4===3)recessQuay(shell);
  return shell;
}

const spineSteps=240;

function overlapsBearing(from,to,bearing,margin){
  // Walking bearings use -Z, while the structural sweep uses +Z.
  const offset=((360-bearing-(from+to)/2+540)%360)-180;
  return Math.abs(offset)<=margin+(to-from)/2;
}

function removeCoveredSpineFaces(mesh,strips,underside){
  const geometry=mesh.geometry,source=geometry.index.array,kept=[];
  const degrees=360/spineSteps;
  for(let i=0;i<source.length;i+=6){
    const cell=i/6%spineSteps,strip=Math.floor(i/(6*spineSteps));
    const from=degrees*cell,to=from+degrees,local=from%30;
    // Keep the end faces and the original skin behind every quay.
    const startsAtQuay=(from-local)%120===0,endsAtQuay=(from-local+30)%120===0;
    const firstCovered=startsAtQuay?6:3,lastCovered=endsAtQuay?25.5:24;
    const covered=local>=firstCovered&&local<=lastCovered;
    const window=overlapsBearing(from,to,cargoFourSite.theta,2.25);
    const cut=underside.includes(strip)&&(crossesEscapeBank((from-.75)*DEG,(to+.75)*DEG)||
      ventralSites.some(({theta})=>overlapsBearing(from,to,theta,1.65)));
    if(!strips.includes(strip)||!covered||window||cut)kept.push(...source.slice(i,i+6));
  }
  // Preserve the full sweep's normals at the remaining vertices.
  geometry.setIndex(kept);
}

export function buildDocking(mat,{retainCoveredSpine=false,fitRecesses=true,fitCrown=true,previewArches=false,fitHinge=true,previewHinge=false,previewGrilles=false,mirrorLids=previewHinge||previewGrilles}={}) {
  const docking = new THREE.Group();
  docking.name = 'Outer Docking Ring';
  const spine = subgroup(docking, 'Continuous structural spine');
  const pressure=sweep(spine, 0, TAU, [
    [630, -12], [640, -21], [655, -22], [667, -18],
    [670, 15], [660, 22], [643, 22], [630, 14],
  ], mat.hull, spineSteps, true);
  if(!retainCoveredSpine)removeCoveredSpineFaces(pressure,[2,3,4,5],[2]);

  for (const [inner, outer, bottom, top, material, covered=[], underside=[]] of [
    [628.9, 632.5, -7.8, -5.1, mat.dark],
    [629.4, 632.6, 7.2, 9.5, mat.light],
    [637, 658, -23.2, -20.5, mat.light,[1],[1]],
    [641, 657, 22, 23.4, mat.dark,[0,1,2,3]],
  ]) {
    // The outer faces at R632.5 and R632.6 are inside the R630 spine.
    const trim=sweep(spine, 0, TAU, [[inner, bottom], [outer, bottom], [outer, top], [inner, top]],
      material, spineSteps, true, outer<633?[1]:[]);
    if(!retainCoveredSpine&&covered.length)removeCoveredSpineFaces(trim,covered,underside);
  }

  const layout = [...PRIMARY_ANGLES, ...sockets.map(([angle]) => angle)].sort((a, b) => a - b);
  const sections=[];
  for (let i = 0; i < layout.length; i += 1) {
    const a = layout[i];
    const b = layout[i + 1] ?? 360;
    // Both orthographic views show a longer return before each inset.
    // Keep the angular clearances beside the port castings.
    const clearanceStart = PRIMARY_ANGLES.includes(a) ? 1.78 : 2.55;
    const clearanceEnd = PRIMARY_ANGLES.includes(b % 360) ? 1.78 : 3.49;
    sections.push(addHullModule(docking, mat, i, (a + clearanceStart) * DEG, (b - clearanceEnd) * DEG,fitRecesses,fitCrown,previewGrilles,mirrorLids));
  }

  const ports = subgroup(docking, 'Docking ring ports');
  for (const angle of PRIMARY_ANGLES) {
    const section=angle/30;
    addDockingConnection(ports,mat,angle,doorX,true,[sections[(section+11)%12],sections[section]],previewArches,{fitHinge,previewHinge});
  }
  const socketMaterials=previewArches?{...mat,auxiliary:auxiliaryHardware(mat.gold)}:mat;
  for (const [angle, end] of sockets) {
    addDockingConnection(ports, socketMaterials, angle, end, false);
  }
  fitDockingEscape(docking,mat);
  return docking;
}
