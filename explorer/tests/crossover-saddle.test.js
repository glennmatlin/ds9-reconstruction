import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {materials,station} from '../src/station.js';
import {buildBridges} from '../src/bridges.js';
import {saddleAt,saddleSteps} from '../src/crossover-saddle.js';

const raw=buildBridges(materials());
const actual=station();
raw.updateMatrixWorld(true);
actual.updateMatrixWorld(true);
const near=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,a+' expected '+b);
const V=(x,y,z)=>new Vector3(x,y,z);
const ray=new Raycaster();
function surface(body,x,z=0){
  ray.set(body.localToWorld(V(x,60,z)),V(0,-1,0));
  return ray.intersectObject(body)[0]?.point.y;
}

test('three long crossovers have closed stepped castings and the three short links retain their taper',()=>{
  for(let i=1;i<=3;i++){
    assert.ok(!raw.getObjectByName('Core link '+i).getObjectByName('Habitat crossover saddle'));
    const cover=raw.getObjectByName('Crossover '+i).getObjectByName('Habitat crossover saddle');
    const casting=cover.getObjectByName('Stepped dorsal casting');
    const {index,attributes:{position}}=casting.geometry;
    const reverse=new Map();
    for(let j=0;j<index.count;j+=3){
      for(let k=0;k<3;k++){
        const a=index.getX(j+k),b=index.getX(j+(k+1)%3),key=a+' '+b;
        assert.ok(!reverse.has(key));reverse.set(key,b+' '+a);
      }
    }
    for(const edge of reverse.values())assert.ok(reverse.has(edge),'open casting edge '+edge);
    assert.equal(position.count-index.count/2+index.count/3,2);
    for(let j=0;j<position.count;j++){
      const y=position.getY(j);
      assert.ok(y>=16.15&&y<=35.26);
    }
    assert.ok(new Box3().setFromObject(cover).max.y<35.4);
  }
});

test('the actual three upper ramps each expose six and nineteen slats, with clear space under the outer lip',()=>{
  for(let j=1;j<=3;j++){
    const body=actual.getObjectByName('Crossover '+j);
    for(const [i,step] of saddleSteps.entries()){
      const n=[6,19][i],d=(step.end-step.start)/n;
      let crests=0;
      const read=x=>surface(body,x)-saddleAt(x).top;
      for(let m=0;m<n;m++){
        const x=step.start+d*m;
        const low=read(x+.007*d),high=read(x+.25*d),tail=read(x+.85*d);
        if(high>low+.16&&tail>low+.15)crests++;
        near(high,.378,.002);near(tail,.356,.002);
      }
      assert.equal(crests,n);
    }
    const x=318;
    ray.set(body.localToWorld(V(x,21.17,0)),V(0,1,0));
    const ceiling=ray.intersectObject(body)[0].point.y;
    near(ceiling,saddleAt(x).bottom);
    ray.set(body.localToWorld(V(x,21.17,0)),V(0,-1,0));
    const deck=ray.intersectObject(body)[0].point.y;
    near(deck,20.7);
    assert.ok(ceiling-deck>.80);
    for(let x=222;x<=290;x+=.25)near(surface(body,x,0),saddleAt(x).top,.42);
    assert.ok(surface(body,265,0)>surface(actual.getObjectByName('Habitat ring'),265,0)+12);
  }
});
