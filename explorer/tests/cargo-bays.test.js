import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {cargoFour,cargoHeight,cargoPath,cargoViews} from '../src/cargo-four.js';
import {cargoFourSite} from '../src/freight-plan.js';
import {portHeight,portholes} from '../src/freight-windows.js';
import {finishes} from '../src/interior-finishes.js';
import {exitHalf,exitOffset} from '../src/port-four-plan.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const walls=wallList(),room=cargoFour(finishes(),walls.add);
room.updateMatrixWorld(true);
const volume=indexStructure(room),identity=new Matrix4();
const ray=new Raycaster();
const V=(...p)=>new Vector3(...p);
const up=V(0,1,0),down=V(0,-1,0);
function trace(a,dir,far){
  ray.set(V(...a),dir);
  ray.near=.0001;
  ray.far=far;
  return ray.intersectObject(room);
}
function near(actual,expected,tolerance=.002){
  assert.ok(Math.abs(actual-expected)<tolerance,'Expected '+expected+' and saw '+actual);
}

test('the Stage 4 pitch yields eight bays of raked frames, continuous overhead chords and recessed equipment',t=>{
  const bounds=new Box3().setFromObject(room,true);
  near(bounds.max.x-bounds.min.x,2*cargoFourSite.halfWidth);
  near(bounds.max.z-bounds.min.z,cargoFourSite.depth);
  near(bounds.max.y,12.71,.034);
  for(const side of [-1,1]){
    for(let i=1;i<8;i++){
      const z=i*3.20;
      const cover=trace([side*10.45,4.85,z],V(side,0,0),.85)[0];
      near(Math.abs(cover?.point.x),10.6665);
      const across=trace([1.7,11.19,z],up,2.0)[0];
      near(across?.point.y,11.853);
    }
    for(let i=0;i<8;i++){
      const z=i*3.20+1.60;
      const recessed=trace([side*10.45,1.23,z],V(side,0,0),1)[0];
      const frame=trace([side*10.45,1.23,z+1.18],V(side,0,0),1)[0];
      assert.ok(recessed&&frame&&recessed.distance-frame.distance>.055,side+' lower equipment liner at '+z);
      const hoist=trace([4.28*side,11.11,z],up,2)[0];
      assert.ok(hoist&&hoist.point.y>11.76,'Overhead truss touches the hoist course at '+z);
    }
  }
  const undercroft=trace([-3.65,1.53,17.68],V(0,0,1),.85)[0];
  assert.ok(undercroft&&undercroft.point.z>18.10,'Equipment should recess behind gallery fascia');
  t.diagnostic('Seven measured interior frames at a fitted 3.20 m pitch');
});

test('both thresholds and the original stair and gallery route retain standing room in each direction',t=>{
  const connector=[[0,7.25],[-3.75,2.24],[exitOffset,1.41],[exitOffset,-.24]];
  for(const [center,half,h] of [[0,2.10,3.30],[exitOffset,exitHalf,2.77]]){
    for(const x of [center-.71*half,center,center+.71*half]){
      for(const y of [1.64,h-.19])assert.equal(trace([x,y,-.30],V(0,0,1),1.20).length,0);
    }
    assert.ok(trace([center+.99*half,h+.19,-.30],V(0,0,1),.70).length,'missing threshold head');
  }
  let count=0,minOverhead=Infinity;
  for(const path of [cargoPath,connector].flatMap(path=>[path,path.toReversed()])){
    for(const [i,[u,v]] of path.slice(1).entries()){
      const [x,z]=path[i],steps=Math.ceil(Math.hypot(u-x,v-z)/.096);
      for(let j=0;j<steps;j++){
        const [a,b,c,d]=[x+(u-x)*j/steps,z+(v-z)*j/steps,
          x+(u-x)*(j+1)/steps,z+(v-z)*(j+1)/steps];
        const p=resolve([a,b],[c-a,d-b],walls.walls);
        assert.ok(Math.hypot(p[0]-c,p[1]-d)<.001,'Cargo wall during route at '+[c,d]);
        const r=visitorRadius,h=cargoHeight([c,d]),highest=Math.max(h,cargoHeight([a,b]));
        const stair=Math.min(a,c)>6.30&&Math.max(a,c)<8.80&&Math.min(b,d)-r<18&&Math.max(b,d)+r>10.9;
        const box=clearanceBox(Math.min(a,c)-r,Math.max(a,c)+r,highest+(stair?.217:.015),
          highest+2.06,Math.min(b,d)-r,Math.max(b,d)+r);
        assert.deepEqual(volume(identity,box,[],1),[],'Body clearance at '+[c,d,h]);
        if(d<.019)continue;
        const floor=trace([c,h+.109,d],down,.229)[0];
        const lid=trace([c,h+.15,d],up,13)[0];
        assert.ok(floor&&Math.abs(floor.point.y-h)<.102,'Cargo deck contact at '+[c,d,h]);
        assert.ok(lid&&lid.point.y-h>2.05,'Cargo headroom at '+[c,d,h]);
        minOverhead=Math.min(minOverhead,lid.point.y-h);
        count++;
      }
    }
  }
  t.diagnostic(count+' floor and overhead points, minimum clear height '+minOverhead.toFixed(2)+' m');
});

test('all four separated gallery viewports and the three original views have clear sightlines',()=>{
  for(const [i,x] of portholes.entries()){
    if(i>0)assert.ok(x-portholes[i-1]>2*1.88);
    for(const [dx,dy] of [[0,0],[-1.19,0],[1.19,0],[0,1.19],[0,-1.19]]){
      assert.equal(trace([x+dx,portHeight+dy,21],V(0,0,1),5).length,0,
        'Cargo viewport obstructed at '+[x,dx,dy]);
    }
    const start=V(x,3.72+1.64,18.68),end=V(x,portHeight,25.63);
    assert.equal(trace(start.toArray(),end.clone().sub(start).normalize(),start.distanceTo(end)).length,0);
  }
  for(const {point:[x,z],target:[u,v],pitch,name} of cargoViews){
    const dy=Math.hypot(u-x,v-z)*Math.tan(pitch);
    const hit=trace([x,cargoHeight([x,z])+1.64,z],V(u-x,dy,v-z).normalize(),2.30)[0];
    assert.ok(!hit,name+' begins too close to '+hit?.object.name);
  }
});
