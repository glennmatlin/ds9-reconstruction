import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Raycaster,Vector3} from 'three';
import {family,familyPanes} from '../src/family-plan.js';
import {familyLiners} from '../src/family-bays.js';
import {depth,floors,panes,planIndex} from '../src/housing-plan.js';
import {interior} from '../src/interior.js';
import {observationGlass} from '../src/passages.js';
import {residentialSkin,skinPoint} from '../src/residential-skin.js';
import {deck,home,locate,paneCenters,relative,ringLevel} from '../src/ring-layout.js';
import {materials} from '../src/station.js';
import {resolve,stops,walker,wallIndex} from '../src/walk.js';

const geo=interior();
const visitor=walker(geo);
visitor.resize(1440,900);
const near=geo.network.windowControl;
const filterRoot=geo.network.root;
const query=geo.walls.map(wallIndex);
const V=(x,y,z)=>new Vector3(x,y,z);
const initial='Family quarters · pane 5';

const installed=new Map(geo.network.housing.apartments.map(apt=>[apt.room,apt]));
const fixed=[{
  id:'Family quarters',pose:family,z:-.008,w:1.307,y:deck,level:ringLevel,kind:'family',
  centers:familyLiners.map(p=>p.x),
  targets:[geo.root.getObjectByName('Level 13 five-bay family apartment'),
    geo.root.getObjectByName('Family quarters · viewport liners')]
},{
  id:'Crew quarters',pose:home,z:12.665,w:1.307,y:deck,level:ringLevel,kind:'crew',centers:paneCenters,
  targets:[geo.root.getObjectByName('Habitat Ring resident quarters'),
    geo.root.getObjectByName('Crew quarters · viewport liners')]
}];

function windows(){
  const count=new Map();
  return [...fixed.flatMap(room=>room.centers.map((x,i)=>pane(room,x,i))),...panes.map(p=>{
    const {room,u}=p,i=count.get(room.id)??0;
    count.set(room.id,i+1);
    const {unit}=installed.get(room);
    return pane({...room,z:depth-.16,w:1.08,targets:[unit],kind:[room.side,planIndex(room)].join('/')},u,i,p);
  })];
}

function pane(room,x,index,opening){
  const key=room.id+' · pane '+(index+1);
  const side=Math.sign(x||1);
  if(room.kind==='family'){
    const liner=familyLiners[index];
    const [wx,wz]=locate(family,liner.x,liner.z);
    room={...room,pose:{x:wx,z:wz,angle:family.angle+liner.angle}};
    x=0;
  }
  const u=x-side*(room.w+.171);
  const [wx,wz]=locate(room.pose,u,room.z-.123);
  const button=V(wx,room.y+1.467,wz);
  return {room,x,u,key,button,index,opening};
}

function legal(p,point){
  const local=query[p.room.level](point,[0,0]);
  const [x,z]=resolve(point,[0,0],local);
  return Math.hypot(x-point[0],z-point[1])<1e-7;
}

function sight(p,point){
  const eye=V(point[0],p.room.y+1.64,point[1]);
  const v=p.button.clone().sub(eye),d=v.length();
  const ray=new Raycaster(eye,v.normalize(),0,d+.015);
  const [hit]=ray.intersectObjects(p.room.targets,true);
  return hit?.object.material.name==='Turquoise display'&&hit.point.distanceTo(p.button)<.004;
}

function stand(p){
  const {room,x,u,key}=p;
  // In window bedrooms a divider can sit next to the panel. Step onto
  // the same side of it as the pane and look across to the button.
  for(const d of [.85,1.17,1.5,1.9,2.25])for(const blend of [0,.2,.38,.60,.82,1]){
    const point=locate(room.pose,u+blend*(x-u),room.z-d);
    if(legal(p,point)&&near(room.level,point)?.key===key&&sight(p,point))return point;
  }
}

function look(p,point){
  const [x,z]=point;
  const dx=p.button.x-x,dz=p.button.z-z,dy=p.button.y-p.room.y-1.64;
  const slot=stops.length;
  // Enter at a collision-tested point. All aiming and interactions then use
  // the same walker methods as the running first-person view.
  stops.push({name:p.key,level:p.room.level,point,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))});
  try{visitor.jump(slot);}finally{stops.pop();}
  assert.equal(visitor.floor,p.room.level);
}

function hit(target){
  const p=target.clone().project(visitor.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1);
  return visitor.panelHit((p.x+1)/2,(1-p.y)/2);
}

const all=windows();

test('every Habitat viewport resolves at its center and its control pocket with independent state',()=>{
  assert.equal(all.length,2272);
  assert.equal(new Set(all.map(p=>p.key)).size,2272);
  assert.deepEqual(filterRoot.children.filter(o=>o.visible&&o.name.endsWith(' privacy filter')).map(o=>o.name),
    [initial+' privacy filter']);
  const controls=all.map(p=>{
    const {room,x,u,key,button}=p;
    const center=near(room.level,locate(room.pose,x,room.z-1.16));
    const pocket=near(room.level,locate(room.pose,u,room.z-.86));
    assert.equal(center?.key,key,'Pane center: '+key);
    assert.equal(pocket?.key,key,'Control pocket: '+key);
    assert.equal(pocket.hit(button),true,key+' painted hit target');
    const [wx,wz]=locate(room.pose,x,room.z-.12);
    assert.equal(pocket.hit(V(wx,button.y,wz)),false,key+' transparent pane accepted a button click');
    assert.equal(pocket.active(),key===initial,key+' initial state');
    assert.equal(pocket.label,key===initial?'Clear window':'Shade window');
    for(const {level} of floors)if(level!==room.level){
      assert.notEqual(near(level,locate(room.pose,x,room.z-1.16))?.key,key,key+' leaked across decks');
    }
    return pocket;
  });
  // Checkerboard the controls by pane and apartment rather than toggling
  // adjacent panes or all windows of one room to the same state.
  for(const parity of [0,1]){
    const change=controls.filter(({key},i)=>key!==initial&&(i+Math.floor(i/7))%2===parity);
    const changed=new Set(change.map(p=>p.key));
    for(const p of change)p.toggle();
    for(const p of controls)assert.equal(p.active(),p.key===initial||changed.has(p.key),p.key);
    for(const p of change)p.toggle();
    for(const p of controls)assert.equal(p.active(),p.key===initial,p.key);
  }
});

