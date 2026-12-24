import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildDocking} from '../src/docking.js';
import jaws from './jaw-profile-samples.json' with {type:'json'};
import {pocketReflection,reflectedPocketSections} from '../src/docking-pocket-reflection.js';
import {gateCastings} from '../src/gate-castings.js';
import {materials,station} from '../src/station.js';
import {secondaryPorts,socketBacking} from '../src/port-layout.js';
import {primary as quay} from '../src/primary-plan.js';
import {deck,doorX,locate,spokes} from '../src/ring-layout.js';

const raw=buildDocking(materials());
const model=station();
const dock=model.getObjectByName('Docking ring');
model.updateWorldMatrix(true,true);
raw.updateWorldMatrix(true,true);
const bores=secondaryPorts.concat(spokes.filter(s=>s.primary).map(p=>({...p,end:doorX})));

test('all twelve deployed barrels line up with the sealed leaves, viewed from either side',()=>{
  const local=new T.Vector3(),up=new T.Vector3(0,1,0);
  for(const pose of bores){
    const {theta,end,primary}=pose;
    const [x,z]=locate(pose,1,0);
    const radial=new T.Vector3(x,0,z);
    const tangent=new T.Vector3(-z,0,x);
    const f=(x,y,u)=>local.copy(radial).multiplyScalar(x).addScaledVector(up,deck+1.36+y).addScaledVector(tangent,u);
    const ray=new T.Raycaster();
    const distance=(x,y,u,inward)=>{
      ray.set(f(x,y,u),radial.clone().multiplyScalar(inward?-1:1));
      const hit=ray.intersectObject(dock)[0];
      assert.ok(hit,'missing transfer axis at '+theta);
      return hit.point.dot(radial);
    };
    // The manual gives the clear diameters, including the smaller port at
    // its fullest extension. Test the built surfaces, after all mesh cuts.
    const radius=primary?6.855:3.81,lip=primary?quay.receiverLip:679.85;
    const backing=distance(732,0,0,true);
    if(!primary)assert.ok(Math.abs(backing-socketBacking)<.001);
    assert.ok(backing>end+.27&&backing<end+1.5,'closed seal at '+theta+' '+backing);
    for(let j=0;j<12;j++){
      const angle=(j+.23)*Math.PI/6,dy=Math.cos(angle),du=Math.sin(angle);
      const inside=distance(732,dy*(radius-.11),du*(radius-.11),true);
      const flange=distance(732,dy*(radius+.16),du*(radius+.16),true);
      assert.ok(inside<end+1.72&&inside>end+.27,'bore blocked '+theta+' / '+j+' '+inside);
      assert.ok(Math.abs(flange-lip)<.25,'missing lip at '+theta+' / '+j+' '+flange);
      const seal=distance(end-1.48,dy*1.05,du*1.05,false);
      assert.ok(seal>=end+.279&&seal<=end+.75,'inside '+theta+' hits '+seal);
    }
  }
});

// Cast the unbatched profiles in the local port frame, independently of the
// staged station's placement, batching and passage cuts.
function castingSurfaces(){
  const faces=[];
  for(const family of gateCastings(true))for(const part of family.parts){
    const vertices=part.vertices.map(v=>new T.Vector3(...v));
    for(const ids of part.triangles){
      faces.push({name:part.name,triangle:ids.map(i=>vertices[i])});
    }
  }
  return faces;
}

function gateFace(stock,faces,ray,bearing,counts){
  assert.ok(stock);
  const axis=new T.Vector3(0,1,0);
  const local=new T.Ray(ray.origin.clone().applyAxisAngle(axis,bearing),
    ray.direction.clone().applyAxisAngle(axis,bearing));
  let nearest=stock;
  const point=new T.Vector3();
  for(const {name,triangle} of faces){
    if(!local.intersectTriangle(...triangle,true,point))continue;
    const distance=point.distanceTo(local.origin);
    if(distance>=nearest.distance)continue;
    assert.ok(Math.hypot(point.y-deck-1.36,point.z)>7.62);
    nearest={name,distance};
  }
  if(nearest!==stock){
    counts[nearest.name]=(counts[nearest.name]??0)+1;
  }
  return nearest;
}

// Rebuild the six reference pads from the independently saved native
// profiles. Keep the original raw mesh as the full-detail export control.
function expectedJawFaces(reference){
  const former=new Set(jaws.pairs[0].old.map(part=>part.name));
  for(const angle of [0,120,240]){
    const dock=reference.getObjectByName('Primary docking port '+angle+'°');
    const collar=dock.getObjectByName('Primary recessed oval docking collar');
    const removed=collar.children.filter(o=>former.has(o.name));
    assert.equal(removed.length,10);
    collar.remove(...removed);
    for(const pair of jaws.pairs)for(const part of [...pair.next,pair.tip]){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(part.vertices.flat(),3));
      geometry.setIndex(part.triangles.flat());
      geometry.translate(-quay.face,-collar.position.y,0);
      collar.add(new T.Mesh(geometry));
    }
  }
}

