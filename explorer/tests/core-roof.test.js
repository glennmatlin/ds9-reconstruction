import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import terrace from '../blender/src/exterior-ops-terrace.json' with {type:'json'};
import {buildCore} from '../src/core.js';
import {interior} from '../src/interior.js';
import {deck} from '../src/ring-layout.js';
import {materials} from '../src/station.js';
import {journey} from '../src/transport.js';

const core=buildCore(materials()),ray=new Raycaster();
const pressureNames=['Upper core pressure shell','Ops pedestal and neck','Ops lower saucer','Ops roof and seat'];
const pressure=pressureNames.map(name=>core.getObjectByName(name));
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0);
const ring=(r,a,y)=>new Vector3(r*Math.cos(a),y,r*Math.sin(a));
core.updateMatrixWorld(true);

function near(got,expected,label,tolerance=.06){
  assert.ok(Math.abs(got-expected)<tolerance,label+' at '+got+', expected '+expected);
}

test('the closed roof has a deep liner, concentric ledges and real gaps under the three service fingers',()=>{
  const slab=pressure[0];
  for(const a of [.17,.85,2.45,4.41,5.76]){
    const heights=[38,42.5,65,83,95,52.1,60.2].map(r=>{
      ray.set(ring(r,a,74),down);
      return ray.intersectObject(slab)[0]?.point.y;
    });
    near(heights[0],59.18,'well bed');
    near(heights[1],59.18,'sealed trough');
    near(heights[2],72.46,'gallery crown');
    near(heights[3],61.00,'upper shoulder');
    near(heights[4],60.41,'outer roof course');
    near(heights[5],71.53,'well arris');
    near(heights[6],71.37,'inset roof terrace');
    assert.ok(heights[2]-heights[1]>13.20);
  }
  const ops=core.getObjectByName('Ops and communications crown');
  const fingers=ops.children.filter(o=>o.name==='Raised radial finger beneath Ops');
  assert.equal(fingers.length,3);
  for(const [i,finger] of fingers.entries()){
    const a=(2*i-1)*Math.PI/3;
    ray.set(ring(53,a,60),up);
    const fingerBottom=ray.intersectObject(finger)[0]?.point.y;
    assert.ok(fingerBottom>87.9&&fingerBottom<88.2,'open bay underside '+fingerBottom);
    ray.set(ring(63,a,72),ring(-1,a,0));
    ray.far=24;
    assert.equal(ray.intersectObject(ops).length,0,'junction is open across the trough');
    ray.far=Infinity;
  }

  const ends=ops.children.filter(o=>o.name==='Service receiver');
  assert.equal(ends.length,3);
  for(const block of ends){
    const bb=new Box3().setFromObject(block,true);
    assert.ok(bb.max.y>96&&bb.max.y<98&&bb.min.y>82&&bb.min.y<85);
    const center=block.position.clone().setY(0);
    const radius=center.length();
    center.normalize();
    // The whole attachment stays outboard of the deck. Its raised
    // corners extend above the sill on the modeled shoulder.
    assert.ok(radius>66&&radius<68);
    for(const part of block.children){
      const xyz=part.geometry.attributes.position;
      for(let i=0;i<xyz.count;i++){
        const p=new Vector3().fromBufferAttribute(xyz,i).applyMatrix4(part.matrixWorld);
        assert.ok(p.dot(center)>59&&Math.hypot(p.x,p.z)<74);
      }
    }
  }
  let radius=0;
  const p=new Vector3();
  ops.traverse(part=>{
    if(!part.isMesh)return;
    const xyz=part.geometry.attributes.position;
    for(let i=0;i<xyz.count;i++){
      p.fromBufferAttribute(xyz,i).applyMatrix4(part.matrixWorld);
      if(p.y>=94&&part.parent.name!=='Service receiver')radius=Math.max(radius,Math.hypot(p.x,p.z));
    }
  });
  near(radius,29.715,'Ops diameter radius',.002);
  near(new Box3().setFromObject(core).max.y,161.70,'highest antenna',.001);
});

// The annular return overlaps both lathe edges. For exterior containment use
// its exposed top where the former well-to-pedestal join would be open, and
// independently check clearance against the entire closed annular volume.
const floor=core.getObjectByName('Ops pedestal well floor return');
const floorPoints=floor.geometry.parameters.points;
const wellLip=pressure[0].geometry.parameters.points.at(-1);
const lipIndex=floorPoints.findIndex(p=>p.equals(wellLip));
const topIndex=floorPoints.findIndex(p=>p.y===Math.max(...floorPoints.map(v=>v.y)));
assert.ok(lipIndex>=0&&topIndex>lipIndex,'Annular return misses the existing well lip');
const exposedTop=floorPoints.slice(lipIndex,topIndex+1);

function chord(mesh,angle){
  const step=2*Math.PI/mesh.geometry.parameters.segments;
  const offset=(angle/step-Math.floor(angle/step)-.5)*step;
  return Math.cos(step/2)/Math.cos(offset);
}

function radialHits(mesh,points,height,angle){
  const hits=[],scale=chord(mesh,angle);
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i];
    if((p.y>height)===(q.y>height))continue;
    hits.push(scale*(p.x+(q.x-p.x)*(height-p.y)/(q.y-p.y)));
  }
  return hits;
}

// The lathe is a ruled polygon in each axis sector. Intersect its original
// row pairs with the horizontal plane and account for their actual chord.
function crossSection(point){
  const y=point.y+.000013,a=Math.atan2(point.x,point.z);
  const hits=pressure.map(mesh=>radialHits(mesh,mesh.geometry.parameters.points,y,a));
  const bridge=y>=wellLip.y?radialHits(floor,exposedTop,y,a):[];
  // Where the floor top and pedestal overlap, the exterior is the outermost
  // member of that union, counted once for the pressure enclosure.
  if(bridge.length)hits[1]=[Math.max(...hits[1],...bridge)];
  return hits.flat();
}

