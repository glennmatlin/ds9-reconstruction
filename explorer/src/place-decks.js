import {Box3,Vector3} from 'three';
import {elevation,armHeight,walkGrade,outerGrade,innerGrade} from './elevations.js';
import {gradeMesh} from './grade-mesh.js';
import {freightAt} from './freight-plan.js';
import {half} from './ring-layout.js';

const {core,habitat}=elevation;
export function passengerRise(x,z){
  const store=freightAt([x,z]);
  if(store?.kind==='stores'&&Math.abs(x*Math.sin(store.spoke.angle)+z*Math.cos(store.spoke.angle))>=half-.01){
    return armHeight(store.pose.x,store.pose.z);
  }
  return armHeight(x,z,walkGrade);
}

const initialRise=({x,y,z})=>Math.abs(y)>60&&Math.hypot(x,z)>240?0:armHeight(x,z);
const constant=h=>()=>h;
function move(obj,rise){
  obj.position.y+=rise;
  obj.userData.rise=rise;
}

// Project the local X and Z basis on a fixed station spoke. The parts
// are already batched in rigid, upright frames at this point.
function slope(obj,profile,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  obj.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.matrixWorld.elements;
    const u=i=>m[i]*c+m[i+2]*s;
    if(Math.abs(m[5]-1)>1e-6||Math.abs(m[1])+Math.abs(m[9])>1e-6)
      throw Error('Unexpected oriented deck '+obj.name);
    gradeMesh(o,profile,[u(0),u(8),u(12)]);
  });
}

function trunk(floor){
  const box=new Box3(),center=new Vector3();
  for(const chunk of floor.children){
    box.setFromObject(chunk).getCenter(center);
    const interval=2*Math.PI/3;
    const theta=interval*Math.round(Math.atan2(center.z,center.x)/interval);
    if(Math.hypot(center.x,center.z)>590)continue;
    slope(chunk,outerGrade,theta);
  }
}

function arms(obj){
  const a=obj.rotation.y;
  const minor=obj.name.startsWith('Minor');
  slope(obj,minor?innerGrade:walkGrade,-a);
}

function placeCars(network){
  const point=new Vector3(),datum=network.root.getWorldPosition(point).y;
  const change=(car,fn)=>{
    car.rise=fn;
    // Fixed shafts inherit their deck height. The through cars run in
    // the common station frame. Both riders and controls use world Y.
    car.parentRise=car.body.parent.getWorldPosition(point).y-datum;
    car.draw(car.line.stops[0].center,0,0);
  };
  change(network.express,initialRise);
  for(const car of network.pylons)change(car,initialRise);
  for(const car of network.housing.cars)change(car,constant(habitat));
  for(const car of [...network.services,...network.midcore.cars,network.upper.car,...network.delivery.cars,
    ...network.supplies.cars,...network.annex.cars,...(network.column?.cars??[]),network.arrival]){
    change(car,constant(core));
  }
}

// The Promenade and all its set interiors share the Core transform.
// Keep the child network in station coordinates so orbital vehicles,
// the six terminal decks and the pressure locks keep a single datum.
export function placeDecks(rooms){
  const {network,root}=rooms;
  if(rooms.elevation)throw Error('Station floors already placed');
  rooms.elevation=elevation;
  network.root.userData.elevation=elevation;
  root.position.y+=core;
  network.root.position.y-=core;
  root.updateMatrixWorld(true);
  for(const obj of network.root.children){
    const {name}=obj;
    if(/^(Passenger deck and junctions|Crossover |Major crossover |Minor crossover )/.test(name))arms(obj);
    else if(name.startsWith('Access circuit'))trunk(obj);
    else if(obj===network.freight){
      for(const unit of obj.children)move(unit,armHeight(unit.position.x,unit.position.z));
    }else if(obj===network.midcore.root){
      move(obj,core);
      for(const {corridor} of network.midcore.wings)if(corridor.name.endsWith('/ Habitat'))move(corridor,habitat-core);
    }else if(name==='Lifeboat stations'){
      for(const bank of obj.children)move(bank,bank.name.startsWith('Habitat')?habitat:bank.name.startsWith('Docking')?0:core);
    }else if(/^(Core circuit|Engineering |Utility |Promenade |Core transit|Ring transit cabin|Third vertical|Lower Core|Mid-Core |Upper Core|Spoke goods|Pylon lift \d+ \/ Promenade)/.test(name))move(obj,core);
    else if(/^(Habitat |Quarters entry|Level \d+ five-bay|Crew quarters|Family quarters|Launch bay|Danube passenger)/.test(name))move(obj,habitat);
    else if(!/^(Primary |Transited |Public passenger|Docking |Auxiliary berths|Pylon |Lower Pylon|Upper Pylon|Port Four|Cargo |Gallery shutter|Approach to Docking|Ore branch)/.test(name))throw Error('Unassigned elevation for '+name);
  }
  placeCars(network);
  root.updateMatrixWorld(true);
  return rooms;
}
