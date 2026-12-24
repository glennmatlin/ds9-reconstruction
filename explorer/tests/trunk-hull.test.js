import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Triangle,Vector3} from 'three';
import {rad} from '../src/parts.js';
import {station} from '../src/station.js';
import {branches,edgeOffset,throat,trunkAxes,trunkDatum,trunkEnd,trunkHeight,trunks} from '../src/trunk-plan.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const hullHalf=.78, below=.13, above=trunkHeight+.13;
const gridSize=12;

function traverseCells({min,max},visit){
  const bin=x=>Math.floor(x/gridSize);
  for(let x=bin(min.x);x<=bin(max.x);x++){
    for(let z=bin(min.z);z<=bin(max.z);z++)visit(x+4096*z);
  }
}

function paths(){
  const probes=[];
  function add(name,theta,x0,x1,z0,z1,y,slope=0){
    const skew=new Matrix4().set(1,0,0,0, slope,1,0,y-x0*slope, 0,0,1,0, 0,0,0,1);
    const toWorld=new Matrix4().makeRotationY(theta*rad).multiply(skew);
    const box=new Box3(V(x0,-below,z0),V(x1,above,z1));
    probes.push({name,box,toLocal:toWorld.clone().invert(),region:box.clone().applyMatrix4(toWorld)});
  }
  for(const area of trunks){
    const name='Level '+area.number;
    // Bound every half-degree arc continuously, including the sagitta.
    // This covers the invisible backs of both the lining and floor plates.
    const span=rad/4;
    for(let i=0;i<720;i++){
      const theta=(i+.5)/2,t=(area.r+hullHalf)*Math.sin(span);
      add(name+' loop '+theta,theta,(area.r-hullHalf)*Math.cos(span),area.r+hullHalf,-t,t,area.loopY);
    }
    for(const theta of trunkAxes){
      const cuts=[throat,318,348,area.r];
      for(let i=1;i<cuts.length;i++){
        const start=cuts[i-1],end=cuts[i],sections=Math.ceil((end-start)/12);
        for(let j=0;j<sections;j++){
          const a=start+(end-start)*j/sections,b=start+(end-start)*(j+1)/sections;
          const ya=trunkDatum(area,a),yb=trunkDatum(area,b);
          add(name+' arm '+theta+' at '+a.toFixed(1),theta,a,b,-hullHalf,hullHalf,ya,(yb-ya)/(b-a));
        }
      }
      if(!area.feeds.length)continue;
      for(const x of branches)add(name+' branch '+theta+' at '+x,theta,x-hullHalf,x+hullHalf,-edgeOffset-hullHalf,edgeOffset+hullHalf,area.y);
      for(const side of [-edgeOffset,edgeOffset]){
        for(let i=1;i<branches.length;i++){
          add(name+' bypass '+theta+' / '+side,theta,branches[i-1],branches[i],side-hullHalf,side+hullHalf,area.y);
        }
      }
    }
    for(const {id,theta} of area.feeds)add(id,theta,area.r,trunkEnd,-hullHalf,hullHalf,area.loopY);
  }
  return probes;
}

function intersections(root,probes){
  const bins=new Map(), extent=new Box3();
  for(const probe of probes){
    extent.union(probe.region);
    traverseCells(probe.region,k=>{
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(probe);
    });
  }

  const face=new Triangle(), transformed=new Triangle();
  const bounds=new Box3(), hits=[];
  let faceId=0;
  root.updateMatrixWorld(true);
  root.traverse(mesh=>{
    if(!mesh.isMesh||hits.length>=18)return;
    const {geometry,matrixWorld}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    if(!bounds.copy(geometry.boundingBox).applyMatrix4(matrixWorld).intersectsBox(extent))return;
    const {index,attributes:{position}}=geometry;
    const points=position.clone().applyMatrix4(matrixWorld), ids=index?.array;
    for(let i=0;i<(ids?.length??points.count)&&hits.length<18;i+=3){
      faceId++;
      face.a.fromBufferAttribute(points,ids?ids[i]:i);
      face.b.fromBufferAttribute(points,ids?ids[i+1]:i+1);
      face.c.fromBufferAttribute(points,ids?ids[i+2]:i+2);
      bounds.makeEmpty().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c);
      if(!extent.intersectsBox(bounds))continue;
      traverseCells(bounds,k=>{
        for(const probe of bins.get(k)??[]){
          if(probe.last===faceId)continue;
          probe.last=faceId;
          if(!probe.region.intersectsBox(bounds))continue;
          transformed.a.copy(face.a).applyMatrix4(probe.toLocal);
          transformed.b.copy(face.b).applyMatrix4(probe.toLocal);
          transformed.c.copy(face.c).applyMatrix4(probe.toLocal);
          if(!probe.box.intersectsTriangle(transformed))continue;
          hits.push({route:probe.name,obstacle:mesh.parent.name+' / '+mesh.material.name,
            triangle:[face.a,face.b,face.c].map(p=>p.toArray().map(x=>+x.toFixed(4)))});
        }
      });
    }
  });
  return hits;
}

let built;
function hull(){return built??=station();}

test('both maintenance circuits, six arms and lower branches clear the fitted station skin',t=>{
  const probes=paths();
  const hits=intersections(hull(),probes);
  assert.equal(hits.length,0,hits.map(hit=>JSON.stringify(hit)).join('\n'));
  assert.equal(trunks[0].feeds.length,132);
  assert.equal(branches.length,22);
  t.diagnostic(probes.length+' swept volumes clear the actual hull and fitted collars');
});

test('the adjacent pressure skins and crossover covers remain at both crawlway levels',()=>{
  const root=hull();
  const ray=new Raycaster();
  function pierce(part,theta,x,y,z,dx,dy,far){
    const angle=theta*rad,up=V(0,1,0);
    ray.set(V(x,y,z).applyAxisAngle(up,angle),V(dx,dy,0).applyAxisAngle(up,angle));
    ray.far=far;
    return ray.intersectObject(part)[0];
  }
  for(const area of trunks){
    for(const theta of trunkAxes){
      for(const side of [-1,1]){
        assert.ok(pierce(root.getObjectByName('Habitat ring'),theta,286,area.y+.7,side*1.02,1,0,5),
          'Habitat skin next to throat '+theta+' on L'+area.number);
        assert.ok(pierce(root.getObjectByName('Docking ring'),theta,627,area.loopY+.7,side*1.02,1,0,5),
          'Docking skin next to arm '+theta+' on L'+area.number);
      }
      for(const side of [-1,1]){
        for(const x of [289.26,500,630]){
          const cover=pierce(root.getObjectByName('Crossovers'),theta,x,side*40,0,0,-side,35);
          assert.ok(cover&&side*cover.point.y>=9.40,'Crossover roof or belly over opening '+theta+' / '+x);
        }
      }
    }
  }
});
