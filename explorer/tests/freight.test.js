import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Box3,Frustum,Raycaster,Vector3,Matrix4,Triangle} from 'three';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {locate,deck,ringLevel,relative} from '../src/ring-layout.js';
import {floorGrid} from '../src/map.js';
import {freightAt,freightRooms,cargoFourSite,workingRooms,oreSites,inspectionSite} from '../src/freight-plan.js';
import {atReturn,exitOffset} from '../src/port-four-plan.js';
import {cargoLink} from '../src/cargo-link-plan.js';
import {ventralSites,pod} from '../src/ventral-plan.js';
import {portholes,portHeight,outerPlane} from '../src/freight-windows.js';
import {freightHeight,fourPath,worksPath} from '../src/freight.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {enclosedRooms} from '../src/enclosed-rooms.js';

const geo=interior(),hull=station(),level=geo.network.freight;
const plan=floorGrid(ringLevel,geo.walls[ringLevel]),w=walker(geo,hull);
geo.root.updateMatrixWorld(true);hull.updateMatrixWorld(true);
const point=(site,x,y,z)=>{
  const [a,b]=locate(site.pose,x,z);
  return new Vector3(a,y+deck,b);
};

test('the 108 long-term stores and all 253 fitted bays have distinct, disjoint interiors',()=>{
  assert.equal(freightRooms.length,253);
  assert.equal(new Set(freightRooms.map(r=>r.id)).size,253);
  assert.equal(freightRooms.filter(r=>r.kind==='stores').length,108);
  assert.equal(freightRooms.filter(r=>r.kind==='pylon').length,24);
  assert.equal(workingRooms.filter(r=>r.kind==='ventral').length,4);
  const bounds=new Map();
  const corners=site=>[-1,1].flatMap(s=>[0,site.depth].map(d=>locate(site.pose,s*site.halfWidth,d)));
  const separated=(a,b)=>{
    const points=bounds.get(b).map(p=>relative(a.pose,p));
    return points.every(([x])=>x>a.halfWidth)||points.every(([x])=>x< -a.halfWidth)||
      points.every(([,z])=>z<0)||points.every(([,z])=>z>a.depth);
  };
  for(const site of workingRooms){
    bounds.set(site,corners(site));
    const unit=level.getObjectByName(site.id);
    assert.ok(unit,site.id);
    for(const [other] of bounds)if(other!==site){
      if(site===inspectionSite&&other===cargoFourSite){
        assert.ok(Math.hypot(...relative(other.pose,locate(site.pose,0,site.depth)))<1e-6);
        continue;
      }
      assert.ok(separated(site,other)||separated(other,site),site.id+' intersects '+other.id);
    }
    // D01 alone has a second doorway to the berth. Its mesh must be unique.
    if(site.kind!=='four'){
      const first=level.children.find(q=>q.userData.spaceKind===site.kind);
      if(site===cargoLink.freight)assert.notEqual(unit.children[0].geometry,first.children[0].geometry);
      else assert.equal(unit.children[0].geometry,first.children[0].geometry);
      const local=unit.clone();
      local.position.set(0,0,0);local.rotation.set(0,0,0);
      const box=new Box3().setFromObject(local,true);
      assert.ok(box.max.x<=site.halfWidth+.002&&box.min.x>=-site.halfWidth-.002);
      assert.ok(box.max.z<=site.depth+.002&&box.min.z>=-.002&&box.max.y<=site.height+.002);
    }
  }
});

test('every chamber opens onto the same flood and reaches an aisle from the real passage',()=>{
  assert.equal(plan.leak,false);
  const arch=new Raycaster();
  for(const site of workingRooms){
    const unit=level.getObjectByName(site.id);
    for(const u of [-1.61,0,1.61]){
      const a=point(site,u,1.64,-1.2),b=point(site,u,1.64,2.5);
      arch.set(a,b.clone().sub(a).normalize());arch.far=a.distanceTo(b);
      assert.ok(!arch.intersectObject(unit,true).length,site.id+' closed door');
    }
    for(let i=-20;i<=(site.kind==='four'?68:site.kind==='ventral'?37:site.kind==='ore'?38:190);i++){
      const p=locate(site.pose,0,i/10);
      assert.equal(plan.cells[plan.index(p)],2,site.id+' at '+i/10);
      if(i>0)assert.equal(freightAt(p),site,site.id);
    }
  }
});

