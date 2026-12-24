import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {buildEscapeGallery} from '../src/escape-gallery.js';
import {buildEscapeApproach} from '../src/escape-stairs.js';
import {finishes} from '../src/interior-finishes.js';
import {rescueBanks} from '../src/rescue-plan.js';
import {resolve} from '../src/walk.js';

const m=finishes();
const banks=rescueBanks.map(bank=>{
  const {mesh,edges}=buildEscapeGallery(m,bank);
  mesh.updateWorldMatrix(true,true);
  const walls=edges.map(([x1,z1,x2,z2,r])=>({x1,z1,x2,z2,r}));
  return {bank,mesh,walls};
});
const point=(...value)=>new Vector3(...value);
const ray=(mesh,start,dir,far)=>new Raycaster(point(...start),point(...dir),0,far).intersectObject(mesh);
const near=(n,target,e=.012,where='')=>assert.ok(Math.abs(n-target)<e,where+' '+n+' vs '+target);

test('all 13 gallery gates and 47 installed craft have reversible standing access',()=>{
  let boats=0;
  for(const {bank,mesh,walls} of banks){
    const {gallery,face,podX,gate,offsets,id}=bank;
    const aisle=(gallery+face)/2;
    const gateCenter=(gate[0]+gate[1])/2;
    const bounds=new Box3().setFromObject(mesh,true);
    near(bounds.min.x,gallery-.010);
    near(bounds.max.y,2.80);
    assert.ok(mesh.children.length<19,id+' material batches');
    for(const t of offsets){
      boats++;
      const start=[gallery,gateCenter],path=[start,[aisle,gateCenter],[aisle,t],[podX,t]];
      for(const points of [path,path.slice().reverse()])for(let i=1;i<points.length;i++){
        const [a,b]=[points[i-1],points[i]];
        const hit=resolve(a,[b[0]-a[0],b[1]-a[1]],walls);
        near(hit[0],b[0],.003,id);near(hit[1],b[1],.003,id);
      }

      for(const [x,z] of path){
        const floor=ray(mesh,[x,.042,z],[0,-1,0],.10)[0];
        near(floor?.point.y,0,.012,id+' at '+[x,z]);
        const roof=ray(mesh,[x,.02,z],[0,1,0],3.00)[0];
        assert.ok(roof?.point.y>=2.05,id+' '+[x,z]);
      }
      for(let i=0;i<=22;i++){
        const x=face-.30+(podX-face+.30)*i/22;
        for(const z of [t-.24,t,t+.24]){
          const floor=ray(mesh,[x,.042,z],[0,-1,0],.10)[0];
          near(floor?.point.y,0,.012,id+' deck seam at '+[x,z]);
          const roof=ray(mesh,[x,.02,z],[0,1,0],3.00)[0];
          assert.ok(roof?.point.y>=2.05,id+' standing aisle at '+[x,z]);
        }
      }
    }
  }
  assert.equal(boats,47);
});

test('each real approach and gallery share a level threshold with full standing room',()=>{
  for(const {bank,mesh} of banks){
    const {mesh:stem}=buildEscapeApproach(m,bank);
    stem.position.y=bank.entryY-bank.boardY;
    stem.updateWorldMatrix(true,true);
    const gateCenter=(bank.gate[0]+bank.gate[1])/2;
    for(const z of [gateCenter-.24,gateCenter,gateCenter+.24]){
      for(const dx of [-.15,-.013,0,.015,.15]){
        const x=bank.gallery+dx;
        const floors=[stem,mesh].flatMap(part=>ray(part,[x,.042,z],[0,-1,0],.10));
        assert.ok(floors.some(h=>Math.abs(h.point.y)<.012),bank.id+' threshold at '+[x,z]);
      }
      for(const y of [.20,1.54,2.32]){
        for(const part of [stem,mesh]){
          const blocked=ray(part,[bank.gallery-.11,y,z],[1,0,0],.25);
          assert.equal(blocked.length,0,bank.id+' gate at '+[y,z]);
        }
      }
    }
  }
});

test('each well provides two unobstructed observations and an open liner interface',()=>{
  const low={habitat:-1.70,lower:-1.28,docking:-.65};
  for(const {bank,mesh} of banks){
    const {kind,face,podX,half,offsets,id}=bank;
    const edge=podX+half;
    for(const t of offsets){
      for(const side of [-1,1]){
        const z=t+side*1.154;
        const seen=ray(mesh,[face-.459,1.714,z],[1,0,0],1.5);
        assert.equal(seen[0]?.object.material.name,'Boarding gallery observation glazing',id+' reveal at '+z);
        assert.ok(seen.some(h=>!h.object.material.transparent&&h.point.x>face+.10),id+' craft visible at '+z);
      }
      if(kind==='upper'){
        for(const side of [-1,1]){
          assert.equal(ray(mesh,[edge-.16,.93,t+side*(half-.13)],[1,0,0],.26).length,0,id+' open radial join');
        }
        const roof=ray(mesh,[edge-.20,2.60,t],[0,-1,0],.18)[0];
        near(roof?.point.y,2.58);
      }else{
        const y=low[kind],x=face+.11,z=t+half-.13;
        assert.equal(ray(mesh,[x,y+.09,z],[0,-1,0],.18).length,0,id+' open vertical join');
        const wall=ray(mesh,[x,y+.026,z],[0,0,1],.25)[0];
        near(wall?.point.z,t+half);
      }
    }
  }
});
