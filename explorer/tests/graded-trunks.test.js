import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {axial,heightAt,outerGrade} from '../src/elevations.js';
import {interior} from '../src/interior.js';
import {placeDecks} from '../src/place-decks.js';
import {trunkHalf,trunkHeight,trunks} from '../src/trunk-plan.js';
import {runLength,trunkSections} from '../src/trunk-sections.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const up=v(0,1,0);
const width=trunkHalf-.035,feet=.012,head=trunkHeight-.015;
const binSize=12;

function cells({min,max},visit,size=binSize){
  const bin=x=>Math.floor(x/size);
  for(let x=bin(min.x);x<=bin(max.x);x++)
    for(let z=bin(min.z);z<=bin(max.z);z++)visit(x+4096*z);
}

function trunkSweeps({area,floor}){
  const sweeps=[];
  for(const run of trunkSections(area)){
    const {a,b,kind,start,end}=run;
    const r=runLength(run);
    const [x,z]=a.center;
    const dx=(b.center[0]-x)/r,dz=(b.center[1]-z)/r;
    const y=a.y,dy=(b.y-a.y)/r;
    const from=start ? .38 : 0,to=end ? r-.38 : r;
    const positions=[from,to];
    const first=axial(x,z),last=axial(...b.center);
    for(const [grade] of outerGrade){
      if(grade>Math.min(first,last)&&grade<Math.max(first,last))
        positions.push(r*(grade-first)/(last-first));
    }
    positions.sort((a,b)=>a-b);
    const rise=(along,across)=>heightAt(outerGrade,axial(x+along*dx-across*dz,z+along*dz+across*dx));
    for(let i=1;i<positions.length;i++){
      const left=positions[i-1],right=positions[i];
      const low=rise(left,0),high=rise(right,0),center=(left+right)/2;
      const slope=(high-low)/(right-left);
      const crossSlope=(rise(center,.01)-rise(center,-.01))/.02;
      const toWorld=new Matrix4().set(
        dx,0,-dz,x,
        dy+slope,1,crossSlope,y+low-left*slope,
        dz,0,dx,z,
        0,0,0,1,
      );
      const box=new Box3(v(left,feet,-width),v(right,head,width));
      const at=v(center,0,0).applyMatrix4(toWorld);
      sweeps.push({floor,kind,area,box,toWorld,toLocal:toWorld.clone().invert(),at,
        region:box.clone().applyMatrix4(toWorld)});
    }
  }
  return sweeps;
}

const point=p=>p.toArray().map(n=>n.toFixed(3)).join(', ');
const location=({area,kind},p)=>'L'+area.number+' '+kind+' at ['+point(p)+']';
const source=mesh=>{
  const names=[];
  for(let o=mesh;o&&names.length<3;o=o.parent)if(o.name)names.push(o.name);
  return names.reverse().concat(mesh.material.name).join(' / ');
};

function obstructions(root,sweeps){
  const byCell=new Map(),extents=new Box3();
  for(const sweep of sweeps){
    extents.union(sweep.region);
    cells(sweep.region,key=>{
      if(!byCell.has(key))byCell.set(key,[]);
      byCell.get(key).push(sweep);
    });
  }
  const face=new Triangle(),local=new Triangle(),bounds=new Box3(),mid=v();
  const seen=new Set(),blocked=new Map();
  root.updateMatrixWorld(true,true);
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry,matrixWorld}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    if(!bounds.copy(geometry.boundingBox).applyMatrix4(matrixWorld).intersectsBox(extents))return;
    let nearRoute=false;
    cells(bounds,key=>{
      if(!nearRoute)nearRoute=(byCell.get(key)??[]).some(sweep=>sweep.region.intersectsBox(bounds));
    });
    if(!nearRoute)return;
    const points=geometry.attributes.position.clone().applyMatrix4(matrixWorld);
    const ids=geometry.index?.array;
    const read=(dst,i)=>dst.fromBufferAttribute(points,ids?ids[i]:i);
    for(let i=0;i<(ids?.length??points.count);i+=3){
      read(face.a,i);
      read(face.b,i+1);
      read(face.c,i+2);
      bounds.makeEmpty().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c);
      if(!extents.intersectsBox(bounds))continue;
      seen.clear();
      cells(bounds,key=>{
        for(const sweep of byCell.get(key)??[]){
          if(seen.has(sweep)||!sweep.region.intersectsBox(bounds))continue;
          seen.add(sweep);
          local.a.copy(face.a).applyMatrix4(sweep.toLocal);
          local.b.copy(face.b).applyMatrix4(sweep.toLocal);
          local.c.copy(face.c).applyMatrix4(sweep.toLocal);
          if(!sweep.box.intersectsTriangle(local))continue;
          const label=source(mesh),key=sweep.area.number+':'+sweep.kind+':'+label;
          if(blocked.has(key))continue;
          mid.copy(sweep.at).addScaledVector(up,.7);
          face.closestPointToPoint(mid,mid);
          blocked.set(key,location(sweep,mid)+' intersects '+label);
        }
      });
    }
  });
  return [...blocked.values()];
}