test('the original controller climbs and descends the 22-tread gallery without a position jump',()=>{
  w.resize(1550,980);
  for(const dt of [1/60,.075]){
    const guide=guidedWalk(w,'freight'),visited=new Set();
    let height=0,length=0;
    for(let t=0;t<100&&!guide.done&&!guide.error;t+=dt){
      const old=w.camera.position.clone();guide.tick(dt);
      const p=w.camera.position,travel=p.distanceTo(old);
      assert.equal(w.floor,ringLevel);
      assert.ok(travel<=dt*1.92+.0001,'discontinuity at '+p.toArray());
      assert.ok(Math.abs(p.y-deck-1.64-freightHeight(w.point))<1e-6);
      for(let i=0;i<fourPath.length;i++){
        if(Math.hypot(fourPath[i][0]-p.x,fourPath[i][1]-p.z)<.015)visited.add(i);
      }
      height=Math.max(height,p.y-deck-1.64);
      length+=travel;
    }
    assert.equal(guide.error,'');
    assert.ok(guide.done);
    assert.ok(Math.abs(height-3.72)<.001);
    assert.equal(visited.size,fourPath.length);
    assert.ok(length>106&&length<108);
    assert.equal(w.place,'Freight inspection');
  }
  const ray=new Raycaster(),room=level.getObjectByName(cargoFourSite.id);
  for(let j=0;j<22;j++){
    const z=10.9+(j+.5)*7.1/22;
    ray.set(point(cargoFourSite,7.55,5.4,z),new Vector3(0,-1,0));
    const hit=ray.intersectObject(room,true)[0];
    const height=freightHeight(locate(cargoFourSite.pose,7.55,z));
    assert.ok(Math.abs(hit.point.y-deck-height)<.012,'missing tread '+j);
  }
});

test('door-frustum culling retains the chambers and their real portal views',()=>{
  const cull=enclosedRooms(level);
  for(const [i,stop] of stops.entries()){
    if(stop.section!=='Freight')continue;
    const gallery=atReturn(stop.point);
    const site=stop.name==='Inspection entrance'?inspectionSite:
      i===80||gallery?cargoFourSite:i===94?oreSites[0]:freightAt(stop.point);
    assert.ok(site,stop.name);w.jump(i);
    assert.equal(plan.cells[plan.index(stop.point)],2);
    cull(w.camera);
    if(gallery){
      const view=new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(w.camera.projectionMatrix,w.camera.matrixWorldInverse));
      const shutter=geo.network.root.getObjectByName('Gallery shutter gate');
      assert.ok(view.intersectsBox(new Box3().setFromObject(shutter)),stop.name);
      w.camera.lookAt(point(cargoFourSite,exitOffset,1.64,1.5));
      cull(w.camera);
    }
    assert.equal(level.getObjectByName(site.id).visible,true);
    w.camera.position.copy(point(site,0,1.64,-1.77));
    w.camera.lookAt(point(site,0,1.64,8));cull(w.camera);
    assert.equal(level.getObjectByName(site.id).visible,true);
  }
  w.jump(1);cull(w.camera);
  assert.equal(level.children.filter(x=>x.visible&&!['four','inspection'].includes(x.userData.spaceKind)).length,0);
  for(const unit of level.children)unit.visible=true;
});