test('physical privacy plates can be reached from their own rooms and clicked in first person',t=>{
  geo.root.updateMatrixWorld(true);
  const samples=new Map();
  const misses=[];
  for(const {room,unit,fit} of installed.values()){
    const template=geo.network.housing.plans[planIndex(room)].mesh;
    assert.deepEqual(unit.position.toArray(),[room.pose.x,0,room.pose.z]);
    assert.equal(unit.rotation.y,room.pose.angle);
    assert.ok(template.children.length===fit.children.length&&fit.children.every((mesh,i)=>
      mesh.geometry===template.children[i].geometry),room.id+' uses an untested geometry variant');
  }
  for(const p of all){
    const sampleKey=p.room.kind+'/'+p.index;
    if(p.room.kind==='family'||p.room.kind==='crew'||!samples.has(sampleKey)){
      const point=stand(p);
      if(!point){misses.push(p.key);continue;}
      samples.set(sampleKey,{p,point});
    }else{
      const sample=samples.get(sampleKey);
      const point=locate(p.room.pose,...relative(sample.p.room.pose,sample.point));
      if(!legal(p,point)||near(p.room.level,point)?.key!==p.key){
        if(!stand(p))misses.push(p.key);
      }
    }
  }
  assert.deepEqual(misses,[],'Windows with no collision-free sightline to the control');
  const groups=new Set();
  for(const {p,point} of samples.values()){
    if(groups.has(p.room.kind)&&p.room.kind!=='family')continue;
    groups.add(p.room.kind);
    look(p,point);
    const started=p.key===initial;
    const context=()=>visitor.context();
    assert.equal(context(),started?'Clear window':'Shade window',p.key);
    assert.equal(hit(p.button),true,p.key+' clickable painted plate');
    // This is the same default action dispatched for E and the successful
    // panel hit by main.js.
    visitor.use();
    assert.equal(context(),started?'Shade window':'Clear window',p.key);
    const filter=filterRoot.children.find(o=>o.name===p.key+' privacy filter');
    assert.equal(filter?.visible,!started,p.key);
    visitor.use();
    assert.equal(filter.visible,started,p.key);
  }
  assert.ok(groups.has('family')&&groups.has('crew')&&groups.size>=6);
  for(const side of [-1,1])for(const size of [0,1]){
    assert.ok(groups.has(side+'/'+size)||groups.has(side+'/'+(size+2)),[side,size]);
  }
  t.diagnostic('Physical first-person clicks covered '+groups.size+' room types and both states of family window 5');
});

test('the privacy filter leaves the original exterior glazing transparent in both states',()=>{
  const surface=new Group();
  residentialSkin(surface,materials(),panes);
  surface.add(observationGlass());
  surface.updateMatrixWorld(true);
  const samples=[all.find(p=>p.key===initial),all.find(p=>p.room.kind==='crew'),
    ...[-1,1].map(side=>all.find(p=>p.opening?.side===side))];
  for(const p of samples){
    let target;
    if(p.opening){
      const {side,theta,y}=p.opening;
      target=V(...skinPoint(side,theta,0,y));
    }else{
      const [x,z]=p.room.kind==='family'?locate(familyPanes[p.index],0,.172):locate(home,p.x,15.025);
      target=V(x,deck+1.64,z);
    }
    const [x,z]=locate(p.room.pose,p.x,p.room.z-.75);
    const start=V(x,p.room.y+1.64,z),dir=target.clone().sub(start).normalize();
    const ray=new Raycaster(start,dir,0,start.distanceTo(target)+.08);
    const read=()=>{
      const lens=ray.intersectObject(surface,true).find(hit=>{
        const m=hit.object.material;
        const material=Array.isArray(m)?m[hit.face.materialIndex]:m;
        return /^(Habitat pressure glass|Habitat residential glazing)$/.test(material.name);
      });
      assert.ok(lens,p.key+' glazing remains in the exterior window');
      const m=lens.object.material;
      const glass=Array.isArray(m)?m[lens.face.materialIndex]:m;
      return {glass,state:[glass.transparent,glass.opacity,glass.depthWrite,lens.distance]};
    };
    const control=near(p.room.level,[x,z]);
    const before=read();
    assert.equal(before.state[0],true);
    assert.ok(before.state[1]>0&&before.state[1]<1);
    assert.equal(before.state[2],false);
    control.toggle();
    const after=read();
    assert.equal(after.glass,before.glass);
    assert.deepEqual(after.state,before.state);
    control.toggle();
  }
});