function linerSamples(sweeps){
  const byFloor=new Map();
  for(const sweep of sweeps){
    const {floor,box,toWorld,kind}=sweep;
    if(!byFloor.has(floor))byFloor.set(floor,[]);
    const left=box.min.x,right=box.max.x,length=right-left;
    const positions=new Set([.5]);
    const turn=kind==='junction'||kind==='cross'||kind==='edge';
    const incline=outerGrade.some(([u])=>Math.abs(axial(sweep.at.x,sweep.at.z)-u)<length/2+2);
    const insets=turn||incline?[.018,.18,.61]:[.035];
    for(const inset of insets){
      if(inset>=length/2)continue;
      positions.add(inset/length).add(1-inset/length);
    }
    for(let j=1,n=Math.ceil(length/9);j<n;j++)positions.add(j/n);
    for(const along of positions)for(const across of [0,-width+.03,width-.03]){
      const p=v(left+length*along,0,across).applyMatrix4(toWorld);
      byFloor.get(floor).push({sweep,p,down:-Infinity,up:Infinity});
    }
  }
  return byFloor;
}

// A vertical probe meets a triangle at the height of its XZ barycentric point.
function traceLining(floor,samples){
  const bins=new Map(),size=3;
  for(const sample of samples){
    const {x,z}=sample.p,key=Math.floor(x/size)+4096*Math.floor(z/size);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(sample);
  }
  const a=v(),b=v(),c=v(),bounds=new Box3();
  floor.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry,matrixWorld}=mesh;
    const points=geometry.attributes.position.clone().applyMatrix4(matrixWorld);
    const ids=geometry.index?.array;
    const read=(dst,i)=>dst.fromBufferAttribute(points,ids?ids[i]:i);
    for(let i=0;i<(ids?.length??points.count);i+=3){
      read(a,i);read(b,i+1);read(c,i+2);
      const abx=b.x-a.x,abz=b.z-a.z,acx=c.x-a.x,acz=c.z-a.z;
      const determinant=abx*acz-abz*acx;
      if(Math.abs(determinant)<1e-12)continue;
      bounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      cells(bounds,key=>{
        for(const sample of bins.get(key)??[]){
          const {x,y,z}=sample.p;
          const ax=x-a.x,az=z-a.z;
          const u=(ax*acz-az*acx)/determinant,w=(abx*az-abz*ax)/determinant;
          if(Math.min(u,w,1-u-w)<-1e-7)continue;
          const offset=a.y+u*(b.y-a.y)+w*(c.y-a.y)-y;
          if(offset<.7)sample.down=Math.max(sample.down,offset);
          else sample.up=Math.min(sample.up,offset);
        }
      },size);
    }
  });
}

function lining(sweeps){
  const errors=new Map();
  let checked=0;
  for(const [floor,samples] of linerSamples(sweeps)){
    traceLining(floor,samples);
    for(const sample of samples)for(const [name,dy,low,high] of [
      ['floor',sample.down,-.012,.012],
      ['overhead',sample.up,trunkHeight-.010,trunkHeight+.09],
    ]){
      checked++;
      const {sweep,p}=sample;
      const label=sweep.area.number+':'+sweep.kind+':'+name;
      if(dy>=low&&dy<=high||errors.has(label))continue;
      errors.set(label,location(sweep,p)+' '+name+' offset '+(Number.isFinite(dy)?dy.toFixed(3)+' m':'missing'));
    }
  }
  return {checked,errors:[...errors.values()]};
}

test('the published trunks have a continuous floor, overhead and clear crawl envelope',t=>{
  const rooms=placeDecks(interior());
  const sweeps=rooms.network.trunks.flatMap(trunkSweeps);
  assert.equal(rooms.network.trunks.length,trunks.length);
  const pressure=obstructions(assembledStation(),sweeps);
  t.diagnostic(pressure.length+' pressure-skin conflicts over '+sweeps.length+' sections');
  const occupied=obstructions(rooms.root,sweeps);
  t.diagnostic(occupied.length+' interior conflicts');
  const {checked,errors}=lining(sweeps);
  const issues=[...errors.slice(0,12),...pressure.slice(0,12),...occupied.slice(0,12)];
  assert.equal(issues.length,0,issues.slice(0,24).join('\n'));
  t.diagnostic(checked+' physical liner checks');
});