test('six ore works at the roots have continuous stairs and a two-way route',()=>{
  assert.equal(oreSites.length,6);
  const ray=new Raycaster();
  for(const site of oreSites){
    const unit=level.getObjectByName(site.id);
    for(let j=0;j<22;j++){
      const z=10.48+(j+.5)*7.38/22;
      ray.set(point(site,-6.60,5.4,z),new Vector3(0,-1,0));
      const hit=ray.intersectObject(unit,true)[0];
      const height=freightHeight(locate(site.pose,-6.60,z));
      assert.ok(hit&&Math.abs(hit.point.y-deck-height)<.012,site.id+' tread '+j);
    }
  }
  for(const dt of [1/60,.075]){
    const guide=guidedWalk(w,'ore'),visited=new Set();
    let peak=0,travel=0;
    for(let t=0;t<160&&!guide.done&&!guide.error;t+=dt){
      const prev=w.camera.position.clone();guide.tick(dt);
      const step=w.camera.position.distanceTo(prev);
      assert.ok(step<=dt*1.92+.001,'discontinuity in ore circuit');
      travel+=step;
      peak=Math.max(peak,w.camera.position.y-deck-1.64);
      for(const [i,p] of worksPath.entries())if(Math.hypot(p[0]-w.point[0],p[1]-w.point[1])<.015)visited.add(i);
    }
    assert.equal(guide.error,'');
    assert.ok(guide.done);
    assert.equal(visited.size,worksPath.length);
    assert.ok(Math.abs(peak-3.54)<1e-6);
    assert.ok(Math.hypot(w.point[0]-worksPath[0][0],w.point[1]-worksPath[0][1])<.01);
    console.log('Ore circuit',travel.toFixed(2),'m');
  }
});


test('the inspection aisle meets the gallery, with four genuine viewports through the rim',()=>{
  const glass=hull.getObjectByName('Cargo gallery hull windows');
  const chamber=level.getObjectByName(cargoFourSite.id);
  assert.ok(glass);
  const forward=point(cargoFourSite,0,0,1).sub(point(cargoFourSite,0,0,0)).normalize();
  const ray=new Raycaster();
  const trace=(p,d,limit=35)=>{
    ray.set(p,d);ray.far=limit;
    return ray.intersectObjects([chamber,hull.getObjectByName('Docking ring')],true);
  };
  for(const x of portholes){
    const glassAt=point(cargoFourSite,x,portHeight,outerPlane-Math.hypot(cargoFourSite.pose.x,cargoFourSite.pose.z)-.023);
    for(const [dx,dy] of [[0,0],[-1.19,0],[1.19,0],[0,1.19],[0,-1.19]]){
      const eye=point(cargoFourSite,x+dx,portHeight+dy,21);
      const hits=trace(eye,forward);
      assert.ok(hits.length&&hits.every(h=>h.object.material.name==='Clear freight glazing'),
        'opaque throat '+x+' '+hits.map(h=>h.object.name+' @ '+h.distance.toFixed(3)));
      assert.ok(Math.abs(hits[0].distance-glassAt.clone().sub(eye).dot(forward))<1e-3);
    }
    const visitor=point(cargoFourSite,x,3.72+1.64,18.68);
    const gaze=glassAt.clone().sub(visitor).normalize();
    const out=trace(visitor,gaze);
    assert.ok(out.length&&out.every(h=>h.object.material.transparent),'blocked at eye height '+x);
    const back=trace(glassAt.clone().addScaledVector(gaze,10),gaze.negate(),10+visitor.distanceTo(glassAt));
    assert.ok(back.length&&back.every(h=>h.object.material.transparent),'blocked from outside '+x);
    // Outside rays have to cross the repaired plating, not just reach
    // the pane from within the old window tunnel.
    const reverse=forward.clone().negate();
    const exterior=(u,v)=>point(cargoFourSite,x+u,portHeight+v,731-Math.hypot(cargoFourSite.pose.x,cargoFourSite.pose.z));
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
      const hits=trace(exterior(1.19*c,1.19*s),reverse,29);
      assert.ok(hits.length&&hits.every(h=>h.object.material.name==='Clear freight glazing'),
        'outer plating occludes '+[x,i]);
      const [reveal]=trace(exterior(1.60*c,1.60*s),reverse,14.5);
      const [lip]=trace(exterior(1.71*c,1.71*s),reverse,14.5);
      const [skin]=trace(exterior(1.95*c,1.95*s),reverse,14.5);
      assert.ok(reveal?.object.parent===glass,'missing fitted reveal '+[x,i]);
      assert.ok(lip?.object.parent===glass,'missing outer flange '+[x,i]);
      assert.ok(skin&&skin.object.parent!==glass,'missing adjacent hull '+[x,i]);
      assert.ok(lip.distance>6.8&&lip.distance<12.1&&Math.abs(lip.distance-skin.distance)<.14,
        'flange departs from exterior face '+[x,i,731-lip.distance,731-skin.distance]);
      assert.ok(reveal.distance>lip.distance&&reveal.distance<15.0,
        'lining ends at the old exterior plane '+[x,i]);
    }
  }
  const far=inspectionSite.depth+7.13;
  ray.set(point(inspectionSite,0,1.64,-1),forward);ray.far=far;
  assert.equal(ray.intersectObjects([level.getObjectByName(inspectionSite.id),chamber,hull],true).length,0);
  for(let i=-20;i<far*10;i++){
    const p=locate(inspectionSite.pose,0,i/10);
    assert.equal(plan.cells[plan.index(p)],2,'inspection aisle at '+i/10);
  }
});

