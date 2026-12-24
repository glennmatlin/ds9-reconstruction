import assert from 'node:assert/strict';
import test from 'node:test';
import {LatheGeometry,Matrix4,Mesh,Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {axis,locate} from '../src/ring-layout.js';
import {buildStages,materials} from '../src/station.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const upper=[43,202].map(theta=>({theta,radial:true,join:139.90,center:26.68}));
const lower=[43,202].map(theta=>({theta,radial:false,join:-.72,center:108}));
const banks=[...upper,...lower];
const stations=[-7.10,-3.55,0,3.55,7.10];
const half=1.65;
const skins=['Upper core pressure shell','Shoulder joint','Shoulder outer trim'];
const core=buildCore(materials()),ray=new Raycaster();
const pressure=skins.map(name=>core.getObjectByName(name));
const root=core.getObjectByName('Core exterior escape banks');
const nominal=pressure.map(({geometry:{parameters:{points,segments}},material})=>new Mesh(new LatheGeometry(points,segments),material));
const V=(...p)=>new Vector3(...p);
core.updateMatrixWorld(true);

function frame(bank,t=0){
  const pose=axis(bank.theta);
  const project=(a,b,d)=>{
    const [x,z]=locate(pose,bank.radial?d:bank.center+a,t+b);
    return V(x,bank.radial?bank.center+a:-d,z);
  };
  return {
    project,
    basis:new Matrix4().makeRotationY(pose.angle),
    along:project(0,0,1).sub(project(0,0,0)).normalize(),
  };
}

function part(bank,i){
  const source=bank.radial?'Radial pod covers':'Ventral pod covers';
  return root.getObjectByName(source+' · '+bank.theta+'° · '+(i+1));
}

function shot(roots,from,dir,far=12){
  ray.set(from,dir);
  ray.near=.00001;
  ray.far=far;
  return ray.intersectObjects(roots);
}

test('twenty square Core wells remove all three skin courses and keep the structural webs between apertures',t=>{
  assert.equal(root.children.length,4);
  const scan=indexStructure(...pressure);
  const extent=half-.001;
  let webs=0;
  for(const bank of banks){
    const {basis}=frame(bank);
    for(const [i,w] of stations.entries()){
      assert.ok(part(bank,i),bank.theta+'° well '+w);
      const {project,along}=frame(bank,w);
      const bounds=bank.radial?clearanceBox(139.88,143.25,bank.center-extent,bank.center+extent,w-extent,w+extent):
        clearanceBox(bank.center-extent,bank.center+extent,-8.92,-.70,w-extent,w+extent);
      assert.deepEqual(scan(basis,bounds,[],2),[],bank.theta+'° obstructed well '+[bank.radial,w]);
      if(i===4)continue;
      for(const a of [-1.51,0,1.51]){
        const p=project(a,(stations[i+1]-w)/2,bank.radial?144:9);
        assert.ok(shot(pressure,p,along.clone().negate())[0],bank.theta+'° missing pressure web '+[w,a]);
        webs++;
      }
    }
  }
  t.diagnostic(webs+' preserved shell strips between adjoining wells');
});

test('all four edges start at the agreed join and a 3 m pod envelope clears each closed well',t=>{
  let sideRays=0;
  for(const bank of banks){
    for(const [i,w] of stations.entries()){
      const well=part(bank,i),{project,basis}=frame(bank,w);
      const scan=indexStructure(well);
      const envelope=bank.radial?clearanceBox(136.75,139.75,bank.center-1.50,bank.center+1.50,w-1.50,w+1.50):
        clearanceBox(bank.center-1.50,bank.center+1.50,-.94,2.06,w-1.50,w+1.50);
      assert.deepEqual(scan(basis,envelope,[],2),[],well.name+' overlaps pod');
      const d=(bank.radial?bank.join:-bank.join)+.012;
      const origin=project(0,0,d);
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const direction=project(a,b,d).sub(origin).normalize();
        const hit=shot([well],origin,direction,1.68)[0];
        assert.match(hit?.object.name??'',/four-sided liner/,well.name+' lost lining '+[a,b]);
        assert.ok(Math.abs(hit.distance-half)<.002,well.name+' liner at '+[a,b,hit.distance]);
        sideRays++;
      }
    }
  }
  t.diagnostic(sideRays+' matching liner faces at the inner interface');
});

test('each staged escape well is sealed by a recessed panel on both faces',t=>{
  const stationCore=buildStages().next().value.root;
  const outside=stationCore.getObjectByName('Core exterior escape banks');
  stationCore.updateMatrixWorld(true);
  let rays=0,minRecess=Infinity;
  for(const bank of banks){
    for(const w of stations){
      const {project,along}=frame(bank,w);
      for(const a of [-1.641,-.79,0,.79,1.641])for(const b of [-1.641,-.65,0,.65,1.641]){
        const inner=project(a,b,(bank.radial?bank.join:-bank.join)+.006);
        const outer=project(a,b,bank.radial?144:9);
        const back=shot([stationCore],inner,along)[0];
        const face=shot([stationCore],outer,along.clone().negate())[0];
        assert.ok(back?.object.parent===outside&&face?.object.parent===outside,
          'Pressure cover ray at '+[bank.theta,bank.radial,w,a,b]+' reaches '+[back?.object.name,face?.object.name]);
        const skin=shot(bank.radial?nominal:[nominal[0]],outer,along.clone().negate())[0];
        const recess=face.distance-skin.distance;
        assert.ok(recess>.24&&recess<1.14,'Unrecessed pressure cover at '+[bank.theta,w,a,b,recess]);
        minRecess=Math.min(minRecess,recess);
        rays+=2;
      }
    }
  }
  t.diagnostic(rays+' first hits on closed covers and '+minRecess.toFixed(3)+' m minimum cover recess');
});
