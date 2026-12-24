import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {heightAt,innerGrade,outerGrade,walkGrade} from '../src/elevations.js';
import {spokeRooms} from '../src/freight-plan.js';
import {interior} from '../src/interior.js';
import {placeDecks} from '../src/place-decks.js';
import {deck,half,spokes} from '../src/ring-layout.js';
import {visitorRadius} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const skin=assembledStation(),rooms=placeDecks(interior()),network=rooms.network;
const hullLinks=skin.getObjectByName('Crossovers').children;
const storeRooms=spokeRooms.filter(site=>site.kind==='stores');
const yUp=new Vector3(0,1,0),yDown=new Vector3(0,-1,0),ray=new Raycaster();
const origin=new Vector3(),axis=new Vector3(),r=visitorRadius;
const foot=.045,head=2.05,floorTolerance=.003;

function meshes(roots,inverse){
  const entries=[];
  for(const root of roots)root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const {geometry}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const bounds=geometry.boundingBox.clone().applyMatrix4(
      new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
    entries.push({mesh,bounds});
  });
  return entries;
}

function spokeSurvey(spoke){
  const basis=new Matrix4().makeRotationY(spoke.angle),inverse=basis.clone().invert();
  const branch=spoke.theta===0
    ?network.root.children.filter(o=>o.name==='Passenger deck and junctions'||o.name.startsWith('Crossover '))
    :[network.root.getObjectByName((spoke.primary?'Major':'Minor')+' crossover '+spoke.theta)];
  const hull=hullLinks.find(o=>axis.set(1,0,0).transformDirection(o.matrixWorld)
    .distanceTo(origin.set(1,0,0).transformDirection(basis))<1e-8);
  assert.ok(hull&&branch.length&&branch.every(Boolean),'Missing spoke '+spoke.theta);
  const outerSkin=spoke.primary?[hull,skin.getObjectByName('Habitat ring')]:[hull];
  const exterior=indexStructure(...outerSkin);
  return {basis,inverse,corridor:meshes(branch,inverse),exterior};
}

function trace(entries,basis,x,y,z,direction,far){
  origin.set(x,y,z).applyMatrix4(basis);
  ray.set(origin,direction);
  ray.far=far;
  const candidates=[];
  for(const {mesh,bounds:{min,max}} of entries){
    if(x<min.x-1e-5||x>max.x+1e-5||z<min.z-1e-5||z>max.z+1e-5)continue;
    if(direction.y<0?(max.y<y-far||min.y>y):(min.y>y+far||max.y<y))continue;
    candidates.push(mesh);
  }
  return ray.intersectObjects(candidates,false)[0];
}

function floorAt(entries,basis,x,z,y,label){
  const hit=trace(entries,basis,x,y+.08,z,yDown,.16);
  assert.ok(hit,'Missing floor at '+label);
  assert.ok(Math.abs(hit.point.y-y)<=floorTolerance,label+' floor Y'+hit.point.y.toFixed(5)+' expected '+y.toFixed(5));
}
function overheadAt(entries,basis,x,z,y,label){
  const hit=trace(entries,basis,x,y+foot,z,yUp,9);
  assert.ok(hit,'Missing overhead lining at '+label);
  assert.ok(hit.point.y-y>=head,label+' headroom '+(hit.point.y-y).toFixed(3)+' m on '+hit.object.name);
}

function stations(profile,start,end){
  const picks=new Set();
  const count=Math.ceil((end-start)/.75);
  for(let i=0;i<=count;i++)picks.add(start+(end-start)*i/count);
  for(const [x] of profile)if(x>=start&&x<=end){
    for(const offset of [-.24,-.012,0,.012,.24])picks.add(x+offset);
  }
  return picks;
}

function clearGradedSkin(exterior,basis,profile,start,end){
  const limits=[start,...profile.map(([x])=>x).filter(x=>x>start&&x<end),end];
  for(let i=1;i<limits.length;i++){
    const a=limits[i-1],b=limits[i],y=heightAt(profile,a);
    const shear=new Matrix4();
    shear.elements[1]=(heightAt(profile,b)-y)/(b-a);
    shear.setPosition(a,deck+y,0);
    assert.deepEqual(exterior(basis.clone().multiply(shear),
      clearanceBox(0,b-a,foot,head,-r,r),[],1),[],'Pressure skin at R'+a.toFixed(3)+' to '+b.toFixed(3));
  }
}

test('the placed crossover grades retain floor support and body clearance on all six spokes',async t=>{
  for(const spoke of spokes)await t.test(spoke.theta+'° spoke',()=>{
    const {basis,corridor,exterior}=spokeSurvey(spoke);
    const profile=spoke.primary?walkGrade:innerGrade;
    const stretches=[[120.5,214.5]];
    if(spoke.primary)stretches.push([292.5,544.5]);
    const floors=corridor.filter(({mesh})=>mesh.material.name==='Slate deck');
    for(const [start,end] of stretches){
      for(const x of stations(profile,start,end))for(const z of [-r,0,r]){
        const y=deck+heightAt(profile,x),label='R'+x.toFixed(3)+', transverse '+z;
        floorAt(floors,basis,x,z,y,label);
        overheadAt(corridor,basis,x,z,y,label);
      }
      clearGradedSkin(exterior,basis,profile,start,end);
    }
  });
});

test('all 108 store thresholds join the graded landings to level room floors',async t=>{
  assert.equal(storeRooms.length,108);
  for(const spoke of spokes.filter(s=>s.primary))await t.test(spoke.theta+'° stores',()=>{
    const {basis,inverse,corridor,exterior}=spokeSurvey(spoke);
    const corridorFloors=corridor.filter(({mesh})=>mesh.material.name==='Slate deck');
    for(const site of storeRooms.filter(site=>site.spoke===spoke)){
      const room=network.freight.getObjectByName(site.id);
      assert.ok(room,site.id);
      const own=meshes([room],inverse),roomFloors=own.filter(({mesh})=>mesh.material.name==='Slate deck');
      const support=[...corridorFloors,...roomFloors],cover=[...corridor,...own];
      const y=deck+heightAt(outerGrade,site.x);
      for(const along of [-1.72,0,1.72])for(const depth of [-.42,-.07,0,.07,.42,1.25]){
        const x=site.x+site.sign*along,z=site.sign*(half+depth);
        const label=site.id+' threshold at '+[along,depth];
        floorAt(support,basis,x,z,y,label);
        overheadAt(cover,basis,x,z,y,label);
      }
      for(const along of [-3.5,0,3.5])for(const depth of [2,8,16,21]){
        const x=site.x+site.sign*along,z=site.sign*(half+depth);
        floorAt(roomFloors,basis,x,z,y,site.id+' interior at '+[along,depth]);
      }
      const wall=[site.sign*(half-.42),site.sign*(half+1.25)].sort((a,b)=>a-b);
      assert.deepEqual(exterior(basis,clearanceBox(site.x-1.72,site.x+1.72,y+foot,y+head,...wall),[],1),
        [],site.id+' pressure skin in the threshold');
    }
  });
});