test('four through-hull locks clear a full pod between the inner face and overhead structure',()=>{
  const ray=new Raycaster(),up=new Vector3(0,1,0),down=new Vector3(0,-1,0);
  const mid=14.9,w=pod.width/2,l=pod.length/2;
  const tri=new Triangle(),a=new Box3(),xf=new Matrix4(),verts=new Vector3();
  const min=new Vector3(-w,-27.545,mid-l),max=new Vector3(w,pod.height,mid+l);
  const cargo=new Box3(min,max);
  const approach=new Box3(new Vector3(-w,-52,mid-l),new Vector3(w,-29.05,mid+l));
  for(const site of ventralSites){
    const port=level.getObjectByName(site.id);
    const local=port.matrixWorld.clone().invert();
    // Closed leaves separate the internal and external swept boxes. Check
    // all surfaces, including thin slivers of hull between sample rays.
    for(const root of [geo.root,hull])root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const g=mesh.geometry;
      xf.multiplyMatrices(local,mesh.matrixWorld);
      if(!g.boundingBox)g.computeBoundingBox();
      a.copy(g.boundingBox).applyMatrix4(xf);
      if(!a.intersectsBox(cargo)&&!a.intersectsBox(approach))return;
      const p=g.attributes.position,index=g.index;
      const read=(target,i)=>target.copy(verts.fromBufferAttribute(p,index?index.getX(i):i)).applyMatrix4(xf);
      for(let i=0,n=index?.count??p.count;i<n;i+=3){
        read(tri.a,i);read(tri.b,i+1);read(tri.c,i+2);
        a.setFromPoints([tri.a,tri.b,tri.c]);
        if((a.intersectsBox(cargo)&&cargo.intersectsTriangle(tri))||
          (a.intersectsBox(approach)&&approach.intersectsTriangle(tri))){
          assert.fail(site.id+' blocked by '+mesh.name+' at '+tri.getMidpoint(verts).toArray());
        }
      }
    });
    for(let i=0;i<=12;i++)for(let j=0;j<=20;j++){
      const x=w*(i/6-1),z=mid+l*(j/10-1);
      ray.set(point(site,x,1,z),down);
      const hit=ray.intersectObject(port,true)[0];
      assert.ok(hit&&Math.abs(hit.point.y-deck+27.55)<.004,site.id+' pressure seal '+i+','+j);
      ray.set(point(site,x,-38,z),up);
      const back=ray.intersectObject(hull.getObjectByName('Pod transfer trunks'),true)[0];
      assert.ok(back&&back.point.y>deck-29.05&&back.point.y<deck-27.79,site.id+' outer seal');
    }
    // The floor map must close inside the guard in each sector.
    for(const v of [-5,0,5])for(const d of [5,15,24]){
      assert.notEqual(plan.cells[plan.index(locate(site.pose,v,d))],2);
    }
  }
});
