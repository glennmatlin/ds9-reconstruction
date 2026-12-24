import {slidePair} from '../src/lift-doors.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {streetLifts} from '../src/stage.js';
import {carAxis,cabinFloor} from '../src/lift-cabin.js';
import {station} from '../src/station.js';
import {frame,journey,landing,liftLocal,liftPoint,service,wardLevel} from '../src/transport.js';
import {visitorRadius} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const {root,lifts}=interior();
const fixed=root.getObjectByName('Promenade architecture');
const sills=[[[-7.250516071922546,-4.209176416184972],[-5.805126085753802,-3.370535953757225]],[[6.56709798063624,-3.402484161849711],[8.091041770401107,-4.320995144508671]]];
const near=(x,y,tol=.0002)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
const vector=(x,y,z)=>new Vector3(x,y,z);
function location(bank,level){
  const {x,y,z,angle}=landing(level,bank);
  return new Matrix4().makeRotationY(angle).setPosition(x,y,z);
}
function seat(bank,level,open){
  const {cab,shutters,doors}=lifts[bank];
  const {x,y,z,angle}=landing(level,bank);
  cab.position.set(x,y,z);cab.rotation.y=angle;
  for(const pair of [shutters,...doors])slidePair(pair,open&&(pair===shutters||pair===doors[level])?1:0);
  root.updateMatrixWorld(true);
  return cab;
}
function ray(cab,point,direction,limit,objects){
  const eye=point.applyMatrix4(cab.matrixWorld),dir=direction.transformDirection(cab.matrixWorld);
  const [hit]=new Raycaster(eye,dir,0,limit).intersectObjects(objects);
  assert.ok(hit,'no floor or jamb at '+eye.toArray());
  return hit;
}

test('the open jambs in the rendered mesh touch both ends of each street lift sill',()=>{
  for(const [bank,ends] of sills.entries()){
    const cab=seat(bank,0,true),[a,b]=ends;
    const width=Math.hypot(a[0]-b[0],a[1]-b[1]);
    near(width,streetLifts[bank].width);
    for(const [j,side] of [-1,1].entries()){
      const hit=ray(cab,vector(0,1.44,.075),vector(side,0,0),1.1,[fixed,lifts[bank].housing]);
      near(hit.distance,width/2);
      const p=root.worldToLocal(hit.point),[x,z]=ends[j],angle=landing(0,bank).angle;
      near(p.x-.075*Math.sin(angle),x);near(p.z-.075*Math.cos(angle),z);
    }
  }
});

test('the two Stage 4 axes are 12.16 m apart and six landings preserve the rider frame',()=>{
  for(const bank of [0,1]){
    const axis=vector(0,0,carAxis).applyMatrix4(location(bank,3));
    near(axis.x,bank?6.08:-6.08);near(axis.y+frame.deck,106.2);near(axis.z+frame.radius,-.87);
    for(const level of service(bank)){
      const pose=location(bank,level);
      for(const [u,d] of [[0,0],[0,carAxis],...cabinFloor]){
        const [a,b]=liftPoint(u,d,level,bank),[x,z]=liftLocal([a,b],level,bank);
        near(x,u);near(z,d);
        const p=vector(u,0,d).applyMatrix4(pose);
        near(p.x,a);near(p.z+(level===3?frame.radius:0),b);
      }
    }
  }
});

test('six visitors stand clear of the curved rails, closed leaves and rear controls in both cars',()=>{
  const places=[[-.72,-.79],[0,-.79],[.72,-.79],[-.65,-1.40],[0,-1.40],[.65,-1.40]];
  const r=visitorRadius;
  for(const bank of [0,1]){
    const cab=seat(bank,0,false),scan=indexStructure(cab);
    for(const [i,[u,d]] of places.entries()){
      for(const [x,z] of places.slice(i+1))assert.ok(Math.hypot(x-u,z-d)>=2*r);
      const body=clearanceBox(u-r,u+r,.009,2.05,d-r,d+r);
      assert.deepEqual(scan(cab.matrixWorld,body),[],'occupied volume at '+[bank,u,d]);
      for(const dx of [-r,r])for(const dz of [-r,r]){
        const hit=ray(cab,vector(u+dx,.05,d+dz),vector(0,-1,0),.06,[cab]);
        assert.equal(hit.object.name,'Turbolift platform');
        near(hit.distance,.05);
      }
    }
  }
});