// The browser carries the grooves as a height field. Compare both finished
// rings to their own unbatched collar surfaces at the same 972 sight lines.
for(const detail of [false,true])test('the finished ring and pylon roots expose all three full-size gate faces, '+(detail?'mesh':'flight'),t=>{
  const reference=detail?raw:buildDocking(materials(),{previewArches:true});
  if(!detail)expectedJawFaces(reference);
  const assembly=detail?station({fullDetail:true,browserPockets:true}):model;
  const surfaces=['Docking ring','Pylons'].map(name=>assembly.getObjectByName(name));
  reference.updateWorldMatrix(true,true);
  assembly.updateWorldMatrix(true,true);
  const ray=new T.Raycaster();
  const vertical=new T.Vector3(0,1,0);
  const eye=new T.Vector3(),aim=new T.Vector3(),direction=new T.Vector3();
  let tested=0;
  const faces=detail?[]:castingSurfaces();
  for(const degrees of [0,120,240]){
    const bearing=degrees*Math.PI/180;
    const counts={};
    const out=new T.Vector3(Math.cos(bearing),0,Math.sin(bearing));
    const tangent=new T.Vector3(-out.z,0,out.x);
    const connection=reference.getObjectByName('Primary docking port '+degrees+'°');
    const specified=[connection.getObjectByName('Primary recessed oval docking collar'),
      connection.getObjectByName('Primary port shoulder and stops')];
    for(const azimuth of [-7,0,7]){
      const outward=out.clone().applyAxisAngle(vertical,Math.PI*azimuth/180);
      for(let row=-4;row<=4;row++)for(let column=-8;column<=8;column++){
        const y=4.2*row+.113,u=4.65*column+.091;
        if(Math.hypot(u/40.75,y/18.35)>.94)continue;
        aim.copy(out).multiplyScalar(quay.face).addScaledVector(tangent,u);
        aim.y=deck+1.36+y;
        eye.copy(aim).addScaledVector(outward,75);
        ray.set(eye,direction.copy(outward).negate());
        const stock=ray.intersectObjects(specified)[0];
        const expected=gateFace(stock,faces,ray.ray,bearing,counts);
        const built=ray.intersectObjects(surfaces)[0];
        assert.ok(expected&&built&&Math.abs(expected.distance-built.distance)<.004,
          'Gate obscured at bearing, azimuth, y, u '+[degrees,azimuth,y,u]);
        tested++;
      }
    }
    assert.deepEqual(counts,detail?{}:{'keeper plate':12,'splayed case':6,web:3});
  }
  assert.equal(tested,972);
  t.diagnostic(tested+' angle samples across the complete pressure ovals');
});

function trayWallContacts(tray){
  const wall=tray.parent.getObjectByName('Aperture returns');
  assert.ok(wall?.isMesh, 'measured bay is missing its return wall');
  const positions=wall.geometry.attributes.position;
  const indices=wall.geometry.index.array;
  const triangles=[];
  for(let i=0;i<indices.length;i+=3){
    triangles.push(new T.Triangle(...[0,1,2].map(j=>new T.Vector3()
      .fromBufferAttribute(positions,indices[i+j]).applyMatrix4(wall.matrixWorld))));
  }
  const points=new Map(), slots=tray.geometry.attributes.position;
  for(let i=0;i<slots.count;i++){
    const point=new T.Vector3().fromBufferAttribute(slots,i).applyMatrix4(tray.matrixWorld);
    points.set(point.toArray().map(value=>value.toFixed(4)).join(','),point);
  }
  const nearest=new T.Vector3();
  return [...points.values()].filter(point=>triangles.some(triangle=>
    triangle.closestPointToPoint(point,nearest).distanceToSquared(point)<.000025)).length;
}

test('each machinery bay has an exposed tray below the sloping hull',t=>{
  const probe=new T.Raycaster();
  let dorsal=0,ventral=0;
  const photographedContacts=[];
  raw.updateWorldMatrix(true,true);
  raw.traverse(g=>{
    if(g.name!=='Recessed service tray')return;
    const p=g.geometry.attributes.position;
    const face=Math.sign(p.getY(0));
    const photographed=face>0&&g.parent.parent.parent.name==='Docking ring hull section 3';
    if(face>0)dorsal++;else ventral++;
    if(photographed){
      const contacts=trayWallContacts(g);
      assert.ok(contacts>=6, g.parent.name+' does not meet its return wall');
      photographedContacts.push(contacts);
    }
    for(let i=0;i<p.count;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i);
      const r=Math.hypot(v.x,v.z);
      // Compare with the nominal curved surface. Each 1° chord lies
      // slightly inside that arc, especially at a tapered end.
      const surface=face>0?27.75-(r-670.5)*18.25/38:-21.9+(r-688)*15.75/23;
      const depth=face>0?(photographed?1.1058:1.94):3.89;
      assert.ok(Math.abs(face*(surface-v.y)-depth)<.07,'tray depth at '+r);
    }
    const v=new T.Vector3().fromBufferAttribute(p,0).lerp(new T.Vector3().fromBufferAttribute(p,1),.49);
    const w=new T.Vector3().fromBufferAttribute(p,2).lerp(new T.Vector3().fromBufferAttribute(p,3),.49);
    v.lerp(w,.45);
    const section=Number(g.parent.parent.parent.name.split(' ').at(-1))-1;
    if(reflectedPocketSections.includes(section))v.applyMatrix3(pocketReflection(section));
    const projected=v.clone();projected.y=face*70;
    probe.set(projected,new T.Vector3(0,-face,0));
    const hit=probe.intersectObject(dock)[0];
    assert.ok(hit,'missing outer surface');
    const visible=face>0?(photographed?.8265:1.45):3.39;
    assert.ok(Math.abs(hit.point.y-v.y)<visible,'service tray covered by an uncut hull');
  });
  assert.deepEqual([dorsal-photographedContacts.length,ventral,photographedContacts.length],[49,24,5]);
  t.diagnostic('Refitted floors meet the return walls at '+photographedContacts.join(', ')+' unique points.');
  for(let i=1;i<=12;i++){
    const course=raw.getObjectByName('Docking ring hull section '+i).getObjectByName('Ventral recesses');
    assert.equal(course.children.filter(c=>c.isGroup&&c.getObjectByName('Recessed service tray')).length,2);
  }
});