function annulusMargin(point){
  const radius=Math.hypot(point.x,point.z),height=point.y;
  const scale=chord(floor,Math.atan2(point.x,point.z));
  let inside=false,closest=Infinity;
  for(let i=1;i<floorPoints.length;i++){
    const p=floorPoints[i-1],q=floorPoints[i];
    const r0=p.x*scale,r1=q.x*scale,dr=r1-r0,dy=q.y-p.y;
    if((p.y>height)!==(q.y>height)&&radius<r0+dr*(height-p.y)/dy)inside=!inside;
    const t=Math.min(1,Math.max(0,((radius-r0)*dr+(height-p.y)*dy)/(dr*dr+dy*dy)));
    closest=Math.min(closest,Math.hypot(radius-r0-t*dr,height-p.y-t*dy));
  }
  return inside?-closest:closest;
}

// Bound the recessed native profile and the coarsest compact chord together.
const terraceError=Math.hypot(terrace.depth,
  Math.max(...terrace.profile.map(p=>p[0]))*(1-Math.cos(Math.PI/(2*terrace.count))));
function terraceMargin(point){
  const radius=Math.hypot(point.x,point.z),height=point.y;
  const {profile}=terrace;
  let inside=false,closest=Infinity;
  for(let i=0;i<profile.length;i++){
    const [r0,y0]=profile[i],[r1,y1]=profile[(i+1)%profile.length];
    const dr=r1-r0,dy=y1-y0;
    if((y0>height)!==(y1>height)&&radius<r0+dr*(height-y0)/dy)inside=!inside;
    const t=Math.min(1,Math.max(0,((radius-r0)*dr+(height-y0)*dy)/(dr*dr+dy*dy)));
    closest=Math.min(closest,Math.hypot(radius-r0-t*dr,height-y0-t*dy));
  }
  return (inside?-closest:closest)-terraceError;
}

function shellMargin(point){
  const r=Math.hypot(point.x,point.z);
  const hits=crossSection(point);
  const outward=hits.filter(edge=>edge>r);
  // The saucer has an unchanged decorative overlap at its roof joint.
  if(point.y>=94)return Math.max(...hits)-r;
  const scale=outward.length%2?1:-1;
  const exterior=scale*Math.min(...hits.map(edge=>Math.abs(edge-r)));
  return Math.min(exterior,annulusMargin(point),terraceMargin(point));
}

function corners(box){
  return [box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y].flatMap(y=>
    [box.min.z,box.max.z].map(z=>new Vector3(x,y,z))));
}

function cabinBounds(cabin){
  cabin.updateWorldMatrix(true,true);
  const inverse=cabin.matrixWorld.clone().invert(),box=new Box3(),point=new Vector3();
  cabin.traverse(part=>{
    if(!part.isMesh)return;
    const xyz=part.geometry.attributes.position,matrix=inverse.clone().multiply(part.matrixWorld);
    for(let i=0;i<xyz.count;i++)box.expandByPoint(point.fromBufferAttribute(xyz,i).applyMatrix4(matrix));
  });
  return corners(box);
}

function shaftSweep(body,path,world){
  const bounds=cabinBounds(body),p=new Vector3();
  let samples=0;
  for(const {start,end} of path){
    const steps=Math.max(1,Math.ceil(Math.abs(end.y-start.y)/.35));
    for(let j=0;j<=steps;j++){
      const t=j/steps,lerp=key=>start[key]+t*(end[key]-start[key]);
      for(const corner of bounds){
        p.copy(corner).applyAxisAngle(up,lerp('angle'));
        p.x+=lerp('x');p.y+=lerp('y');p.z+=lerp('z');
        world(p);
        if(p.y<54)continue;
        const margin=shellMargin(p);
        assert.ok(margin>.70,body.name+' at '+p.toArray()+' has '+margin+' m to exterior');
        samples++;
      }
    }
  }
  assert.ok(samples>600);
}

test('the actual upper decks and continuous lift envelopes fit behind the replacement pressure surfaces',()=>{
  const geo=interior();
  const p=new Vector3();
  let count=0;
  for(const top of [geo.network.upper.root,geo.ops])top.traverse(part=>{
    if(!part.isMesh)return;
    const {position}=part.geometry.attributes;
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld);
      if(p.y<54)continue;
      const margin=shellMargin(p);
      assert.ok(margin>.60,part.parent.name+' at '+p.toArray()+' has '+margin+' m to exterior');
      count++;
    }
  });
  assert.ok(count>10000);
  for(const [i,lift] of geo.lifts.entries()){
    shaftSweep(lift.cab,journey(0,3,false,i).legs,p=>geo.root.localToWorld(p));
  }
  const lift=geo.network.upper.car;
  shaftSweep(lift.body,lift.line.route(4,0,false).legs,p=>{p.y+=deck;});
});

test('both browser meshes have the narrower gallery jambs and the source export stays unfitted',()=>{
  for(const [model,scale] of [[core,.72],[buildCore(materials(),{preview:true}),.72],
    [buildCore(materials(),{fitCoreCastings:false}),1]]){
    for(const [label,width] of [['Roof shoulder radial stiffener',3.86],['Stiffener crest',2.98]]){
      const members=model.getObjectsByProperty('name',label);
      assert.equal(members.length,10,label);
      for(const {geometry} of members){
        geometry.computeBoundingBox();
        const {min,max}=geometry.boundingBox;
        near(max.z-min.z,width*scale,label,.00001);
        near(max.z+min.z,0,label+' centerline',.00001);
      }
    }
  }
});