// Measure assembled vertices, including moving control panels, in the
// landing frame. An object's axis-aligned world box would overstate its size.
function inFrame(mesh,pose){
  const bounds=new Box3(),pt=new Vector3(),inverse=pose.clone().invert();
  mesh.updateWorldMatrix(true,true);
  mesh.traverse(node=>{
    if(!node.isMesh)return;
    const transform=inverse.clone().multiply(node.matrixWorld),points=node.geometry.attributes.position;
    for(let i=0;i<points.count;i++)bounds.expandByPoint(pt.fromBufferAttribute(points,i).applyMatrix4(transform));
  });
  return bounds;
}

test('both complete cars pass through Levels 2 to 4 and stay clear of the supply shaft in both directions',()=>{
  const hull=station(),scan=indexStructure(root,hull),skip=lifts.map(l=>l.cab);
  for(const bank of [0,1]){
    const cab=seat(bank,0,false),body=inFrame(cab,cab.matrixWorld);
    const origin=bank?wardLevel:1;
    const outward=journey(origin,3,true,bank).legs;
    const inward=journey(3,origin,true,bank).legs;
    const pose=p=>new Matrix4().makeRotationY(p.angle).setPosition(p.x,p.y,p.z);
    for(const {start,end} of [outward[0],outward[2]]){
      const bottom=Math.min(start.y,end.y,0);
      const bounds=body.clone();
      bounds.max.y+=Math.max(start.y,end.y,0)-bottom;
      const basis=root.matrixWorld.clone().multiply(pose({...start,y:bottom}));
      assert.deepEqual(scan(basis,bounds,skip),[],'shaft beside '+start.x);
    }
    function onRun({sample,start,end},t){
      if(sample)return sample(t);
      const at=k=>start[k]+(end[k]-start[k])*t;
      return {x:at('x'),y:at('y'),z:at('z'),angle:at('angle')};
    }
    // Combine transformed boxes into three continuous runs. Break either
    // side of the supply shaft so the test still sees the inboard bend.
    for(const [lo,hi] of [[0,.19],[.19,.35],[.35,1]]){
      const bounds=new Box3();
      for(let i=0;i<=200;i++){
        const t=lo+(hi-lo)*i/200;
        const p=onRun(outward[1],t),q=onRun(inward[1],1-t);
        for(const k of ['x','y','z','angle'])near(p[k],q[k],1e-7);
        bounds.union(body.clone().applyMatrix4(pose(p)));
      }
      assert.deepEqual(scan(root.matrixWorld,bounds.expandByScalar(.004),skip),[],
        'transfer at '+[bank,lo,hi]);
    }
  }
});

test('the opening panels clear their guides and neighboring rooms at all six stops',()=>{
  const obstacles=indexStructure(root),skip=lifts.map(l=>l.housing);
  for(const [bank,{doors,shutters}] of lifts.entries())for(const level of service(bank)){
    const cab=seat(bank,level,false),pose=cab.matrixWorld.clone();
    const fixedCar=indexStructure(cab);
    for(const pair of [shutters,doors[level]]){
      for(const leaf of pair)for(const blade of leaf.children){
        const travel=inFrame(blade,pose);
        slidePair(pair,1);
        const open=inFrame(blade,pose);
        const closest=Math.min(Math.abs(open.min.x),Math.abs(open.max.x));
        assert.ok(closest>=1&&Math.max(Math.abs(open.min.x),Math.abs(open.max.x))<1.711);
        travel.union(open);
        slidePair(pair,0);
        const label=[bank,level,leaf.name,blade.name].join(' / ');
        assert.deepEqual(obstacles(pose,travel,skip),[],label);
        assert.deepEqual(fixedCar(pose,travel,shutters),[],label);
      }
    }
  }
});

test('even grazing views through both door corners are closed at the floor and canopy',()=>{
  for(const bank of [0,1]){
    const cab=seat(bank,0,false);
    for(const side of [-1,1])for(const slope of [-52,42]){
      const az=side*72*Math.PI/180,pitch=slope*Math.PI/180;
      ray(cab,vector(0,1.64,-.56),vector(Math.sin(az),Math.tan(pitch),Math.cos(az)),4,[cab]);
    }
  }
});
